// Re-score archived choices. Optionally validate a fresh render against all 400 PNGs.
const fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto'),assert=require('node:assert/strict');
const key=require('./text-questions.json');
const {stats}=require('./text-observations.json');
const answers=['auto','split'].map(name=>require('./text-'+name+'-answers.json'));
const dir=process.argv[2];
assert.equal(key.length,200);
assert.equal(stats.length,key.length);
for(const [j,sub] of ['A','B'].entries()){
  assert.equal(answers[j].length,key.length);
  if(!dir)continue;
  const pub=JSON.parse(fs.readFileSync(path.join(dir,sub,'questions.json')));
  assert.deepEqual(pub,key.map(({seed,correct,...rest})=>rest));
  for(const [i,q] of key.entries()){
    const png=fs.readFileSync(path.join(dir,sub,q.id+'.png'));
    assert.equal(crypto.createHash('sha256').update(png).digest('hex'),stats[i].hash[j]);
  }
}
const rows=key.map((q,i)=>{
  const {id,layout,jpegQuality,correct,options}=q;
  const {variants,active,hash}=stats[i];
  assert.equal(new Set(options).size,16);
  assert.equal(stats[i].id,id);
  assert(correct>=1&&correct<=16);
  const modes=answers.map((a,j)=>{
    const choice=a[i];
    assert.equal(choice.id,id);
    assert(Number.isInteger(choice.pick)&&choice.pick>=1&&choice.pick<=16);
    assert.equal(typeof choice.guess,'boolean');
    const v=variants[j];
    assert.equal(v.length,16);
    const matches=v.filter(x=>x===v[correct-1]).length;
    return {hit:choice.pick===correct,guess:choice.guess,matches,classes:new Set(v).size};
  });
  return {id,layout,jpegQuality,modes,split:active[correct-1],different:hash[0]!==hash[1]};
});
const cross=rows.filter(r=>r.layout!=='original');
const fixed=cross.filter(r=>r.layout!=='variable');
const summary={};
function add(group,subset){
  const count=fn=>subset.filter(fn).length;
  const out={n:subset.length,split:count(r=>r.split),different:count(r=>r.different)};
  for(const [i,k] of ['auto','text'].entries()){
    const items=subset.map(r=>r.modes[i]);
    const n=fn=>items.filter(fn).length;
    out[k]={hits:n(a=>a.hit),guesses:n(a=>a.guess),guessedHits:n(a=>a.hit&&a.guess),
      narrowed:n(a=>a.matches<16),unique:n(a=>a.matches===1),classes:items.reduce((s,a)=>s+a.classes,0)};
  }
  const x=count(r=>r.modes[0].hit&&!r.modes[1].hit);
  const y=count(r=>!r.modes[0].hit&&r.modes[1].hit);
  let term=2**(-x-y),tail=term;
  for(let i=1;i<=Math.min(x,y);i++)tail+=term*=((x+y-i+1)/i);
  out.onlyAuto=x;out.onlyText=y;out.pairedExactP=Math.min(1,2*tail);
  summary[group]=out;
  console.log(group,out.n,out.split,...[out.auto,out.text].map(m=>[m.hits,m.guesses,m.guessedHits,m.narrowed,m.unique,m.classes].join('/')),x,y,out.pairedExactP.toFixed(4));
}
for(const layout of new Set(rows.map(r=>r.layout)))add(layout,rows.filter(r=>r.layout===layout));
add('fixed',fixed);
add('cross',cross);
add('activated',cross.filter(r=>r.split));
add('unchanged',cross.filter(r=>!r.split));
add('all',rows);
for(const q of [null,.85,.55,.35])add(q?'jpeg'+q:'lossless',cross.filter(r=>r.jpegQuality===q));
add('variableLossless',cross.filter(r=>r.layout==='variable'&&!r.jpegQuality));
fs.writeFileSync(path.join(__dirname,'text-scores.json'),JSON.stringify(summary,null,2)+'\n');
