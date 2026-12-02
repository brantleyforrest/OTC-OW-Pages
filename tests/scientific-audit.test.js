const {test}=require('node:test'),assert=require('node:assert/strict');
const K=require('../math/index.mjs'),refs=require('./reference-data.json');
const epoch=Date.UTC(2026,0,1),norm=x=>Math.hypot(...x),dist=(a,b)=>norm(a.map((x,i)=>x-b[i]));
const close=(a,b,t,label='')=>assert.ok(Math.abs(a-b)<=t,`${label}: ${a} vs ${b}, tolerance ${t}`);
for(const c of refs.propagation.events)for(const solver of ['PD78','RK4'])test(`Cowell refined surface stop ${c.profile} ${c.label} ${c.direction} ${solver}`,()=>{
 const mu=K.getProfile(c.profile).mu,opts={mu,epoch,minRadius:c.limit,method:'cowell',solver,stepsPerOrbit:2000,maxSampleStep:40};
 for(const sampled of [true,false]){
  const s=K.createPropagationService({r:c.r,v:c.v},opts),a=s.stateAt(c.time*.9,{sampled}),b=s.stateAt(c.time+c.direction*500,{sampled});
  assert.equal(a.status,'ok');assert.equal(b.status,'stopped',JSON.stringify(b.stop));assert.equal(b.stop.code,'minimum-radius');assert.ok(norm(b.r)>c.limit);
  // Last exterior state should be near the independently calculated crossing, not an exact root.
  assert.ok(Math.abs(b.t-c.time)<.002,`${solver} event ${b.t} vs ${c.time}`);assert.ok(dist(b.r,c.state.r)<.02);
  assert.equal(b.epochMs,epoch+1000*b.t);assert.equal(s.stateAt(-c.direction).status,'ok');
  console.log(JSON.stringify({solver,profile:c.profile,label:c.label,direction:c.direction,sampled,eventErrorS:b.t-c.time,clearanceKm:norm(b.r)-c.limit}));
 }
});
test('Hermite exterior criterion catches an interior excursion despite exterior endpoints',()=>{
 const n0={t:0,r:[7,0,0],v:[-8,0,0],a:[0,0,0]},n1={t:1,r:[7,0,0],v:[8,0,0],a:[0,0,0]};
 assert.ok(norm(K.quinticHermite(n0,n1,.5).r)<6);assert.equal(K.exteriorHermiteSegment(n0,n1,6),false);
 const safe={...n1,r:[7,.1,0],v:[0,.1,0]};const start={...n0,v:[0,.1,0]};assert.equal(K.exteriorHermiteSegment(start,safe,6),true);assert.equal(K.exteriorHermiteSegment(safe,start,6),true);
});
test('Grazing ellipse with exterior endpoints cannot skip its interior periapsis',()=>{
 const mu=398600.4418,a=7000,e=.1,rp=a*(1-e),P=K.ellipsePeriod(a,mu),r=[a*(1+e),0,0],v=[0,Math.sqrt(mu*(2/r[0]-1/a)),0];
 for(const solver of ['PD78','RK4']){
  const options={mu,epoch,method:'cowell',solver,stepsPerOrbit:2000,minRadius:rp+.0001};const s=K.createPropagationService({r,v},options);
  const out=s.stateAt(P,{sampled:false});assert.equal(out.status,'stopped',JSON.stringify(out.stop));assert.ok(out.t<P/2&&norm(out.r)>options.minRadius);
  const safe=K.propagateState({r,v},P,{...options,minRadius:rp-1});assert.equal(safe.status,'ok',JSON.stringify(safe.stop));
 }
});
test('Stable differential mean motion and desired phase at nearly equal radii',()=>{
 const r=7000,mu=398600.4418,n=Math.sqrt(mu/r**3);
 for(const dr of [-1e-7,-.001,.001,1e-7]){
  const rt=r+dr,q=K.circularRendezvousTiming(r,rt,.3,mu),actual=rt-r;
  assert.equal(q.status,'planned');assert.ok(q.wait>=0&&q.wait<q.synodicPeriod);
  close(q.rate/(1.5*n*actual/r),1,1e-6,'linear limit');
  close(Math.sin(.3+q.rate*q.wait-q.desired),0,1e-12,'phase residual');
 }
 assert.equal(K.circularRendezvousTiming(r,r,.3,mu).status,'same-rate');
});
test('Validated inverse period, ground-track eccentricity and near-parallel plane angle',()=>{
 const mu=398600.4418,a=7000,P=K.ellipsePeriod(a,mu);close(K.semimajorAxisFromPeriod(P,mu),a,1e-10);
 for(const e of [0,.1,.5,.95]){const t=P/(2*Math.PI)*(Math.acos(e)-e*Math.sqrt(1-e*e));close(K.eccentricityFromQuarterAnomalyTime(t,P),e,2e-14);}
 assert.throws(()=>K.eccentricityFromQuarterAnomalyTime(P/2,P));assert.throws(()=>K.eccentricityFromQuarterAnomalyTime(P*1e-5,P));
 close(K.orbitalPlaneAngle({i:1,raan:.2},{i:1+1e-10,raan:.2}),1e-10,1e-15);
 close(K.orbitalPlaneAngle({i:0,raan:0},{i:Math.PI,raan:1}),Math.PI,1e-15);
});
test('Practice arrival replays an imperfect final impulse rather than teleporting',()=>{
 require('./load-math.js');const P=globalThis.TestReviewMath.rendezvous,m=P.solveCoplanar({Rchase:7000,Rtarget:9000,phi0:40});
 const ideal=P.stateAt(m,m.arrival);assert.ok(dist(ideal.chase.r,ideal.target.r)<1e-6);assert.ok(dist(ideal.chase.v,ideal.target.v)<1e-8);
 m.events.at(-1).dv[0]+=.01;const actual=P.stateAt(m,m.arrival);close(dist(actual.chase.v,actual.target.v),.01,1e-8);assert.ok(dist(P.stateAt(m,m.arrival+60).chase.r,P.stateAt(m,m.arrival+60).target.r)>.1);
});
test('Frame observatory exact speeds use the physical state and uniform rotation',()=>{
 const O=require('./load-math.js'),S=O.OC.Settings,prev=S.get();try{S.set({propagator:'kepler'});
 const m=O.bind(K.getProfile('otc')),F=m.frames,s=F.makeScenario({radius:7000,inclination:.4,raan:.2,startAngle:.5,separation:20,tiltOffset:.003,siteLongitude:.2}),t=600;
 close(F.speedInFrame('ECI','target',t,s),Math.sqrt(m.constants.mu/7000),1e-12);
 close(F.speedInFrame('ECI','site',t,s),m.constants.re*m.constants.omegaE,1e-12);
 close(F.speedInFrame('ECEF','site',t,s),0,1e-12);close(F.speedInFrame('RIC','target',t,s),0,1e-12);
 const h=.01;for(const frame of ['ECI','ECEF','RIC']){const pos=t=>F.coordinates(frame,F.positionEci(s.second,t),t,s),a=pos(t-h),b=pos(t+h);close(F.speedInFrame(frame,'second',t,s),dist(a,b)/(2*h),1e-7);}
 }finally{S.set(prev);}
});
