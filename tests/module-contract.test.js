const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),reg=require('../docs/module-registry.json'),matrix=require('../docs/traceability.json');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const list=dir=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(x=>x.isDirectory()?list(`${dir}/${x.name}`):[`${dir}/${x.name}`]);
const deps=p=>[...new Set([...read(p).matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)].map(m=>{assert.ok(m[1].startsWith('.'),`Nonlocal dependency ${p}: ${m[1]}`);return path.posix.normalize(path.posix.join(path.posix.dirname(p),m[1]));}))].sort();
test('Portable module registry covers every module and test; dependencies are acyclic',()=>{
 for(const s of reg.subsystems){assert.ok(fs.existsSync(path.join(root,s.guide)),s.guide);assert.ok(reg.modules.some(m=>m.subsystem===s.path.split('/')[1]));}
 const paths=reg.modules.map(m=>m.path),set=new Set(paths);assert.equal(set.size,paths.length);assert.deepEqual([...paths,reg.entryPoint].sort(),list('math').filter(p=>p.endsWith('.mjs')).sort());
 assert.deepEqual(deps(reg.entryPoint),paths.slice().sort());const ids=new Set(matrix.records.map(r=>r.id)),active=new Set(),done=new Set();
 for(const m of reg.modules){assert.match(m.path,/^math\/[^.].*\.mjs$/);assert.ok(m.purpose.trim());assert.equal(m.subsystem,m.path.split('/')[1]);assert.ok(reg.subsystems.some(s=>s.path===`math/${m.subsystem}`));assert.equal(m.guide,m.path.replace(/\.mjs$/,'.README.md'));assert.ok(fs.existsSync(path.join(root,m.guide)),m.guide);assert.ok(m.tests.length);m.tests.forEach(t=>assert.ok(fs.existsSync(path.join(root,t)),t));const expected=deps(m.path);assert.deepEqual(m.dependencies,expected,m.path);assert.ok(expected.every(d=>set.has(d)),m.path);assert.deepEqual(m.equationIds,[...new Set([...read(m.path).matchAll(/@eq ([\w-]+) — Equation/g)].map(x=>x[1]))].sort());m.equationIds.forEach(id=>assert.ok(ids.has(id),id));}
 const visit=p=>{if(done.has(p))return;assert.ok(!active.has(p),`Dependency cycle at ${p}`);active.add(p);reg.modules.find(m=>m.path===p).dependencies.forEach(visit);active.delete(p);done.add(p);};paths.forEach(visit);
 console.log(`${paths.length} registered portable modules, acyclic dependency graph and complete entry point`);
});
test('Public API exports every registered symbol without ambiguity',async()=>{
 const load=p=>import(pathToFileURL(path.join(root,p)).href),api=await load(reg.entryPoint),owners=new Map();
 for(const m of reg.modules){const ns=await load(m.path);for(const k of Object.keys(ns)){assert.ok(!owners.has(k),`Duplicate public name ${k}: ${owners.get(k)}, ${m.path}`);owners.set(k,m.path);assert.equal(api[k],ns[k],`Missing or conflicting public export ${k}`);}}
 assert.deepEqual(Object.keys(api).sort(),[...owners.keys()].sort());assert.equal(globalThis.OrbitMath,undefined);assert.equal(globalThis.TestReviewMath,undefined);
 console.log(`${owners.size} unambiguous public exports`);
});
