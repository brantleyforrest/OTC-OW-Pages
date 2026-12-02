const {test}=require('node:test'),assert=require('node:assert/strict');
globalThis.window=globalThis;require('./load-math.js');require('../study/answer-check.js');require('../assets/tex-render.js');require('../study/test-1-practice/test-1-rendezvous-problems.js');require('../study/test-1-practice/test-1-propulsion-problems.js');
const R=require('./reference-data.json'),G=require('./supplementary-reference.json');
const close=(a,b,t)=>assert.ok(Math.abs(a-b)<=t,`${a} vs ${b}, tol ${t}`),near=(a,b,t)=>a.forEach((x,i)=>close(x,b[i],t));
for(const p of ['otc','wgs84']){
 const T=globalThis.TestReviewMath.bind(require("../math/index.mjs").constants.SETS[p]),mu=require("../math/index.mjs").constants.SETS[p].mu;
 test(`Practice CW and modal state vs independent matrix exponential: ${p}`,()=>{
  const cases=R.relative.cw.filter(c=>c.profile===p);assert.ok(cases.length);
  for(const c of cases){const got=T.rpo.cwPropagate(c.state,c.n,c.t),modal=T.rpo.stateFromRmoe(T.rpo.rmoeFromState(c.state,c.n),c.n,c.t);near(got.slice(0,3),c.expected.slice(0,3),2e-7);near(got.slice(3),c.expected.slice(3),2e-10);near(modal,got,2e-7);}
 });
 test(`Practice apsis and element inversion: ${p}`,()=>{
  for(const e of [.02,.3,.8]){const a=36000,r=a*(1-e),v=Math.sqrt(mu*(1+e)/r),q=T.rvCoe.solve([r,0,0],[0,v,0]);close(q.a,a,1e-8);close(q.eMag,e,1e-14);close(T.rvCoe.inverseA(r,v),1/a,1e-17);close(T.rvCoe.apsisSpeed('perigee',r,e),v,1e-13);}
 });
 test(`Practice eccentricity inversion: ${p}`,()=>{
  for(const e of [0,.1,.5,.95]){const period=19000; // integrate time via dt/dnu = r²/h; independently midpoint integrate 0..pi/2
   let time=0;const N=20000;for(let k=0;k<N;k++){const f=(k+.5)*Math.PI/(2*N);time+=(1-e*e)**1.5/(1+e*Math.cos(f))**2*period/(4*N);}
   close(T.groundTrack.eccentricityFor(time/3600,period),e,2e-8);}
 });
 test(`Practice ground track uniform Earth rotation: ${p}`,()=>{
  const c=G.ground.find(c=>c.profile===p&&c.coe.e===0),{a,i}=c.coe,n=Math.sqrt(mu/a**3),D=180/Math.PI,lambda=45;const m={M0:0,e:0,i:i*D,argp:0,n,lambda1:lambda};
  for(const t of [0,1400,3300,5000]){const u=n*t,angle=lambda/D-T.groundTrack.EARTH_DEG_PER_HOUR/D*t/3600,x=Math.cos(u),y=Math.cos(i)*Math.sin(u),z=Math.sin(i)*Math.sin(u);const xf=Math.cos(angle)*x-Math.sin(angle)*y,yf=Math.sin(angle)*x+Math.cos(angle)*y;const q=T.groundTrack.trackPoint(m,t);close(q.lat,Math.atan2(z,Math.hypot(xf,yf))*D,1e-10);close(Math.sin(q.lon/D),Math.sin(Math.atan2(yf,xf)),1e-12);close(Math.cos(q.lon/D),Math.cos(Math.atan2(yf,xf)),1e-12);}
 });
}
test('All 17 propulsion practice templates generate and grade reproducibly',()=>{
 const P=globalThis.Test1PropulsionProblems;let seed=147213;const random=Math.random;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;};try{const seen=new Set();for(const id of P.templates){for(let k=0;k<12;k++){const p=P.generate(null,id);seen.add(p.type);for(const f of p.fields){const a=p.answers[f.key];assert.ok(a!==undefined);assert.ok(Number.isFinite(a.value));assert.equal(P.grade(f.tolerance,f.unitType==='yesno'?(a.value?'yes':'no'):String(a.value),a.value,f.unitType),'right');}}}assert.equal(seen.size,17);}finally{Math.random=random;}
});
test('Course grading uses circular differences, explicit tolerances and rejects invalid numbers',()=>{const C=globalThis.AnswerCheck;assert.equal(C.grade({absolute:1,wrap:360},'359.5',0),'right');assert.equal(C.grade({absolute:1,wrap:360},'358',0),'wrong');assert.equal(C.grade({relative:.01},'101',100),'right');assert.equal(C.grade({relative:.01},'102',100),'wrong');assert.equal(C.grade({absolute:1},'Infinity',0),'invalid');});
