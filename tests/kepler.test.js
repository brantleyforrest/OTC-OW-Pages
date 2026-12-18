const {test}=require('node:test');const assert=require('node:assert/strict');
const d=require('./reference-data.json');const api=import('../math/index.mjs');
const err=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
function state(y,c){assert.ok(err(y.r,c.expected.r)<=1e-6,`position ${err(y.r,c.expected.r)} km`);assert.ok(err(y.v,c.expected.v)<=1e-9,`velocity ${err(y.v,c.expected.v)} km/s`);if(y.coefficients){const {f,g,fd,gd}=y.coefficients;assert.ok(Math.abs(f*gd-fd*g-1)<1e-10,'Lagrange identity');}}
for(const c of [...d.twoBody,...d.kepler.states])test(`Kepler independent ${c.profile} ${c.kind} ${c.dt}`,async()=>{
 const m=await api,mu=d.profiles[c.profile].mu;
 state(m.propagateUniversal(c.r,c.v,c.dt,mu),c);state(m.propagateKepler(c.r,c.v,c.dt,mu),c);
 if(['circular','example','high-e','inclined','near-parabolic-bound','tiny-time'].includes(c.kind))state(m.propagateElliptical(c.r,c.v,c.dt,mu),c);
});
for(const c of d.kepler.stumpff)test(`Stumpff high precision z=${c.z}`,async()=>{const m=await api,y=m.stumpff(c.z);for(const k of ['C','S'])assert.ok(Math.abs(y[k]-c[k])<=4e-15*Math.abs(c[k]),`${k}: ${y[k]} vs ${c[k]}`);});
for(const c of d.kepler.collisions)test(`Radial collision ${c.profile} ${c.v[0]}`,async()=>{const m=await api;assert.throws(()=>m.propagateUniversal(c.r,c.v,c.dt,d.profiles[c.profile].mu),/collision/i);});
for(const name of Object.keys(d.profiles))test(`Kepler invariants, signed periods and reverse ${name}`,async()=>{
 const m=await api,mu=d.profiles[name].mu,r=[7000,0,0],v=[0,8,0],a=1/(2/7000-64/mu),P=2*Math.PI*Math.sqrt(a**3/mu);
 for(const fn of [m.propagateElliptical,m.propagateUniversal]){
  const y=fn(r,v,1800,mu),back=fn(y.r,y.v,-1800,mu),many=fn(r,v,1000*P+1800,mu),negative=fn(r,v,-1000*P+1800,mu);
  assert.ok(err(back.r,r)<1e-7&&err(back.v,v)<1e-10);for(const z of [many,negative])assert.ok(err(z.r,y.r)<1e-5&&err(z.v,y.v)<1e-8);
  const i=m.orbitalInvariants(r,v,mu),j=m.orbitalInvariants(y.r,y.v,mu);assert.ok(Math.abs(i.energy-j.energy)<1e-11&&err(i.h,j.h)<1e-8&&err(i.eVec,j.eVec)<1e-12);
 }
});
test('Kepler invalid inputs, exact zero, open/radial dispatch and iteration limit',async()=>{
 const m=await api,mu=398600.4418,r=[7000,0,0],v=[0,8,0];for(const fn of [m.propagateElliptical,m.propagateUniversal]){
  assert.throws(()=>fn([0,0,0],v,100,mu),/collision/i);assert.throws(()=>fn(r,v,100,-mu));assert.throws(()=>fn(r,v,NaN,mu));assert.throws(()=>fn(r,v,1800,mu,{maxIterations:1}),/iteration limit/);
  const z=fn(r,v,0,mu);assert.deepEqual(z.r,r);assert.notEqual(z.r,r);assert.deepEqual(z.v,v);assert.notEqual(z.v,v);
 }
 assert.throws(()=>m.propagateElliptical(r,[0,12,0],10,mu),/bound nonradial/);assert.throws(()=>m.propagateElliptical(r,[1,0,0],10,mu),/bound nonradial/);assert.equal(m.propagateKepler(r,[0,12,0],10,mu).method,'universal');
});
