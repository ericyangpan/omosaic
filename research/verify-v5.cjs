const assert=require('node:assert/strict');
const q=require('./agent-v5-questions.json');
const s=require('./agent-v5-scores.json');
const v4=require('./agent-v4-questions.json');
const strip=({seed,...rest})=>rest;
assert.deepEqual(q.slice(0,24).map(strip),v4.map(strip));
assert.equal(q.length,40);
assert.equal(s.rows.length,q.length);
for(const [i,r] of s.rows.entries()){
  assert.equal(q[i].correct,r.correct);
  assert.equal(r.v5.matches.length,16);
  assert.deepEqual(r.classic.matches,[r.correct]);
  for(const k of ['classic','v5'])assert.equal(r[k].hit,r[k].pick===r.correct);
}
for(const quality of [null,.85,.55,.35]){
  const rows=s.rows.filter(r=>r.quality===quality);
  console.log('agent',quality,rows.length,rows.filter(r=>r.classic.hit).length,rows.filter(r=>r.v5.hit).length,rows.filter(r=>r.v4Matches.length<16).length);
}
for(const file of ['stress','diagnostic','holdout']){
  let rows=require('./v5-'+file+'.json').rows;
  if(file==='stress'){
    assert(rows.filter(r=>!r.jpegQuality).every(r=>r.same===r.n));
    rows=rows.filter(r=>r.jpegQuality);
    assert.equal(rows.length,32);
    assert(rows.every(r=>r.v5.distinct===1&&r.layouts===r.n));
  }else assert.equal(rows.length,24);
  const n=rows.reduce((a,r)=>a+r.n,0);
  console.log(file,n,'mean',rows.reduce((a,r)=>a+r.meanRGB*r.n,0)/n,'layout',rows.reduce((a,r)=>a+r.layouts,0));
  for(const k of ['v4','v5']){
    console.log(k,'variable groups',rows.filter(r=>r[k].distinct>1).length,
      'distinct',rows.reduce((a,r)=>a+r[k].distinct,0),'unique',rows.reduce((a,r)=>a+r[k].unique,0));
  }
}
for(const r of require('./v5-dependence.json').rows){
  assert.equal(r.shuffled,r.n);assert.equal(r.identical,r.n);
  assert.equal(r.fixed.distinct,1);assert.equal(r.palette.distinct,1);
  assert.equal(r.fresh,r.n);assert.equal(r.sameText,r.n);
}
const comparison=require('./comparison-v5.json');
assert.deepEqual(comparison.summary,require('./comparison-v4.json').summary);
const v4rows=require('./batch-v4.json').rows;
let all=0,chars=0;
for(const suffix of ['','-2','-3']){
  const rows=require('./batch-v5'+suffix+'.json').rows.slice(0,36);
  assert.equal(rows.length,36);
  rows.forEach((r,i)=>assert.deepEqual(r.classic,v4rows[i].classic));
  const whole=rows.reduce((s,r)=>s+r.synthetic.whole,0);
  all+=whole;
  chars+=rows.reduce((s,r)=>s+r.synthetic.chars,0);
  console.log('run',suffix||'-1','whole',whole);
}
console.log('total',all,'whole%',all/276.48,'char%',chars/1382.4);
