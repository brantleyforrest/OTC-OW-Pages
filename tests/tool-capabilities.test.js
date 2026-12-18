const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {TOOL_CAPABILITIES,capabilitiesForPath,effectiveSettings,cowellAvailable,permittedPatch}=require('../app/tool-capabilities.mjs');
const {Settings,DEFAULTS}=require('../app/settings.mjs');
const root=path.resolve(__dirname,'..');
const raw=Settings.normalize({...DEFAULTS,constants:'wgs84',propagator:'cowell',solver:'RK4',forces:{j2:true,drag:true,sun:true},ricModel:'exact',ricAxes:'curvilinear',cwOverlay:true});
const anyForce=s=>Object.values(s.forces).some(Boolean);
test('Every standalone tool has an explicit engineering policy, with no education dependency',()=>{
 const names=[];
 for(const category of fs.readdirSync(path.join(root,'tools'),{withFileTypes:true}).filter(x=>x.isDirectory())){
  for(const tool of fs.readdirSync(path.join(root,'tools',category.name),{withFileTypes:true}).filter(x=>x.isDirectory())){
   const id=`${category.name}/${tool.name}`,dir=path.join(root,'tools',id);
   if(!fs.existsSync(path.join(dir,'index.html'))) continue;
   names.push(id);assert.equal(capabilitiesForPath(`/prefix/tools/${id}/index.html`),TOOL_CAPABILITIES[id],id);
   assert.equal(TOOL_CAPABILITIES[id].kind,'engineering',id);
   for(const file of fs.readdirSync(dir).filter(x=>/\.m?js$/.test(x)))assert.doesNotMatch(fs.readFileSync(path.join(dir,file),'utf8'),/\b(?:from\s*|import\s*\()['"][^'"]*\/study\//,`${id}/${file}`);
  }
 }
 assert.deepEqual(names.sort(),Object.keys(TOOL_CAPABILITIES).sort());
 assert.equal(capabilitiesForPath('/prefix/tools/unknown/new/index.html').propagation,'none');
 assert.equal(capabilitiesForPath('/prefix/study/test-1-practice/index.html').kind,'educational');
 assert.equal(capabilitiesForPath('/prefix/index.html').kind,'site');
});
test('Orbital Elements always uses Kepler with no perturbations',()=>{
 const cap=capabilitiesForPath('/tools/inertial-frame/orbital-elements/');
 assert.equal(cap.propagation,'two-body');
 const s=effectiveSettings(cap,raw);
 assert.equal(s.propagator,'kepler');assert.equal(anyForce(s),false);
 assert.equal(s.constants,'wgs84');
 assert.deepEqual(permittedPatch(cap,raw,{propagator:'cowell',solver:'RK4',forces:{j2:true}}),{});
});
test('Orbital Maneuvers always uses ideal Kepler two-body motion',()=>{
 const cap=capabilitiesForPath('/tools/inertial-frame/orbital-maneuvers/');
 assert.equal(cap.propagation,'two-body');
 for(const constants of ['otc','wgs84']){
  const s=effectiveSettings(cap,{...raw,constants});
  assert.equal(s.constants,constants);assert.equal(s.propagator,'kepler');assert.equal(anyForce(s),false);
  assert.equal(cowellAvailable(cap,s),false);
  assert.deepEqual(permittedPatch(cap,raw,{propagator:'cowell',solver:'RK4',forces:{j2:true}}),{});
 }
 // Check that the scene explicitly calls the analytical path rather than the selected stateAt dispatcher.
 const src=fs.readFileSync(path.join(root,'tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-scene.js'),'utf8');
 const transfer=src.slice(src.indexOf('function transferPropagated('),src.indexOf('function satelliteTransfer('));
 assert.match(transfer,/getTrajectory\(\)\.kepler\(d\.transferSat\.r, d\.transferSat\.v, k \* d\.transferTime\)/);
 assert.doesNotMatch(transfer,/\.stateAt\(/);
});
test('Engineering capability policy restricts propagation and RIC choices for every tool',()=>{
 for(const [id,cap] of Object.entries(TOOL_CAPABILITIES)){
  for(const ricModel of ['cw','exact']){
   const requested={...raw,ricModel},before=JSON.stringify(requested),s=effectiveSettings(cap,requested);
   assert.equal(s.propagator,cowellAvailable(cap,s)?'cowell':'kepler',id);
   assert.equal(anyForce(s),s.propagator==='cowell',id);
   assert.equal(s.constants,cap.profile?'wgs84':'otc',id);
   assert.equal(s.ricModel,cap.relative?ricModel:'cw',id);
   if(s.ricModel==='cw'){assert.equal(s.ricAxes,'rectilinear');assert.equal(s.cwOverlay,false);}
   assert.equal(JSON.stringify(requested),before,'requested settings are not mutated');
   if(!cowellAvailable(cap,s))assert.equal('forces' in permittedPatch(cap,requested,{forces:{j2:true}}),false);
  }
 }
});
test('Real settings store scopes persisted/shared values and preserves unrelated site choices',()=>{
 const script=`const assert=require('node:assert/strict');
 const path=process.argv[1];globalThis.document={createElement(){return {}}};globalThis.location={pathname:path};
 const original=${JSON.stringify(raw)};let saved=JSON.stringify(original);globalThis.localStorage={getItem:()=>saved,setItem:(_k,v)=>saved=v};
 const {Settings:S,PAGE_CAPABILITIES:cap}=require('./app/settings.mjs');
 const anyForce=s=>Object.values(s.forces).some(Boolean);
 const before=S.get();const records=[];S.onChange((s,keys)=>records.push({s,keys}));
 if(cap.kind==='educational'){assert.equal(before.constants,'otc');assert.equal(before.propagator,'kepler');assert.equal(before.ricModel,'cw');S.set({constants:'wgs84',propagator:'cowell',ricModel:'exact'});S.useShared(original);assert.deepEqual(S.get(),before);assert.equal(JSON.parse(saved).constants,'wgs84');}
 else if(cap.propagation==='relative'){assert.equal(before.propagator,'cowell');S.set({ricModel:'cw'});assert.equal(S.get().propagator,'kepler');assert.equal(anyForce(S.get()),false);assert.equal(JSON.parse(saved).propagator,'cowell');S.set({forces:{j2:false},propagator:'cowell'});assert.equal(JSON.parse(saved).forces.j2,true);S.set({ricModel:'exact'});assert.equal(S.get().propagator,'cowell');assert.equal(S.get().forces.j2,true);assert.ok(records.some(r=>r.keys.includes('propagator')));S.useShared({...original,ricModel:'cw'});assert.equal(S.get().propagator,'kepler');assert.equal(anyForce(S.get()),false);S.keepShared();assert.equal(JSON.parse(saved).propagator,'cowell');}
 else if(cap.propagation==='two-body'||cap.propagation==='none'){assert.equal(before.propagator,'kepler');assert.equal(anyForce(before),false);S.set({propagator:'cowell',forces:{j2:false},ricModel:'exact'});assert.deepEqual(S.get(),before);assert.equal(JSON.parse(saved).propagator,'cowell');assert.equal(JSON.parse(saved).forces.j2,true);S.useShared({...original,constants:'otc'});assert.equal(S.get().propagator,'kepler');assert.equal(anyForce(S.get()),false);assert.equal(S.get().constants,'otc');S.keepShared();assert.equal(JSON.parse(saved).propagator,'cowell');}
 else{assert.equal(before.propagator,'cowell');assert.equal(anyForce(before),true);assert.equal(before.ricModel,'cw');}`;
 for(const id of Object.keys(TOOL_CAPABILITIES))execFileSync(process.execPath,['-e',script,`/prefix/tools/${id}/index.html`],{cwd:root});
 execFileSync(process.execPath,['-e',script,'/prefix/study/test-1-practice/index.html'],{cwd:root});
});
test('Rendezvous presets cannot override selected engineering constants',async()=>{
 const {getRendezvousPlanModel}=await import('../tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js');
 const {getProfile}=await import('../math/index.mjs');
 for(const id of ['otc','wgs84']){
  const C=getProfile(id),plan=getRendezvousPlanModel(C),args={Rchase:7000,Rtarget:14000,phi0:30};
  const actual=plan.solveRendezvous('coplanar',args),oldExampleFlag=plan.solveRendezvous('coplanar',args,true);
  assert.equal(actual.constants.MU,C.mu);assert.equal(actual.constants.R_EARTH,C.re);assert.deepEqual(oldExampleFlag,actual);
 }
});
test('Practice math remains invariant under engineering settings changes',()=>{
 const script=`const assert=require('node:assert/strict');globalThis.window=globalThis;const {Settings:S}=require('./app/settings.mjs');require('./study/practice-common.js');require('./study/test-1-practice/test-1-practice-math.js');require('./study/test-2-practice/test-2-practice-math.js');const E=globalThis.TestReviewMath;assert.equal(E.model.id,'otc-astrodynamics');assert.equal(E.model.revision,1);assert.equal(E.constants.id,'otc');assert.equal(E.OC.Settings,undefined);const before=E.otc.meanMotion(7000);S.set({constants:'wgs84',propagator:'cowell',ricModel:'exact',forces:{j2:true}});assert.equal(E.otc.meanMotion(7000),before);assert.equal(E.constants.id,'otc');assert.equal(E.model.constantProfile,'otc');`;
 execFileSync(process.execPath,['-e',script],{cwd:root});
});
