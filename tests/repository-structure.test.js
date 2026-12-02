const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const exists=p=>fs.existsSync(path.join(root,p));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const walk=dir=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(`${dir}/${e.name}`):[`${dir}/${e.name}`]);
test('Permanent repository contract: documentation, scientific infrastructure and public routes',()=>{
 for(const p of ['README.md','ARCHITECTURE.md','CHANGELOG.md','AGENTS.md','CONTRIBUTING.md','LICENSE','MATHEMATICS.md','MATHEMATICS.tex','index.html','study-guides.html','math/index.mjs','app/load-page.mjs','docs/SCIENTIFIC_ACCEPTANCE.md','docs/VERIFICATION.md','docs/KNOWN_LIMITATIONS.md','docs/DEPLOYMENT.md','docs/EDUCATIONAL_MATHEMATICS.md','docs/module-registry.json','docs/traceability.json','docs/mathematics/index.html','scripts/build-mathematics-html.py','scripts/build-mathematics-chapters.js'])assert.ok(exists(p),p);
 for(const p of ['math/index.js','math/constants','_tests','docs/Architecture_Source_Manifest.json','docs/permanent-migration-manifest.json'])assert.ok(!exists(p),`Retired migration path: ${p}`);
 for(const p of ['tools/frames-and-time/frame-observatory','tools/frames-and-time/solar-sidereal-day',...['orbit-equation','ground-track','orbital-maneuvers','perturbations','mechanical-energy','sun-synchronous','inertial-rendezvous','orbital-elements'].map(x=>`tools/inertial-frame/${x}`),'tools/relative-frame/relative-motion-explorer','tools/relative-frame/burn-sandbox','study/test-1-practice','study/test-2-practice'])assert.ok(exists(`${p}/index.html`),`Missing public route: ${p}`);
 for(const p of [...walk('docs'),...walk('tests'),...fs.readdirSync(root)])assert.ok(!/(?:^|\/)(?:m\d+(?:[-_.]|$)|milestone[-_])/i.test(p),`Temporary stage-coded path: ${p}`);
});
test('Native runtime relative imports resolve; mathematical HTML anchors match the live registry',()=>{
 for(const p of ['math','app','tools','study','assets'].flatMap(walk).filter(p=>/\.m?js$/.test(p))){
  for(const m of read(p).matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?)["'](\.{1,2}\/[^"']+)["']/g)){
   const q=path.posix.normalize(path.posix.join(path.posix.dirname(p),m[1]));assert.ok(exists(q),`${p}: ${m[1]}`);
  }
 }
 const matrix=require('../docs/traceability.json');const html=read('docs/mathematics/index.html');
 assert.deepEqual([...html.matchAll(/\bid="eq-(\d+)"/g)].map(m=>Number(m[1])),Array.from({length:matrix.draftEquationCount},(_,i)=>i+1));
 for(const m of html.matchAll(/<use\b[^>]*(?:xlink:href|href)="#([^"\s]+)"/g))assert.ok(html.includes(`id="${m[1]}"`),`Missing glyph: ${m[1]}`);
});
