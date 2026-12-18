const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const matrix=require('../docs/traceability.json');
const root=path.resolve(__dirname,'..');
test('Traceability: source hashes, exact ranges, tests, continuous equation numbers and source comments',()=>{
 assert.match(matrix.baselineProvenance.archivedRevision,/^[0-9a-f]{40}$/);
 assert.match(matrix.baselineProvenance.originalSourceArchiveSha256,/^[0-9a-f]{64}$/);const ids=new Set(), numbers=new Set();
 const science=fs.readFileSync(path.join(__dirname,'scientific-regression.test.js'),'utf8');
 const foundations=fs.readFileSync(path.join(__dirname,'foundations.test.js'),'utf8');
 const docs=new Map([matrix.draftManuscript,matrix.educationalManuscript].map(p=>[p,fs.readFileSync(path.join(root,p),'utf8')]));
 const equationsByDoc=new Map([...docs].map(([p,doc])=>[p,new Map([...doc.matchAll(/<!-- @eq ([\w-]+) -->\s*(?:\$\$|```math)\s*([\s\S]*?)\\tag\{(E?\d+)\}\s*(?:\$\$|```)/g)].map(m=>[m[1],m[3]]))]));
 const equations=new Map([...equationsByDoc.values()].flatMap(m=>[...m]));
 assert.equal(equationsByDoc.get(matrix.draftManuscript).size,matrix.draftEquationCount);
 assert.equal(equationsByDoc.get(matrix.educationalManuscript).size,matrix.educationalEquationCount);
 for(const row of matrix.records){const doc=docs.get(row.manuscript);assert.ok(doc,row.id);assert.ok(!ids.has(row.id),row.id);ids.add(row.id);
  const display=row.equationNumber===null?null:(row.manuscript===matrix.educationalManuscript?'E':'')+row.equationNumber;
  if(display!==null){const key=row.manuscript+':'+display;assert.ok(!numbers.has(key),row.id);numbers.add(key);assert.equal(equationsByDoc.get(row.manuscript).get(row.id),display);assert.ok(doc.includes(`Implementation Reference — ${row.id}, Equation (${display})`));}
  // Hash the committed LF text, so CRLF checkouts on Windows match.
  let commented=false;
  for(const loc of [...row.implementation,...(row.legacyImplementation||[])]){
   const b=Buffer.from(fs.readFileSync(path.join(root,loc.path),'utf8').replace(/\r\n/g,'\n'));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),loc.sha256,loc.path);const lines=b.toString().split('\n');
   assert.ok(loc.lines[0]>0&&loc.lines[1]<=lines.length&&loc.lines[0]<=loc.lines[1],`${row.id} ${loc.path}`);
   const excerpt=lines.slice(loc.lines[0]-1,loc.lines[1]).join('\n')+(loc.declarationLine?'\n'+lines[loc.declarationLine-1]:'');
   for(const name of loc.function.split(' / '))assert.ok(excerpt.includes(name.replace(' tableau (constant)','')),`${row.id} ${loc.path}: ${name}`);
   if(row.equationNumber!==null&&excerpt.includes(`@eq ${row.id} — Equation (${display})`))commented=true;
   if(row.equationNumber!==null&&row.implementation.includes(loc))assert.ok(doc.includes(`\`${loc.path}::${loc.function}\` (lines ${loc.lines[0]}–${loc.lines[1]})`),`${row.id} markdown exact range`);
  }
  if(row.equationNumber!==null){if(row.commentStatus.startsWith('Draft'))assert.ok(commented,row.id);else assert.match(row.commentStatus,/Deferred/);}
  if(row.verification.testSelector)assert.ok(foundations.includes(row.verification.testSelector),row.id);
  for(const id of row.verification.tests){if(id.startsWith('tests/'))assert.ok(fs.existsSync(path.join(root,id)),id);else assert.ok(science.includes(id),id);}
 }
 assert.equal(numbers.size,matrix.draftEquationCount+matrix.educationalEquationCount);assert.equal(equations.size,numbers.size);for(const [p,eqs] of equationsByDoc){const prefix=p===matrix.educationalManuscript?'E':'';assert.deepEqual([...eqs.values()],Array.from({length:eqs.size},(_,i)=>prefix+(i+1)),`Continuous numbering in ${p}`);}
 // Every comment in the new formula modules must have a matching registered ID and number.
 for(const file of require('../docs/module-registry.json').modules.map(m=>m.path))for(const m of fs.readFileSync(path.join(root,file),'utf8').matchAll(/@eq ([\w-]+) — Equation \((E?\d+)\)/g))assert.equal(equations.get(m[1]),m[2],file);
 console.log(`${ids.size} requirement records and ${numbers.size} equations checked across engineering and educational references; final release validation remains open.`);
});
