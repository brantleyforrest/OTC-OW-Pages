const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const OM=require('./load-math.js'),root=path.resolve(__dirname,'..');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
test('No generated classic mathematics or production math globals remain',()=>{
 for(const f of ['math/common.js','math/index.js','math/propagation/solvers.js','math/constants/shared.js','docs/classic-bundle-manifest.json'])assert.equal(fs.existsSync(path.join(root,f)),false,f);
 assert.equal(globalThis.OrbitMath,undefined);assert.equal(globalThis.OrbitConstants,undefined);
});
test('Native services expose canonical API and only supported tableaux',async()=>{
 const K=await import('../math/index.mjs');assert.deepEqual(Object.keys(OM.canonical).sort(),Object.keys(K).sort());
 assert.deepEqual(OM.OC.SOLVERS,K.TABLEAUS);assert.deepEqual(OM.OC.SOLVER_IDS.slice().sort(),['PD78','RK4']);
 const r=[7000,0,0],v=[0,8,0],epoch=Date.UTC(2026,0,1);
 for(const profile of ['otc','wgs84']){
  const c=OM.OC.SETS[profile],m=OM.bind(c),mu=c.mu;
  const q=K.propagateKepler(r,v,1800,mu);assert.deepEqual(m.keplerPropagator.kepler(r,v,1800),{r:q.r,v:q.v});
  const n=K.circularMeanMotion(7000,mu),state=[1,2,3,.001,.002,.003];assert.deepEqual(m.cw.cwPropagate(state,n,300),K.cwPropagate(state,n,300));
  const cfg={mu,earth:{...m.forces.DEFAULT_CONSTANTS,...c},epoch,solver:'PD78'};
  const p=K.propagateCowell(r,v,1800,cfg),actual=m.cowell.propagate(r,v,1800,{constants:c,epoch,solver:'PD78'});assert.deepEqual(actual.r,p.r);assert.deepEqual(actual.v,p.v);
  const prepared=K.createCowellStepper(cfg);assert.deepEqual(prepared(r,v,1800,epoch),p);
  assert.throws(()=>m.cowell.propagate(r,v,1800,{constants:c,epoch,solver:'DP45'}));assert.throws(()=>m.cowell.propagate(r,v,1800,{constants:c,epoch,solver:'RKF45'}));
 }
});
