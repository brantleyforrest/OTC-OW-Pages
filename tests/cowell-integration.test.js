const {test}=require('node:test');const assert=require('node:assert/strict');
const d=require('./reference-data.json'),api=import('../math/index.mjs');
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const near=(a,b,t,msg)=>assert.ok(dist(a,b)<=t,`${msg}: ${dist(a,b)} > ${t}`);
// Independent rooted-tree order conditions, not just row sums or a linear ODE.
function treeConditions(tab,weights,maxOrder){
 const groups=[[],[[]]];
 const order=t=>1+t.reduce((s,c)=>s+order(c),0),gamma=t=>order(t)*t.reduce((s,c)=>s*gamma(c),1);
 for(let n=2;n<=maxOrder;n++){
  const prev=groups.flat(),out=[];
  function multiset(left,start,children){if(!left){out.push(children);return;}for(let i=start;i<prev.length;i++){const k=order(prev[i]);if(k<=left)multiset(left-k,i,[...children,prev[i]]);}}
  multiset(n-1,0,[]);groups.push(out);
 }
 const phi=t=>t.length?t.map(phi).reduce((p,c)=>p.map((x,i)=>x*tab.a[i].reduce((s,a,j)=>s+a*c[j],0)),tab.c.map(()=>1)):tab.c.map(()=>1);
 let count=0,worst=0;
 for(const t of groups.flat()){const p=phi(t),actual=weights.reduce((s,w,i)=>s+w*p[i],0),expected=1/gamma(t),err=Math.abs(actual-expected);worst=Math.max(worst,err);assert.ok(err<2e-13,`order ${order(t)} tree ${JSON.stringify(t)}: ${err}`);count++;}
 return {count,worst};
}
test('RK4 and PD78 tableau consistency and all rooted-tree conditions through advertised orders',async()=>{
 const m=await api;assert.deepEqual(Object.keys(m.TABLEAUS).sort(),['PD78','RK4']);
 for(const tab of Object.values(m.TABLEAUS)){assert.ok(Object.isFrozen(tab.a[0]));for(let i=0;i<tab.c.length;i++){assert.equal(tab.a[i].length,i);assert.ok(Math.abs(tab.a[i].reduce((s,x)=>s+x,0)-tab.c[i])<1e-13);}}
 const rk=treeConditions(m.TABLEAUS.RK4,m.TABLEAUS.RK4.b,4),pd=treeConditions(m.TABLEAUS.PD78,m.TABLEAUS.PD78.b,8),low=treeConditions(m.TABLEAUS.PD78,m.TABLEAUS.PD78.bHat,7);assert.deepEqual([rk.count,pd.count,low.count],[8,200,85]);console.log({rk,pd,low});
});
test('RK4 fourth-order convergence and PD78 local error scaling on nonlinear nonautonomous exact solution',async()=>{
 const m=await api;const f=(t,y)=>[2*t*y[0]**2],exact=t=>1/(1-t*t);
 function global(solver,n){let y=[1];for(let i=0;i<n;i++)y=m.rkStep(solver,f,i*.6/n,y,.6/n).y;return Math.abs(y[0]-exact(.6));}
 const errors=[40,80,160].map(n=>global('RK4',n));for(let i=1;i<errors.length;i++)assert.ok(errors[i-1]/errors[i]>13&&errors[i-1]/errors[i]<19,errors);
 const a=global('PD78',2),b=global('PD78',4);assert.ok(a/b>100&&a/b<500,`${a} ${b}`);
 const step=m.rkStep('PD78',f,0,[1],.3);assert.ok(step.error&&step.evals===13);assert.equal(m.rkStep('RK4',f,0,[1],.1).error,null);
});
for(const c of d.twoBody)for(const solver of ['RK4','PD78'])test(`${solver} two-body independent ${c.id}`,async()=>{
 const m=await api,mu=d.profiles[c.profile].mu,s=m.propagateCowell(c.r,c.v,c.dt,{mu,solver,epoch:d.provenance.epoch});
 near(s.r,c.expected.r,solver==='RK4'?1e-4:1e-5,'position km');near(s.v,c.expected.v,solver==='RK4'?1e-7:1e-8,'velocity km/s');assert.equal(s.t,c.dt);assert.equal(s.evals,(s.steps+s.rejected)*(solver==='RK4'?4:13));
 if(c.kind==='high-e'){assert.ok(s.steps>1);console.log({profile:c.profile,solver,steps:s.steps,rejected:s.rejected,drKm:dist(s.r,c.expected.r),dvKmS:dist(s.v,c.expected.v)});}
});
for(const c of d.cowell.forces)test(`Independent acceleration terms ${c.profile} ${c.r}`,async()=>{
 const m=await api,C=m.getProfile(c.profile),opts={mu:C.mu,earth:C},base=m.centralAcceleration(c.r,C.mu);near(base,c.terms.central,1e-16,'central');
 for(const id of m.forceIds){const a=m.createAcceleration({...opts,forces:{[id]:true}})(c.r,c.v,c.epoch);near(a,base.map((x,i)=>x+c.terms[id][i]),id==='j22'?1e-15:1e-16,id);}
 near(m.zonalAcceleration(c.r,C.mu,C.re,m.constants.GRAVITY_FIELD.J3,3),c.zonal3,1e-19,'J3');near(m.zonalAcceleration(c.r,C.mu,C.re,m.constants.GRAVITY_FIELD.J4,4),c.zonal4,1e-19,'J4');
 const all=m.createAcceleration({...opts,forces:Object.fromEntries(m.forceIds.map(id=>[id,true]))})(c.r,c.v,c.epoch);near(all,Object.values(c.terms).reduce((a,b)=>a.map((x,i)=>x+b[i]),[0,0,0]),2e-15,'sum');
});
for(const c of d.cowell.bodies)test(`Specified low-precision ephemeris arithmetic ${c.epoch}`,async()=>{const m=await api;near(m.approximateSun(c.epoch),c.sun,2e-5,'Sun km');near(m.approximateMoon(c.epoch),c.moon,1e-7,'Moon km');});
for(const c of d.cowell.trajectories)for(const solver of ['RK4','PD78'])test(`${solver} perturbed DOP853 ${c.profile} ${c.forces} ${c.dt}`,async()=>{
 const m=await api,C=m.getProfile(c.profile),s=m.propagateCowell(c.r,c.v,c.dt,{mu:C.mu,earth:C,forces:Object.fromEntries(c.forces.map(k=>[k,true])),epoch:c.epoch,solver});
 near(s.r,c.expected.r,solver==='RK4'?1e-4:1e-5,'position km');near(s.v,c.expected.v,solver==='RK4'?1e-7:1e-8,'velocity km/s');
});
test('Tidal cancellation, direct near-body branch and drag/radiation directions',async()=>{
 const m=await api,s=[1e15,0,0],mu=1e30;near(m.thirdBodyAcceleration([1,0,0],s,mu),[2e-15,0,0],1e-28,'tiny tidal acceleration');near(m.thirdBodyAcceleration([9,0,0],[10,0,0],1),[.99,0,0],1e-15,'near body');
 const sc={cd:2.2,cr:1.3,areaToMass:.01,solar:'mean'};assert.equal(m.atmosphericDensity(400),3.725e-12);assert.equal(m.atmosphericDensity(400,'max'),3.725e-12*2.5);
 near(m.dragAcceleration([7000,0,0],[0,7e-5*7000,0],6378,7e-5,sc),[0,0,0],0,'corotation');assert.ok(m.dragAcceleration([7000,0,0],[0,8,0],6378,7e-5,sc)[1]<0);
 assert.equal(m.inCylindricalShadow([-7000,0,0],[1e8,0,0],6378),true);assert.equal(m.inCylindricalShadow([7000,0,0],[1e8,0,0],6378),false);assert.equal(m.inCylindricalShadow([-7000,6378,0],[1e8,0,0],6378),false);
 near(m.radiationAcceleration([-7000,0,0],[1e8,0,0],6378,4e-6,1e8,sc),[0,0,0],0,'shadow');assert.ok(m.radiationAcceleration([7000,0,0],[1e8,0,0],6378,4e-6,1e8,sc)[0]<0);
});
test('Integrator safeguards, rejections, stage count, epoch validation and immutability',async()=>{
 const m=await api,r=[7000,0,0],v=[0,8,0],mu=398600.4418,opts={mu,epoch:0},a=[];
 const s=m.propagateCowell(r,v,1800,{...opts,rtol:1e-14,atolPosition:1e-14,atolVelocity:1e-14,onStep:x=>a.push(x)});assert.ok(s.rejected>0);assert.equal(a.length,s.steps+s.rejected);assert.equal(a.filter(x=>!x.accepted).length,s.rejected);assert.equal(a.at(-1).t,1800);assert.deepEqual(r,[7000,0,0]);assert.deepEqual(v,[0,8,0]);
 for(const bad of [{solver:'DP45'},{solver:'RKF45'},{maxSteps:1},{mu:-1},{epoch:undefined},{maxStep:0},{minRadius:7000},{rtol:0},{atolVelocity:NaN},{stepsPerOrbit:1},{forces:{unknown:true}},{forces:{j2:true}}])assert.throws(()=>m.propagateCowell(r,v,1800,{...opts,...bad}));
 assert.throws(()=>m.propagateCowell(r,[-1,0,0],3000,{...opts,solver:'RK4'}),/resolve|radius|budget/);assert.throws(()=>m.atmosphericDensity(-1));assert.throws(()=>m.centralAcceleration([0,0,0],mu));assert.throws(()=>m.thirdBodyAcceleration(r,r,mu));assert.throws(()=>m.createAcceleration({...opts,earth:m.getProfile('wgs84'),forces:{drag:true},spacecraft:{cd:-1}}));
 assert.throws(()=>m.rkStep('PD78',()=>[NaN],0,[1],1));assert.throws(()=>m.errorRatio([1],[1],[0],0,[1]));assert.throws(()=>m.stepFactor(-1));
});
