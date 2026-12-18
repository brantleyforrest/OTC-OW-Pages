const {test}=require('node:test');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).split('\n').filter(Boolean);
// .gitignore ignores every .md file and then names the public ones. A tracked file that it ignores
// was added by force; only documentation belongs in the repository.
test('Only public documentation is tracked among the markdown files',t=>{
 try{git('rev-parse','--git-dir');}catch{t.skip('not a git checkout');return;}
 assert.deepEqual(git('ls-files','-ci','--exclude-per-directory=.gitignore','--','*.md'),[]);
 for(const p of ['NOTES.md','docs/PLAN.md','tools/inertial-frame/new-tool/PLAN.md','study/NOTES.md'])
  assert.deepEqual(git('check-ignore','--no-index',p),[p],p+' would be committed');
});
