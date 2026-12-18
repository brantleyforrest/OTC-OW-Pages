const {test}=require('node:test'),assert=require('node:assert/strict');
const K=require('../math/index.mjs');
const close=(x,y,t)=>assert.ok(Math.abs(x-y)<=t,`${x} vs ${y}, tolerance ${t}`);
test('Ideal rocket inverse relationships, independent scalar reference and SI conversion',()=>{
 for(const profile of Object.values(K.constants.SETS)){
  const g=profile.g0,isp=300,m0=1200,mf=950;
  const dv=isp*g*Math.log(m0/mf)/1000;
  close(K.rocketDeltaV(m0,mf,isp,g),dv,1e-14);
  close(K.rocketMassRatio(dv,isp,g),m0/mf,1e-14);
  close(K.rocketFinalMass(m0,dv,isp,g),mf,1e-10);
  close(K.rocketInitialMass(mf,dv,isp,g),m0,1e-10);
  close(K.rocketSpecificImpulse(m0,mf,dv,g),isp,1e-10);
  assert.equal(K.rocketFinalMass(m0,0,isp,g),m0);
  assert.throws(()=>K.rocketSpecificImpulse(m0,m0,dv,g));
  assert.throws(()=>K.rocketMassRatio(-1,isp,g));
 }
});
test('Ignition-mass approximation remains distinct from exact ideal constant thrust mass flow',()=>{
 const m0=1000,mf=900,isp=300,g=9.81,F=50;
 const dv=isp*g*Math.log(m0/mf)/1000;
 close(K.thrustAcceleration(F,m0),0.00005,1e-18);
 const expected=1000*dv*m0/F;
 close(K.ignitionBurnDuration(dv,F,m0),expected,1e-10);
 close(K.ignitionThrust(dv,expected,m0),F,1e-12);
 assert.ok(expected>K.constantThrustEstimate(m0,mf,isp,g,F).duration);
 assert.throws(()=>K.ignitionThrust(dv,0,m0));
});
test('Practice canonical CW and universal solvers, fixed OTC profile despite application preferences',()=>{
 require('./load-math.js'); const P=globalThis.TestReviewMath, C=K.getProfile('otc');
 const prefs=require('../app/settings.mjs');const before=prefs.Settings.get();
 try{
  prefs.Settings.set({constants:'wgs84',propagator:'cowell'});
  assert.equal(P.otc.MU,C.mu);const n=K.circularMeanMotion(7000,C.mu),s=[1,2,3,.001,-.002,.003];
  assert.deepEqual(P.rpo.cwPropagate(s,n,1200),K.cwPropagate(s,n,1200));
  const r=[7000,0,0],v=[0,8,0],q=K.propagateUniversal(r,v,1800,C.mu);
  assert.deepEqual(P.rendezvous.propagate(r,v,1800),{r:q.r,v:q.v});
 }finally{prefs.Settings.set(before);}
});
test('Bound apsis speed and signed reciprocal semimajor axis (Equation 202)',()=>{
 const mu=398600.4418,a=10000,e=.3;
 for(const [kind,r] of [['perigee',a*(1-e)],['apogee',a*(1+e)]]){
  const v=K.apsisSpeed(kind,r,e,mu);close(v,Math.sqrt(mu*(2/r-1/a)),1e-14);
  close(K.reciprocalSemimajorAxis(r,v,mu),1/a,1e-18);
 }
 close(K.reciprocalSemimajorAxis(7000,Math.sqrt(2*mu/7000),mu),0,1e-18);
 assert.ok(K.reciprocalSemimajorAxis(7000,12,mu)<0);
 assert.throws(()=>K.apsisSpeed('invalid',7000,.3,mu));
});
