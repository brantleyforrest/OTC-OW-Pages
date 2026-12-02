const {test}=require('node:test'),assert=require('node:assert/strict');
const api=import('../math/index.mjs'),data=require('./maneuver-reference.json');
const epoch=Date.parse('2026-01-01T00:00:00Z');
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function near(a,b,t){assert.ok(dist(a,b)<=t,`${dist(a,b)} > ${t}: ${a} vs ${b}`);}
for(const c of data.impulses)test(`Arbitrary RIC impulse and Gauss finite difference ${c.profile}`,async()=>{
 const m=await api,mu=m.getProfile(c.profile).mu,s={r:c.r,v:c.v,t:0},x=m.applyImpulse(s,c.dv,mu,{frame:'RIC'});near(x.r,c.r,0);near(x.v,c.vAfter,2e-14);
 const keys=['p','a','e','i','raan','argp','nu'];const els=keys.map(k=>x.after[k]);for(let k=0;k<7;k++)assert.ok(Math.abs(k>=3?m.wrapPi(els[k]-c.elements[k]):els[k]-c.elements[k])< (k<2?1e-7:1e-12));
 const g=m.gaussVariation(s,c.dv,mu);for(let k=0;k<7;k++)assert.ok(Math.abs(g[keys[k]]-c.gauss[k])< (k<2?2e-5:1e-8),`${keys[k]} ${g[keys[k]]} ${c.gauss[k]}`);
 const y=m.applyImpulse(s,x.dv,mu);near(y.v,x.v,0);near(x.angularMomentumChange,m.subtract(x.after.h,x.before.h),1e-10);assert.ok(Math.abs(x.energyChange-(x.after.energy-x.before.energy))<1e-12);
 const target=m.targetOrbitImpulse(s,x.after.canonical,mu);near(target.v,x.v,1e-12);
});
for(const c of data.transfers)test(`Hohmann combined ${c.profile} ${c.r1} ${c.r2} ${c.location}`,async()=>{
 const m=await api,mu=m.getProfile(c.profile).mu,s={r:[c.r1,0,0],v:[0,Math.sqrt(mu/c.r1),0]},normal=[0,-Math.sin(c.theta),Math.cos(c.theta)],p=m.planHohmann(s,c.r2,mu,{normal,planeChangeAt:c.location});
 near(p.burns[0].dv,c.dv1,1e-13);near(p.burns[1].dv,c.dv2,1e-13);assert.ok(Math.abs(p.endTime-c.time)<1e-9);
 for(const method of ['kepler','cowell']){const x=m.executeManeuvers(s,p.burns,p.endTime,{mu,epoch,method});assert.equal(x.status,'ok');near(x.state.r,c.end.slice(0,3),1e-5);near(x.state.v,c.end.slice(3),1e-8);near(x.events[0].before.r,x.events[0].after.r,0);near(x.events[1].before.r,x.events[1].after.r,0);}
});
for(const c of data.cw)test(`CW maneuver independent matrix exponential ${c.profile} ${c.t}`,async()=>{
 const m=await api,p=m.planCwLeg(c.s,c.dest,c.n,c.t,{arrivalVelocity:[0,0,0]});assert.equal(p.status,'planned');near(p.departureDv,c.departureDv,1e-12);near(p.arrivalDv,c.arrivalDv,1e-12);near(p.arrive,c.end,1e-9);near(p.after.slice(0,3),c.dest,1e-9);near(p.after.slice(3),[0,0,0],1e-15);
});
for(const profile of ['otc','wgs84']){
 test(`Circular rendezvous and phasing arrival ${profile}`,async()=>{
  const m=await api,mu=m.getProfile(profile).mu,opts={mu,epoch},circle=(r,q)=>({r:[r*Math.cos(q),r*Math.sin(q),0],v:[-Math.sqrt(mu/r)*Math.sin(q),Math.sqrt(mu/r)*Math.cos(q),0],t:0});
  for(const [r1,r2] of [[7000,11000],[11000,7000],[7000,7000]])for(const phase of [-.4,.5]){
   const c=circle(r1,0),g=circle(r2,phase),p=r1===r2?m.planCoorbitalPhasing(c,g,2,mu,{minRadius:6378}):m.planCircularRendezvous(c,g,mu);assert.equal(p.status,'planned');const x=m.executeManeuvers(c,p.burns,p.endTime,opts),y=m.propagateState(g,p.endTime,opts);assert.equal(x.status,'ok');const z=m.rendezvousResidual(x.state,y);assert.ok(z.success,JSON.stringify(z));
  }
 });
 test(`Gauss singularities and conic changes ${profile}`,async()=>{
  const m=await api,mu=m.getProfile(profile).mu,s={r:[7000,0,0],v:[0,Math.sqrt(mu/7000),0]};assert.throws(()=>m.gaussVariation(s,[0,1,0],mu),/singular/);
  for(const [speed,kind] of [[0,'radial'],[Math.sqrt(2*mu/7000),'parabolic'],[12,'hyperbolic'],[6,'elliptical']]){const x=m.applyImpulse(s,[0,speed-s.v[1],0],mu);assert.equal(x.after.kind,kind);}
  const x=m.planeChangeImpulse(s,[0,-1,0],mu);near(x.v,[0,0,s.v[1]],1e-13);assert.throws(()=>m.planeChangeImpulse(s,[1,0,0],mu));assert.throws(()=>m.targetOrbitImpulse(s,{p:8000,e:0,i:0,raan:0,argp:0,nu:0},mu));
 });
 test(`Propellant, chronological sequence and failures ${profile}`,async()=>{
  const m=await api,mu=m.getProfile(profile).mu,opts={mu,epoch},s={r:[7000,0,0],v:[0,8,0]},propulsion={mass:1000,dryMass:500,isp:300,g0:9.80665};
  const dv=m.rocketDeltaV(1000,800,300,9.80665);assert.ok(Math.abs(dv-300*9.80665*Math.log(1.25)/1000)<1e-14);const f=m.impulsePropellant(1000,dv,300,9.80665,500);assert.ok(Math.abs(f.finalMass-800)<1e-12);const thrust=m.constantThrustEstimate(1000,800,300,9.80665,100);assert.ok(Math.abs(thrust.duration-200*300*9.80665/100)<1e-10);
  const x=m.executeManeuvers(s,[{t:0,dv:[.1,0,0]},{t:100,dv:[0,.2,0]}],200,opts,{propulsion});assert.equal(x.status,'ok');assert.ok(Math.abs(x.mass-1000*Math.exp(-300/(300*9.80665)))<1e-12);assert.ok(Math.abs(x.totalDv-.3)<1e-15);
  const y=m.executeManeuvers(s,[{t:10,dv:[0,9,0]}],100,opts,{propulsion});assert.equal(y.status,'insufficient-propellant');assert.equal(y.state.t,10);assert.equal(y.events.length,0);assert.throws(()=>m.executeManeuvers(s,[{t:10,dv:[0,0,0]},{t:9,dv:[0,0,0]}],20,opts));
  const stopped=m.executeManeuvers({r:[7000,0,0],v:[-1,0,0]},[{t:10000,dv:[1,0,0]}],10001,{...opts,minRadius:6378});assert.equal(stopped.status,'stopped');assert.equal(stopped.events.length,0);assert.ok(stopped.state.t<10000);
 });
 test(`Relative sequences, RMOE entry, periodic and singular cases ${profile}`,async()=>{
  const m=await api,n=m.circularMeanMotion(7000,m.getProfile(profile).mu),s=[0,-10,0,0,0,0];const desired={xc:0,yc0:0,C:5,M0:3*Math.PI/2,zmax:0,dM0:null};const p=m.planRmoeImpulse(s,desired,n);assert.equal(p.status,'planned');near(p.dv,[-5*n,0,0],1e-14);near(m.cwPropagate(p.after,n,2*Math.PI/n),p.after,1e-10);
  const w=m.planCwWaypoints(s,[{r:[1,2,3],dt:400},{r:[0,0,0],dt:800}],n,{arrivalVelocity:[0,0,0]});assert.equal(w.status,'planned');near(w.state,[0,0,0,0,0,0],1e-9);assert.equal(w.burns.length,3);
  for(const q of [m.forcedCwCircle(5,8,4000,n),m.teardropCwHold([5,0,0],1000,n)]){assert.equal(q.status,'planned');assert.ok(q.closureError<1e-10);assert.ok(q.totalDv>0);}
  assert.notEqual(m.planCwLeg(s,[0,0,1],n,Math.PI/n).status,'planned');assert.equal(m.planRmoeImpulse([1,-10,0,0,0,0],desired,n).status,'position-mismatch');
 });
 test(`Rendezvous residual must not snap under J2 ${profile}`,async()=>{
  const m=await api,earth=m.getProfile(profile),mu=earth.mu,c={r:[7000,0,0],v:[0,Math.sqrt(mu/7000),0]},g={r:[0,11000,0],v:[-Math.sqrt(mu/11000),0,0]};const p=m.planCircularRendezvous(c,g,mu),opts={mu,epoch,earth,forces:{j2:true}};const x=m.executeManeuvers(c,p.burns,p.endTime,opts),y=m.propagateState(g,p.endTime,opts);assert.equal(x.status,'ok');const z=m.rendezvousResidual(x.state,y);assert.equal(z.success,false);assert.ok(z.positionError>1e-3);console.log({profile,perturbedMissKm:z.positionError,perturbedRateKmS:z.velocityError});assert.throws(()=>m.rendezvousResidual(x.state,{...y,t:y.t+1}));
 });
}
for(const profile of ['otc','wgs84']){
 test(`Gauss inverse targeting and true residual ${profile}`,async()=>{
  const m=await api,mu=m.getProfile(profile).mu,s=m.stateFromElements({p:9000,e:.2,i:.6,raan:.4,argp:.7,nu:.5},mu),dv=[1e-5,2e-5,-3e-5],g=m.gaussVariation(s,dv,mu);const p=m.planGaussImpulse(s,{a:g.a,e:g.e,i:g.i},mu,{maxDeltaV:.001});assert.equal(p.status,'planned');near(p.dv,dv,1e-16);assert.ok(Math.abs(p.actual.a-g.a)<1e-5);assert.equal(m.planGaussImpulse(s,{a:g.a,e:g.e,i:g.i},mu,{maxDeltaV:1e-6}).status,'impulse-budget');assert.equal(m.planGaussImpulse(s,{i:1,raan:1,argp:1},mu,{maxDeltaV:.1}).status,'singular-target');
 });
 test(`Target RIC burn and nonlinear replay ${profile}`,async()=>{
  const m=await api,mu=m.getProfile(profile).mu,opts={mu,epoch},n=m.circularMeanMotion(7000,mu),target={r:[7000,0,0],v:[0,n*7000,0]},T=m.propagateState(target,0,opts),s=[.01,-.02,.003,0,0,0],chase=m.chaseInitialFromRelative(T,s),p=m.planCwWaypoints(s,[{r:[.02,.01,.005],dt:500}],n,{arrivalVelocity:[0,0,0]});assert.equal(p.status,'planned');const x=m.executeRelativeManeuvers(target,chase,p.burns,p.time,opts);assert.equal(x.status,'ok');near(x.relative.slice(0,3),p.state.slice(0,3),1e-6);near(x.relative.slice(3),p.state.slice(3),1e-9);const second=x.executed.events[1],ref=m.propagateState(target,second.t,opts);near(second.dv,m.matVec(m.transpose(m.ricBasis(ref.r,ref.v)),p.burns[1].dv),1e-15);
 });
 test(`Mass-dependent acceleration after burn ${profile}`,async()=>{
  const m=await api,earth=m.getProfile(profile),mu=earth.mu,opts={mu,epoch,earth,forces:{drag:true},spacecraft:{areaToMass:.01}},s={r:[earth.re+300,0,0],v:[0,Math.sqrt(mu/(earth.re+300)),0]},propulsion={mass:1000,dryMass:500,isp:300,g0:9.80665};const x=m.executeManeuvers(s,[{t:0,dv:[0,.1,0]}],100,opts,{propulsion});assert.equal(x.status,'ok');const expected=m.propagateState(x.events[0].after,100,{...opts,spacecraft:{areaToMass:.01*1000/x.mass}});near(x.state.r,expected.r,1e-10);near(x.state.v,expected.v,1e-12);assert.throws(()=>m.executeManeuvers(s,[],100,{...opts,spacecraft:{}},{propulsion}));
 });
}
for(const profile of ['otc','wgs84']){
 test(`Combined speed and arbitrary eccentric plane change ${profile}`,async()=>{
  const m=await api,mu=m.getProfile(profile).mu;
  for(const a of [0,1e-9,.3,Math.PI])for(const [v1,v2] of [[7,7],[7,9],[0,2]])assert.ok(Math.abs(m.combinedBurnMagnitude(v1,v2,a)-Math.hypot(v2*Math.cos(a)-v1,v2*Math.sin(a)))<1e-13);
  const s=m.stateFromElements({p:10000,e:.3,i:.8,raan:.2,argp:.9,nu:1.1},mu),Q=m.ricBasis(s.r,s.v),theta=.8,normal=m.add(m.scale(Q[2],Math.cos(theta)),m.scale(Q[1],-Math.sin(theta))),j=m.planeChangeImpulse(s,normal,mu);
  near(m.unit(j.after.h),normal,1e-14);assert.ok(Math.abs(m.norm(j.v)-m.norm(s.v))<1e-13);assert.ok(Math.abs(m.dot(s.v,Q[0])-m.dot(j.v,Q[0]))<1e-13);
  assert.ok(Math.abs(j.magnitude-2*m.dot(s.v,Q[1])*Math.sin(theta/2))<1e-13);
 });
 test(`Maneuver boundary and physical constraints ${profile}`,async()=>{
  const m=await api,mu=m.getProfile(profile).mu,s={r:[7000,0,0],v:[0,Math.sqrt(mu/7000),0],t:0};
  assert.equal(m.coplanarRendezvous(7000,7000,1,mu).status,'same-rate');assert.equal(m.coorbitalPhasing(7000,-Math.PI+.001,1,mu,{minRadius:6378}).status,'infeasible-radius');
  assert.throws(()=>m.planHohmann(s,6000,mu,{minRadius:6378}));assert.throws(()=>m.applyImpulse(s,[0,1,0],mu,{frame:'RIC',reference:{...s,t:1}}));assert.throws(()=>m.applyImpulse({r:[7000,0,0],v:[1,0,0]},[0,1,0],mu,{frame:'RIC'}));
  const g=m.rocketDeltaV(1000,500,300,9.81);assert.equal(m.impulsePropellant(1000,g,300,9.81,500).feasible,true);assert.equal(m.impulsePropellant(1000,g+.001,300,9.81,500).feasible,false);assert.equal(m.rocketDeltaV(1000,1000,300,9.81),0);
 });
}
