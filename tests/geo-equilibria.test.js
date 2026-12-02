// independent equilibrium and amplitude checks for both physical profiles.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {getProfile}=require('../math/index.mjs');
const {getPerturbationModel}=require('../tools/inertial-frame/perturbations/perturbations-math.js');
const {Settings}=require('../app/settings.mjs');
const rad=Math.PI/180;
const wrap=x=>Math.atan2(Math.sin(x*rad),Math.cos(x*rad))/rad;
const near=(got,want,tol=1e-10)=>assert.ok(Math.abs(got-want)<=tol,`${got} != ${want} (tol ${tol})`);
for(const id of ['otc','wgs84'])test(`GEO equilibrium markers and libration use ${id} phase`,()=>{
 const C=getProfile(id),M=getPerturbationModel(C);
 const K=18*C.mu*C.re**2*C.J22/M.R_GEO**5;
 for(let k=0;k<2;k++){
  const sign=k===0?1:-1;
  const stable=wrap(C.LON22+sign*90),unstable=wrap(C.LON22+180*k);
  near(wrap(M.STABLE_LON[k]-stable),0);near(wrap(M.UNSTABLE_LON[k]-unstable),0);
  near(M.longitudeAccel(M.STABLE_LON[k]),0,1e-26);near(M.longitudeAccel(M.UNSTABLE_LON[k]),0,1e-26);
  near(M.driftPotential(M.STABLE_LON[k]),-1);near(M.driftPotential(M.UNSTABLE_LON[k]),1);
  assert.ok(M.longitudeAccel(stable+0.1)<0 && M.longitudeAccel(stable-0.1)>0);
  assert.ok(M.longitudeAccel(unstable+0.1)>0 && M.longitudeAccel(unstable-0.1)<0);
  for(const offset of [-80,-20,0,20,80]){
   const q=M.nearestStable(stable+offset+360);
   near(wrap(q.lon-stable),0);near(q.amplitudeDeg,Math.abs(offset));
  }
 }
 near(M.LIBRATION_T0_DAYS,2*Math.PI/Math.sqrt(2*K)/M.DAY_S,1e-9);
 near(M.librationPeriodDays(M.nearestStable(M.STABLE_LON[0]).amplitudeDeg),M.LIBRATION_T0_DAYS,1e-9);
 // Independent midpoint quadrature of the complete elliptic integral at 35 deg.
 const amplitude=35,m=Math.sin(amplitude*rad)**2,N=20000,h=Math.PI/(2*N);
 let sum=0;for(let j=0;j<N;j++)sum+=1/Math.sqrt(1-m*Math.sin((j+.5)*h)**2);
 near(M.librationPeriodDays(amplitude),4*h*sum/Math.sqrt(2*K)/M.DAY_S,1e-8);
 assert.equal(M.librationPeriodDays(90),Infinity);
 assert.ok(Object.isFrozen(M.STABLE_LON)&&Object.isFrozen(M.UNSTABLE_LON));
});
test('Profile selection switches and restores both equilibrium arrays',()=>{
 const saved=Settings.get().constants;
 try {
  Settings.set({constants:'otc'});const a=getPerturbationModel();
  Settings.set({constants:'wgs84'});const b=getPerturbationModel();
  assert.notDeepEqual(a.STABLE_LON,b.STABLE_LON);assert.notDeepEqual(a.UNSTABLE_LON,b.UNSTABLE_LON);
  Settings.set({constants:'otc'});assert.equal(getPerturbationModel(),a);
 }finally{Settings.set({constants:saved});}
});
