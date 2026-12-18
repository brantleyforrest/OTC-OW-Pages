const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
test('Ideal transfer replay meets its analytical apsis in both physical profiles despite saved/shared Cowell settings',()=>{
 const script=`const assert=require('node:assert/strict');
 globalThis.document={createElement(){return {}}};globalThis.location={pathname:'/tools/inertial-frame/orbital-maneuvers/index.html'};
 let saved=JSON.stringify({constants:'otc',propagator:'cowell',solver:'PD78',forces:{j2:true,drag:true,sun:true}});
 globalThis.localStorage={getItem:()=>saved,setItem:(_k,v)=>saved=v};
 const {Settings:S}=require('./app/settings.mjs');const {getTrajectory}=require('./app/trajectory.mjs');
 const {getManeuverModel,getManeuverGeometryModel}=require('./tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js');
 const {getProfile}=require('./math/index.mjs');
 for(const id of ['otc','wgs84']){
  S.set({constants:id,propagator:'cowell',forces:{j2:true}});
  S.useShared({constants:id,propagator:'cowell',solver:'RK4',forces:{j2:true,drag:true}});
  assert.equal(S.get().constants,id);assert.equal(S.get().propagator,'kepler');assert(!Object.values(S.get().forces).some(Boolean));
  const C=getProfile(id),P=getTrajectory(C),M=getManeuverModel(C),G=getManeuverGeometryModel(C);
  assert.equal(P.propagatorName(),'kepler');
  for(const [R1,R2] of [[7000,14000],[14000,7000],[7000,42164],[42164,7000]]){
   for(const inc of [0,28.5,90,135]){
    const h=M.solveHohmann(R1,R2),p=G.orbitPosition(R1,inc,0,0),d=G.orbitDirection(inc,0,0),q=G.orbitPosition(R2,inc,0,180);
    const r0=[p.x,p.y,p.z],v0=[d.x*h.v_tx1,d.y*h.v_tx1,d.z*h.v_tx1];
    const actual=P.kepler(r0,v0,h.tof_s),target=[q.x,q.y,q.z];
    assert.ok(Math.hypot(...actual.r.map((x,k)=>x-target[k]))<1e-6,id+' position continuity');
    assert.ok(Math.abs(Math.hypot(...actual.v)-h.v_tx2)<1e-9,id+' arrival speed');
   }
  }
  S.keepShared();assert.equal(JSON.parse(saved).propagator,'cowell');
 }
 console.log('32 ideal transfer cases: two profiles, raising/lowering radii, four plane inclinations');`;
 assert.match(execFileSync(process.execPath,['-e',script],{cwd:path.resolve(__dirname,'..'),encoding:'utf8'}),/32 ideal transfer cases/);
});
