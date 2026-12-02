// Finite, reproducible scientific acceptance domains; not an arbitrary-input guarantee.
const {test}=require('node:test'),assert=require('node:assert/strict');
const K=require('../math/index.mjs'),D=require('./acceptance-reference.json'),R=require('./reference-data.json');
const norm=x=>Math.hypot(...x),dist=(a,b)=>norm(a.map((x,i)=>x-b[i])),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const limits={position:1e-6,velocity:1e-9,cwPosition:1e-9,cwVelocity:1e-9,angular:1e-10,rate:1e-17,ellipticK:1e-12};
function bounded(x,max,msg){assert.ok(Number.isFinite(x)&&x<=max,`${msg}: ${x} > ${max}`);}
function record(a,k,x,max){bounded(x,max,k);a[k]=Math.max(a[k]||0,x);}
function metrics(name,obj){console.log('Numerical acceptance: '+JSON.stringify({name,...obj}));}
for(const profile of ['otc','wgs84']){
 const earth=K.getProfile(profile),mu=earth.mu;
 test(`Numerical acceptance: ${profile} 10000 randomized conics, round trips, frames and propagation invariants`,()=>{
  let seed=314159265;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const m={};let analyticComparisons=0;
  for(let j=0;j<10000;j++){
   const e=[0,1e-12,1e-10,1e-9,rnd()*.9,.999999,1,1+1e-8,1+rnd()*2][j%9],i=[0,Math.PI,1e-12,1e-10,Math.PI-1e-10,rnd()*Math.PI][j%6],p=13000+70000*rnd(),raan=rnd()*6.28,argp=rnd()*6.28,nu=(rnd()-.5)*2*Math.min(Math.PI,e>1?Math.acos(-1/e)*.8:Math.PI*.85);
   const s=K.stateFromElements({p,e,i,raan,argp,nu},mu),c=K.elementsFromState(s.r,s.v,mu),b=K.stateFromElements(c.canonical,mu);
   record(m,'coePositionKm',dist(s.r,b.r),limits.position);record(m,'coeVelocityKmS',dist(s.v,b.v),limits.velocity);
   // Classification may hide angles; reconstruction must not snap resolved geometry.
   if(e<=1e-12){assert.equal(c.angles.argp,null);assert.equal(c.angles.nu,null);assert.equal(c.displayCanonical.e,0);}
   if(i<=1e-12||i===Math.PI){assert.equal(c.angles.raan,null);assert.equal(c.displayCanonical.raan,0);}
   const t=(rnd()-.5)*6000,u=K.propagateUniversal(s.r,s.v,t,mu),back=K.propagateUniversal(u.r,u.v,-t,mu);
   record(m,'reversePositionKm',dist(back.r,s.r),limits.position);record(m,'reverseVelocityKmS',dist(back.v,s.v),limits.velocity);
   const inv=K.orbitalInvariants(u.r,u.v,mu);
   record(m,'normalizedEnergyError',Math.abs(inv.energy-c.energy)/Math.max(mu/c.R,c.V*c.V/2),1e-10);
   record(m,'relativeAngularMomentumError',dist(inv.h,c.h)/c.H,1e-10);
   record(m,'eccentricityVectorError',dist(inv.eVec,c.eVec),1e-10);
   if(e<.95){const z=K.propagateElliptical(s.r,s.v,t,mu);analyticComparisons++;record(m,'analyticalAgreementPositionKm',dist(z.r,u.r),limits.position);record(m,'analyticalAgreementVelocityKmS',dist(z.v,u.v),limits.velocity);}
   const epoch=Date.UTC(2000+j%50,0,1)+j*1000000,q=K.eciToEcef(s.r,s.v,epoch),a=K.ecefToEci(q.r,q.v,epoch);
   record(m,'ecefPositionKm',dist(s.r,a.r),limits.position);record(m,'ecefVelocityKmS',dist(s.v,a.v),limits.velocity);
   const target={...s,a:K.centralAcceleration(s.r,mu)},chase={r:s.r.map((x,k)=>x+[1,2,3][k]),v:s.v.map((x,k)=>x+[.001,-.002,.003][k])};
   const relative=K.relativeRic(target,chase),recovered=K.chaseFromRic(target,relative.r,relative.v);
   record(m,'ricPositionKm',dist(recovered.r,chase.r),limits.position);record(m,'ricVelocityKmS',dist(recovered.v,chase.v),limits.velocity);
  }
  metrics('randomized',{profile,cases:10000,analyticComparisons,...m});
 });
 test(`Numerical acceptance: ${profile} independent SciPy conic construction and signed-time propagation`,()=>{
  const m={};let conics=0,radial=0,elliptical=0;
  for(const c of D.conics.filter(c=>c.profile===profile)){
   const s=K.stateFromElements(c.el,mu);record(m,'constructionPositionKm',dist(s.r,c.r),limits.position);record(m,'constructionVelocityKmS',dist(s.v,c.v),limits.velocity);
   const z=K.stateFromElements(K.elementsFromState(c.r,c.v,mu).canonical,mu);record(m,'reconstructionPositionKm',dist(z.r,c.r),limits.position);record(m,'reconstructionVelocityKmS',dist(z.v,c.v),limits.velocity);
   record(m,'referencePositionDifferenceKm',c.referencePositionDifference,limits.position/10);record(m,'referenceVelocityDifferenceKmS',c.referenceVelocityDifference,limits.velocity/10);
   for(const fn of [K.propagateUniversal,K.propagateKepler,...(c.el.e<1?[K.propagateElliptical]:[])]){const a=fn(c.r,c.v,c.dt,mu);record(m,'analyticPositionKm',dist(a.r,c.expected.slice(0,3)),limits.position);record(m,'analyticVelocityKmS',dist(a.v,c.expected.slice(3)),limits.velocity);}
   // PD78, and RK4 with explicitly specified short-arc maximum step and fixed resolution.
   for(const solver of ['PD78','RK4']){const a=K.propagateCowell(c.r,c.v,c.dt,{mu,solver,epoch:0,maxStep:2,stepsPerOrbit:2000});record(m,solver+'PositionKm',dist(a.r,c.expected.slice(0,3)),1e-5);record(m,solver+'VelocityKmS',dist(a.v,c.expected.slice(3)),1e-8);assert.equal(a.t,c.dt);}
   conics++;if(c.el.e<1)elliptical++;
  }
  for(const c of D.radial.filter(c=>c.profile===profile)){const a=K.propagateUniversal(c.r,c.v,c.dt,mu);record(m,'radialPositionKm',dist(a.r,c.expected.slice(0,3)),limits.position);record(m,'radialVelocityKmS',dist(a.v,c.expected.slice(3)),limits.velocity);radial++;}
  metrics('independentConics',{profile,conics,radial,elliptical,...m});
 });
 test(`Numerical acceptance: ${profile} independent matrix exponential of CW dynamics`,()=>{
  const m={};let cases=0;
  for(const c of D.cw.filter(c=>c.profile===profile)){const a=K.cwPropagate(c.state,c.n,c.t);record(m,'positionKm',dist(a.slice(0,3),c.expected.slice(0,3)),limits.cwPosition);record(m,'velocityKmS',dist(a.slice(3),c.expected.slice(3)),limits.cwVelocity);cases++;}
  metrics('cw',{profile,cases,...m});
 });
 test(`Numerical acceptance: ${profile} ground-track, time, secular rates and elliptic integral`,()=>{
  const m={};let cases=0;
  for(const c of D.geometry.filter(c=>c.profile===profile)){
   const theta=K.uniformEarthAngle(c.theta0,earth.omegaE,c.t),q=K.groundTrackPoint(c.r,c.epoch,{rotationAngle:theta}),g=K.inclinedGeoPoint(c.i,c.u),rates=K.secularJ2Rates(c.a,c.e,c.i,earth);
   record(m,'uniformAngleRad',Math.abs(wrap(theta-c.theta)),limits.angular);record(m,'gmstRad',Math.abs(wrap(K.earthRotation(c.epoch).theta-c.gmst)),limits.angular);
   record(m,'groundLatitudeRad',Math.abs(q.latitude-c.ground[0]),limits.angular);record(m,'groundLongitudeRad',Math.abs(wrap(q.longitude-c.ground[1])),limits.angular);
   record(m,'geoLatitudeRad',Math.abs(g.latitude-c.inclined[0]),limits.angular);record(m,'geoLongitudeRad',Math.abs(wrap(g.longitudeOffset-c.inclined[1])),limits.angular);
   record(m,'secularRateRadS',dist([rates.raanRate,rates.argpRate],c.rates),limits.rate);record(m,'ellipticIntegralError',Math.abs(K.completeEllipticK(c.m)-c.ellipticK),limits.ellipticK);cases++;
  }
  metrics('geometry',{profile,cases,...m});
 });
 test(`Numerical acceptance: ${profile} matched-force accuracy and independent ideal maneuvers/propulsion`,()=>{
  const m={},forceCases=[];
  for(const c of R.cowell.trajectories.filter(c=>c.profile===profile))for(const solver of ['RK4','PD78']){
   const a=K.propagateCowell(c.r,c.v,c.dt,{mu,earth,solver,epoch:c.epoch,forces:Object.fromEntries(c.forces.map(x=>[x,true]))});
   const dr=dist(a.r,c.expected.r),dv=dist(a.v,c.expected.v);record(m,solver+'PositionKm',dr,solver==='RK4'?1e-4:1e-5);record(m,solver+'VelocityKmS',dv,solver==='RK4'?1e-7:1e-8);
   forceCases.push({solver,forces:c.forces,t:c.dt,drKm:dr,dvKmS:dv,referenceDifference:c.sensitivity});
  }
  let seed=918273;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let j=0;j<1000;j++){
   const r1=6700+35000*rnd(),r2=6700+35000*rnd(),a=(r1+r2)/2,transfer=K.hohmannTransfer(r1,r2,mu),v1=Math.sqrt(mu*(2/r1-1/a)),v2=Math.sqrt(mu*(2/r2-1/a));
   record(m,'hohmannDvKmS',Math.abs(transfer.totalDv-Math.abs(v1-Math.sqrt(mu/r1))-Math.abs(Math.sqrt(mu/r2)-v2)),1e-9);
   const ang=rnd()*Math.PI,vc1=Math.sqrt(mu/r1),vc2=Math.sqrt(mu/r2),b=K.combinedBurnMagnitude(vc1,vc2,ang),vec=[vc2*Math.cos(ang)-vc1,vc2*Math.sin(ang)];record(m,'combinedDvKmS',Math.abs(b-norm(vec)),1e-9);
   const initial=100+4900*rnd(),final=initial*(.1+.89*rnd()),isp=100+500*rnd(),thrust=1+1000*rnd();
   const dv=K.rocketDeltaV(initial,final,isp,earth.g0),expected=isp*earth.g0*Math.log(initial/final)/1000;record(m,'rocketDvKmS',Math.abs(dv-expected),1e-9);
   record(m,'rocketMassKg',Math.abs(K.rocketFinalMass(initial,dv,isp,earth.g0)-final),1e-8);record(m,'thrustDurationS',Math.abs(K.constantThrustEstimate(initial,final,isp,earth.g0,thrust).duration-(initial-final)*isp*earth.g0/thrust),1e-8);
  }
  metrics('forcesAndManeuvers',{profile,forceCases,maneuverPropulsionCases:1000,...m});
 });
}
test('Numerical acceptance: RK4 and embedded PD78 observed global convergence on independent nondimensional circular orbit',()=>{
 const f=(_,y)=>{const r=Math.hypot(y[0],y[1]);return [y[2],y[3],-y[0]/r**3,-y[1]/r**3];},initial=[1,0,0,1],T=2*Math.PI;
 const out={};for(const solver of ['RK4','PD78']){
  const rows=[];for(const n of [16,32,64,128,256]){let high=initial.slice(),low=initial.slice();for(let j=0;j<n;j++){const h=T/n,z=K.rkStep(solver,f,j*h,high,h);high=z.y;if(z.error){const q=K.rkStep(solver,f,j*h,low,h);low=q.y.map((x,i)=>x-q.error[i]);}}
   rows.push({n,high:dist(high,initial),low:solver==='PD78'?dist(low,initial):null});}
  const order=(a,b)=>Math.log2(a/b);for(let i=1;i<rows.length;i++){rows[i].highOrder=order(rows[i-1].high,rows[i].high);if(solver==='PD78')rows[i].lowOrder=order(rows[i-1].low,rows[i].low);}
  if(solver==='RK4')assert.ok(rows[4].highOrder>=3.5&&rows[4].highOrder<=4.5);
  else{for(const j of [1,2]){assert.ok(rows[j].highOrder>=7&&rows[j].highOrder<=10);assert.ok(rows[j].lowOrder>=6&&rows[j].lowOrder<=9);}}
  out[solver]=rows;
 }
 metrics('convergence',out);
});
test('Numerical acceptance: PD78 tolerance sensitivity and accepted/rejected trial semantics',()=>{
 const rows=[];for(const profile of ['otc','wgs84']){const mu=K.getProfile(profile).mu,r=[7000,0,0],v=[0,Math.sqrt(mu/7000),0],T=2*Math.PI*Math.sqrt(7000**3/mu);let prev=Infinity,prevSteps=0;
  for(const tol of [1e-9,1e-11,1e-13]){const trials=[],z=K.propagateCowell(r,v,5*T,{mu,epoch:0,rtol:tol,atolPosition:tol,atolVelocity:tol,onStep:x=>trials.push(x)});const error=dist(z.r,r);
   assert.ok(error<prev&&z.steps>=prevSteps);assert.equal(z.t,5*T);assert.equal(trials.length,z.steps+z.rejected);assert.equal(trials.filter(x=>!x.accepted).length,z.rejected);
   let acceptedTime=0;for(const q of trials){assert.equal(q.accepted,q.errorRatio<=1);if(!q.accepted)assert.equal(q.t,acceptedTime);else{assert.ok(q.t>acceptedTime);acceptedTime=q.t;}}
   rows.push({profile,tol,drKm:error,dvKmS:dist(z.v,v),steps:z.steps,rejected:z.rejected});prev=error;prevSteps=z.steps;
  }
  assert.ok(rows.at(-1).rejected>0);
 }
 metrics('adaptive',{rows});
});
test('Numerical acceptance: input boundary checks and stable near-equal synodic periods',()=>{
 const mu=398600.44;assert.throws(()=>K.conicVelocity(7000,2,Math.PI,mu),/branch/);assert.throws(()=>K.circularOrbitGeometry(0,0,0,0),/radius/);assert.throws(()=>K.circularOrbitGeometry(7000,-.1,0,0),/inclination/);
 const p=10000,q=p+1.8189894035458565e-12;assert.ok(q>p);const expected=p*(q/(q-p));bounded(Math.abs(K.synodicPeriod(p,q)/expected-1),2e-15,'near-equal synodic period');assert.equal(K.synodicPeriod(p,p),null);
 const el={p:42000,e:5e-11,i:5e-11,raan:1.1,argp:.9,nu:.5};const s=K.stateFromElements(el,mu),c=K.elementsFromState(s.r,s.v,mu);assert.equal(c.circular,true);assert.equal(c.equatorial,true);assert.equal(c.displayCanonical.i,0);assert.ok(c.canonical.i>0);bounded(dist(K.stateFromElements(c.canonical,mu).r,s.r),1e-6,'precision reconstruction');
});
