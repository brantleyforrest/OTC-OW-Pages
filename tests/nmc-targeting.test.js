const {test}=require('node:test'),assert=require('node:assert/strict');
const api=import('../math/index.mjs'),data=require('./nmc-reference.json');
const near=(a,b,t=1e-9)=>assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))<=t,`${a} != ${b} (tol ${t})`);
const close=(a,b,t=1e-10)=>near([a],[b],t);
for(const [i,c] of data.burns.entries())test(`Timed axis burn independent exponential ${c.profile} ${i}`,async()=>{
 const m=await api,n=m.circularMeanMotion(7000,m.getProfile(c.profile).mu);close(n,c.n,1e-16);
 const k=c.dv.findIndex(x=>x!==0),cmd=m.axisDeltaV(['R','I','C'][k],c.dv[k]);near(cmd,c.dv,0);
 const p=m.planBurnAtTime(c.s,n,c.t,cmd,{count:5});assert.equal(p.status,'planned');near(p.before,c.pre);near(p.after,c.post);near(p.burned.at(-1),c.end);near(p.unburned.at(-1),c.unburned);near(p.burned[0].slice(0,3),p.unburned[0].slice(0,3),0);
 close(p.afterRmoe.xc-p.beforeRmoe.xc,2*cmd[1]/n);close(p.afterRmoe.yc0-p.beforeRmoe.yc0,-2*cmd[0]/n);close(p.times.at(-1)-p.times[0],2*Math.PI/n);
 const a=m.applyAxisBurn(p.before,['R','I','C'][k],cmd[k],n);near(a.after,p.after,0);
});
for(const [i,c] of data.hops.entries())test(`Bar hop independent planar solve ${c.profile} ${i}`,async()=>{
 const m=await api,p=(c.axis==='R'?m.planRBarHop:m.planVBarHop)(c.s,c.dest[c.axis==='R'?0:1],c.n,c.t);assert.equal(p.status,'planned');near(p.departureDv,c.dv1,1e-12);near(p.arrivalDv,c.dv2,1e-12);near(p.arrive,c.end);near(p.after.slice(0,3),c.dest);near(p.after.slice(3),[0,0,0],0);assert.equal(p.constrained,Math.abs(c.n*c.t-Math.PI)<1e-12);
 const coast=(c.axis==='R'?m.planRBarHop:m.planVBarHop)(c.s,c.dest[c.axis==='R'?0:1],c.n,c.t,{arrivalVelocity:null});near(coast.after,coast.arrive,0);assert.equal(coast.burns.length,1);
});
for(const c of data.planes)test(`Chase plane-angle convention ${c.profile} ${c.target.i}`,async()=>{
 const m=await api,p=m.chaseOrbitCharacteristics(c.target,c.chase,m.getProfile(c.profile).mu);close(p.xc,12,0);close(p.C,7.012,1e-14);close(p.theta,c.theta,1e-14);close(p.zmax,c.zmax,1e-10);
});
for(const profile of ['otc','wgs84']){
 test(`Four NMC phase boundaries and strict next passage ${profile}`,async()=>{
  const m=await api,n=m.circularMeanMotion(7000,m.getProfile(profile).mu),mode={xc:0,yc0:1,C:5,zmax:2,M0:0,dM0:0},s=m.stateFromRmoe(mode,n),P=2*Math.PI/n;
  for(let k=0;k<4;k++){const phase=k*Math.PI/2,p=m.planBurnAtPhase(s,n,phase,[.001,0,0],{count:2});close(p.time,k*P/4);near(p.before,[[ -5,1,0,0,10*n,2*n],[0,11,2,5*n,0,0],[5,1,0,0,-10*n,-2*n],[0,-9,-2,-5*n,0,0]][k]);}
  close(m.nextNmcPhase(mode,n,0,{strictFuture:true}).time,P);close(m.nextNmcPhase(mode,n,-Math.PI/2).time,3*P/4);close(m.nextNmcPhase(mode,n,Math.PI/2,{axis:'cross-track'}).time,P/4);
  assert.equal(m.planBurnAtPhase([0,0,0,0,0,0],n,0,[0,0,0]).status,'undefined-phase');assert.throws(()=>m.planBurnAtTime(s,n,-1,[0,0,0]));assert.throws(()=>m.axisDeltaV('X',.01));
 });
 test(`Forward/inverse modal changes and rule signs ${profile}`,async()=>{
  const m=await api,n=m.circularMeanMotion(7000,m.getProfile(profile).mu),s=[0,10,0,5*n,0,0];
  const r=m.planNmcDelta(s,n,{C:2});assert.equal(r.status,'planned');near(r.dv,[2*n,0,0],1e-14);close(r.afterRmoe.yc0,-4);
  const c=m.planNmcDelta(s,n,{yc0:3});near(c.dv,[-1.5*n,0,0],1e-14);close(c.afterRmoe.yc0,3);
  const i=m.planNmcDelta(s,n,{xc:2});near(i.dv,[0,n,0],1e-14);close(i.afterRmoe.xc,2);
  const z=m.planNmcDelta(s,n,{zmax:2});near(z.dv,[0,0,2*n],1e-14);close(z.afterRmoe.zmax,2);
  const t=m.planNmcChange(s,n,{zmax:2,dM0:Math.PI});near(t.dv,[0,0,-2*n],1e-14);
  const desired=m.rmoeFromState(m.applyRelativeBurn(s,[.001,-.002,.003]),n),f=m.planNmcChange(s,n,desired);assert.equal(f.status,'planned');near(f.dv,[.001,-.002,.003],1e-14);
  assert.equal(m.planNmcChange(s,n,{C:1,xc:2}).status,'position-mismatch');assert.equal(m.planNmcChange(s,n,{zmax:1,dM0:Math.PI/2}).status,'position-mismatch');assert.equal(m.planNmcChange(s,n,{xc:2},{maxDeltaV:0}).status,'impulse-budget');
  assert.equal(m.planNmcDelta(s,n,{dM0:1}).status,'undefined-phase');
  const reset=m.planNmcChange(s,n,{xc:0,yc0:10,C:0,M0:null,zmax:0,dM0:null});assert.equal(reset.status,'planned');near(reset.after,[0,10,0,0,0,0],0);
  const back=[0,-10,0,-5*n,0,0],rb=m.planNmcDelta(back,n,{C:2});near(rb.dv,[-2*n,0,0],1e-14);
  const rule=m.rmoeBurnRules(n);close(rule.recenter(3),c.dv[0],1e-14);close(rule.raise(2),i.dv[1],1e-14);close(rule.resize(2,1),r.dv[0],1e-14);close(rule.crossTrack(2,1),z.dv[2],1e-14);
 });
 test(`Inverse future timing and phase ${profile}`,async()=>{
  const m=await api,n=m.circularMeanMotion(7000,m.getProfile(profile).mu),s=[-5,0,0,0,10*n,0],dt=Math.PI/(2*n);
  const p=m.planNmcChangeAtTime(s,n,dt,{C:7},{count:3}),q=m.planNmcChangeAtPhase(s,n,Math.PI/2,{C:7},{count:3});assert.equal(p.status,'planned');assert.equal(q.status,'planned');near(p.dv,q.dv,1e-14);close(p.afterRmoe.C,7);near(p.dv,[2*n,0,0],1e-14);close(p.time,dt);assert.equal(m.planNmcChangeAtPhase(s,n,Math.PI/2,{C:7},{maxDeltaV:0}).status,'impulse-budget');
 });
 test(`Hop constrained boundaries ${profile}`,async()=>{
  const m=await api,n=m.circularMeanMotion(7000,m.getProfile(profile).mu),t=Math.PI/n;
  const r=m.planRBarHop([-5,0,0,0,0,0],5,n,t);near(r.departureDv,[0,10*n,0],1e-14);near(r.arrivalDv,[0,10*n,0],1e-14);
  const v=m.planVBarHop([0,-5,0,0,0,0],5,n,t);near(v.departureDv,[-2.5*n,0,0],1e-14);near(v.arrivalDv,[-2.5*n,0,0],1e-14);
  assert.equal(m.planRBarHop([0,1,0,0,0,0],5,n,t).status,'start-off-axis');assert.notEqual(m.planRBarHop([-5,0,0,0,0,0],5,n,2*t).status,'planned');assert.throws(()=>m.planVBarHop([0,1,0,0,0,0],2,n,0));
 });
 test(`Exact inertial orbit after timed RIC burn ${profile}`,async()=>{
  const m=await api,mu=m.getProfile(profile).mu,n=m.circularMeanMotion(7000,mu),epoch=Date.parse('2026-01-01T00:00:00Z'),opts={mu,epoch},target={r:[7000,0,0],v:[0,n*7000,0]},chase=m.chaseInitialFromRelative(m.propagateState(target,0,opts),[-.02,0,0,0,.04*n,0]),t=600,dv=[.001,-.002,.003];
  const p=m.previewRelativeImpulse(target,chase,t,dv,opts);assert.equal(p.status,'ok');near(p.before.slice(0,3),p.after.slice(0,3),0);near(p.after.slice(3),p.before.slice(3).map((v,i)=>v+dv[i]),1e-14);near(p.impulse.r,p.chase.r,0);assert.ok(p.impulse.after.e!==p.impulse.before.e);
  const exec=m.executeRelativeManeuvers(target,chase,[{t,dv}],t,opts);assert.equal(exec.status,'ok');near(exec.relative,p.after,1e-10);near(exec.executed.state.v,p.impulse.v,1e-14);
  assert.throws(()=>m.previewRelativeImpulse(target,chase,t,dv,opts,{...opts,epoch:epoch+1}));
 });
}
for(const profile of ['otc','wgs84'])test(`Nonlinear trajectory preview and independent replay ${profile}`,async()=>{
 const m=await api,earth=m.getProfile(profile),mu=earth.mu,n=m.circularMeanMotion(7000,mu),epoch=Date.parse('2026-01-01T00:00:00Z'),opts={mu,epoch,earth,forces:{j2:true}},target={r:[7000,0,0],v:[0,n*7000*Math.cos(.6),n*7000*Math.sin(.6)]},chase=m.chaseInitialFromRelative(m.propagateState(target,0,opts),[-.02,0,0,0,.04*n,0]),t=400,dv=[.001,-.002,.003];
 const p=m.previewRelativeImpulse(target,chase,t,dv,opts,opts,{duration:600,count:3});assert.equal(p.status,'ok');assert.equal(p.trajectory.complete,true);near(p.trajectory.burned[0].rect,p.after,1e-13);
 const t1=p.trajectory.times.at(-1),e=m.executeRelativeManeuvers(target,chase,[{t,dv}],t1,opts);assert.equal(e.status,'ok');near(e.relative,p.trajectory.burned.at(-1).rect,1e-10);assert.ok(m.norm(m.subtract(p.trajectory.burned.at(-1).rho,p.trajectory.unburned.at(-1).rho))>.1);
});
for(const c of data.nonlinear)test(`Nonlinear timed burn independent DOP853 ${c.profile}`,async()=>{
 const m=await api,earth=m.getProfile(c.profile),opts={mu:earth.mu,epoch:0,earth,forces:{j2:true}},s=a=>({r:a.slice(0,3),v:a.slice(3)}),p=m.previewRelativeImpulse(s(c.target),s(c.chase),c.time,c.dv,opts,opts,{duration:c.times.at(-1)-c.time,count:c.times.length});
 assert.equal(p.status,'ok');assert.equal(p.trajectory.complete,true);near(p.trajectory.times,c.times,0);
 for(let i=0;i<c.times.length;i++){
  for(const [actual,expected] of [[p.trajectory.unburned[i].rect,c.before[i]],[p.trajectory.burned[i].rect,c.after[i]],[ [...p.trajectory.burned[i].chase.r,...p.trajectory.burned[i].chase.v],c.inertial[i]]]){
   near(actual.slice(0,3),expected.slice(0,3),1e-6);near(actual.slice(3),expected.slice(3),1e-9);
  }
 }
});
