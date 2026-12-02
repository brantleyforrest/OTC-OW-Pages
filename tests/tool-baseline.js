// Original numerical fixtures, now exercised through native module imports.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const epoch=Date.parse('2026-01-01T00:00:00Z'),el={a:8000,e:.1,i:51.6,raan:30,argp:40,nu:25},rad=Math.PI/180;
const fixture=require('./tool-baseline-corrected.json');
const shared=require('./load-math.js'),oc=shared.OC;
const sections={'orbital-elements':'coe','ground-track':'groundTrack','orbital-maneuvers':'maneuver','inertial-rendezvous':'rendezvousPlan','mechanical-energy':'energy','orbit-equation':'orbit','perturbations':'perturbation','sun-synchronous':'sunSync','frame-observatory':'frames','solar-sidereal-day':'earthRotation','burn-sandbox':'burns'};
function outputs(ctx,file){const {m,tr,oc}=ctx;
 if(file==='index.html')return {constants:oc.Settings.active().mu,solver:oc.Settings.get().solver};
 if(tr)return file.includes('test-1')?{mu:tr.otc.MU,hohmann:tr.maneuver.solveHohmann(7000,14000)}:{mu:tr.rpo.MU,cw:tr.rpo.cwPropagate([1,2,3,.001,.002,.003],tr.rpo.meanMotion(7000),600)};
 const n=Math.sqrt(m.constants.mu/7000**3);
 if(m.coe)return m.coe.orbitState(el);
 if(m.groundTrack)return {position:m.groundTrack.positionAt(el,m.groundTrack.orbitBasis(el),25),shortTime:m.groundTrack.shortestTimeBetween(el,25,90),turn:m.groundTrack.earthTurn(600)};
 if(m.maneuver)return m.maneuver.solveHohmann(7000,14000);
 if(m.rendezvousPlan){const a=m.rendezvousPlan.solveRendezvous('coplanar',{Rchase:7000,Rtarget:14000,phi0:30},false);return a;}
 if(m.energy)return m.energy.pointAt(m.energy.orbitFromAltitudes(400,2000),.6);
 if(m.orbit)return m.orbit.orbitValues(8000,.1,25);
 if(m.perturbation)return {rates:m.perturbation.j2Rates(8000,.1,51.6),accel:m.perturbation.accelerationsAt(600)};
 if(m.sunSync)return {inclination:m.sunSync.sunSyncInclination(7000),raan:m.sunSync.raanAfter(30,7000,m.sunSync.sunSyncInclination(7000),2)};
 if(m.frames){const s=m.frames.makeScenario({radius:7000,inclination:51.6*rad,raan:30*rad,startAngle:0,separation:20,tiltOffset:.2*rad,siteLongitude:0});return {r:m.frames.positionEci(s.target,600),ric:m.frames.ricBasis(s,600),site:m.frames.sitePositionEci(s,600)};}
 if(m.earthRotation)return {sidereal:m.earthRotation.SIDEREAL_DAY,travel:m.earthRotation.orbitTravelDuring(600)};
 if(m.burns)return m.burns.naturalNmc(n);
 if(file.includes('relative-motion-explorer')){const t=m.exact.targetSat({...el,a:7000,e:0}),ch=m.exact.chaseSatFromRic([1,2,3,.001,.002,.003],t,0);return {cw:m.cw.cwPropagate([1,2,3,.001,.002,.003],n,600),exact:m.exact.relativeStateSats(t,ch,600)};}
 throw new Error('No baseline scenario for '+file);
}
function clean(x){return JSON.parse(JSON.stringify(x,(_,v)=>{if(typeof v==='number'&&!Number.isFinite(v))throw new Error('Nonfinite snapshot');if(ArrayBuffer.isView(v))return Array.from(v);return v;}));}
function compare(a,b,p='root'){if(typeof a==='number'){assert.ok(typeof b==='number'&&Math.abs(a-b)<=1e-10+1e-12*Math.max(Math.abs(a),Math.abs(b)),`${p}: ${a} != ${b}`);}else if(a!==null&&typeof a==='object'){assert.deepEqual(Object.keys(a),Object.keys(b),p);for(const k of Object.keys(a))compare(a[k],b[k],p+'.'+k);}else assert.equal(a,b,p);}
for(const {file,profiles} of fixture.pages){for(const profile of ['otc','wgs84']){
 oc.Settings.reset();oc.Settings.set({constants:profile,startMs:epoch});
 const bound=shared.bind(),key=sections[path.basename(path.dirname(file))];
 const m={constants:bound.constants,exact:bound.exact,cw:bound.cw};if(key)m[key]=bound[key];
 const tr=file.startsWith('study/')?globalThis.TestReviewMath:null;
 compare(profiles[profile],clean(outputs({m,tr,oc},file)),file+'.'+profile);
}}
for(const profile of ['otc','wgs84'])for(const [name,propagator,solver,j2] of [['kepler','kepler','PD78',false],['pd78-central','cowell','PD78',false],['rk4-central','cowell','RK4',false],['pd78-j2','cowell','PD78',true]]){
 oc.Settings.reset();oc.Settings.set({constants:profile,startMs:epoch,propagator,solver,forces:{j2}});
 const m=shared.bind(),t=m.exact.targetSat({...el,a:7000,e:0}),ch=m.exact.chaseSatFromRic([1,2,3,.001,.002,.003],t,0);
 compare(fixture.propagationModes[profile][name],clean({rect:m.exact.relativeStateSats(t,ch,600,'rectilinear'),curv:m.exact.relativeStateSats(t,ch,600,'curvilinear')}),profile+'.'+name);
}
assert.equal(globalThis.OrbitMath,undefined);assert.equal(globalThis.OrbitConstants,undefined);
console.log(`${fixture.pages.length} page numerical baselines × 2 profiles and eight propagation cases verified; native imports. `);
