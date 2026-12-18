// Read-only consistency checks for archived scores. Run after all three batches.
const assert=require('node:assert/strict');
const {summary}=require('./compare.cjs');
const previous=require('./batch-v3.json');
const comparison=require('./comparison-v4.json');
assert.deepEqual(summary(comparison.rows),comparison.summary);
const scores=require('./agent-v4-scores.json');
const prior=require('./agent-v3-questions.json');
const current=require('./agent-v4-questions.json');
assert.deepEqual(current.map(({seed,...item})=>item),prior);
assert.equal(scores.rows.length,24);
for(const row of scores.rows){
  const i=Number(row.id)-1;
  for(const m of ['classic','v4']){
    assert.equal(row.correct,current[i].correct);
    assert(row[m].matches.includes(row.correct));
    assert.equal(row[m].hit,row[m].pick===row.correct);
  }
}
for(const group of scores.totals){
  const rows=scores.rows.filter(r=>r.jpeg===group.jpeg);
  assert.equal(group.hits,rows.filter(r=>r[group.mode].hit).length);
  assert.equal(group.unique,rows.filter(r=>r[group.mode].matches.length===1).length);
  if(group.mode==='v4')assert(rows.every(r=>r.v4.matches.length===16));
}
const data=require('./v4-dependence.json');
for(const r of data.rows){
  assert.equal(r.n,r.identical);
  assert.equal(r.n,r.shuffled);
  assert(r.fixed.distinct<=r.palette.distinct);
}
const runs=['','-2','-3'].map(suffix=>{
  const rows=require('./batch-v4'+suffix+'.json').rows;
  assert.equal(rows.length,37);
  rows.forEach((r,i)=>{
    const old=previous.rows[i];
    assert.deepEqual(r.classic,old.classic);
    if(i<36)for(const field of ['size','kind','block','n'])assert.equal(r[field],comparison.rows[i][field]);
  });
  return rows.slice(0,36).reduce((s,r)=>{
    s.n+=r.n;s.count+=r.n*r.length;
    s.whole+=r.synthetic.whole;s.chars+=r.synthetic.chars;
    s.shift+=r.synthetic.shift.whole;
    return s;
  },{n:0,count:0,whole:0,chars:0,shift:0});
});
console.table(runs);
const total=key=>runs.reduce((s,r)=>s+r[key],0);
console.log({whole:total('whole'),wholeRate:100*total('whole')/total('n'),chars:total('chars'),charRate:100*total('chars')/total('count')});
