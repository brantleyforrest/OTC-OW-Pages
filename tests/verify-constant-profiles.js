const assert=require('node:assert/strict');
const {constants}=require('../math/index.mjs');
const expected=require('./constant-reference.json');
for(const [id,p] of Object.entries(expected.SETS)) assert.deepEqual(constants.SETS[id],p);
for(const [k,v] of Object.entries(expected)) if(k!=='SETS')assert.deepEqual(constants[k],v);
console.log('Canonical catalog preserves every prior constant; independent profile additions permitted.');
