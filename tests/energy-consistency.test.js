const {test}=require('node:test');
const assert=require('node:assert/strict');
const OM=require('./load-math.js');
const K=require('../math/index.mjs');
test('Specific orbital energy agrees with independent Cartesian calculation and the application adapter',()=>{
 for(const profile of ['otc','wgs84']){
   const C=K.getProfile(profile),m=OM.bind(OM.OC.SETS[profile]);
   const r=[7000,0,0],v=[0,8,0];
   const expected=(v[0]**2+v[1]**2+v[2]**2)/2-C.mu/Math.hypot(...r);
   assert.ok(Math.abs(expected-K.orbitalInvariants(r,v,C.mu).energy)<1e-12);
   assert.ok(Math.abs(expected-m.elements.elementsFromRv(r,v).energy)<1e-12);
 }
});
