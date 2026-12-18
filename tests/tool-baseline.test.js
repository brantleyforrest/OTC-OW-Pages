const {test}=require('node:test');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
test('Preserve reviewed page numerical baselines through native imports',()=>{
 console.log(execFileSync(process.execPath,[path.join(__dirname,'tool-baseline.js')],{encoding:'utf8'}).trim());
});
