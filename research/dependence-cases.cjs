// Controlled, synthetic crops. Keep geometry constant within every group.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {labels,alphabets,random}=require('./fixtures.cjs');
const {corpus}=require('./compare.cjs');
const seed=356791;
const rng=random(seed), old=random(791993);
const prior=corpus('unseen'), reserve=corpus('jpegHoldout');
const cases=Object.keys(alphabets).map(kind=>{
  const used=new Set([...labels(kind,1280,old),...prior[kind],...reserve[kind]]);
  const strings=labels(kind,2048,rng).filter(s=>!used.has(s)).slice(0,256);
  assert.equal(strings.length,256);
  return {kind,strings,size:40,block:16};
});
module.exports={cases,seed};
