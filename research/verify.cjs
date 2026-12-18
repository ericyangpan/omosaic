// Validate recorded synthetic benchmark results on the same Chrome + fonts.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {withBrowser}=require('./fixtures.cjs');
const cases=require('./agent-questions.json');
const classic=[7,14,6,8,1,12,16,15,7,7,3,16];
const synthetic=[10,9,3,11,3,8,2,7,16,5,2,1];
const reports=require('./batch-results.json');
const v2=require('./batch-current.json');
const current=require('./batch-v3.json');
const latest=require('./comparison-v3.json');
const comparison=require('./comparison.json');
const {summary}=require('./compare.cjs');
const dirs=process.argv.slice(2);
assert.equal(reports.rows.length,37);
for(const [version,report,results] of [['v1',reports,comparison],['current',v2,comparison],['current',current,latest]]){
  assert.equal(report.rows.length,37);
  for(const [i,row] of report.rows.entries()){
    assert.deepEqual(row.classic,reports.rows[i].classic);
    if(report!==reports)assert.equal(row.synthetic.hits?.length||0,row.synthetic.whole);
  }
  for(const split of ['paired','unseen','jpeg','jpegHoldout']){
    const result=results[split][version];
    assert.equal(result.rows.length,split.startsWith('jpeg')?3:36);
    assert.deepEqual(result.summary,summary(result.rows));
    if(split==='paired')result.rows.forEach((row,i)=>{
      const reference=report.rows[i];
      for(const key of ['kind','size','block','n'])assert.equal(row[key],reference[key]);
      for(const key of ['distinct','unique'])assert.equal(row[key],reference.synthetic[key]);
    });
  }
}
assert.equal(cases.length,12);
assert.equal(dirs.length===0||dirs.length===2,true);

withBrowser(async(page,version)=>{
  const results=[];
  for(const q of cases) {
    assert.equal(new Set(q.options).size,16);
    const blobs=await page.evaluate(q=>{
      const f=fixture(q);
      return q.options.map(label=>f.paint(label).map(img=>{
        const canvas=document.createElement('canvas');
        canvas.width=img.width;canvas.height=img.height;
        canvas.getContext('2d').putImageData(img,0,0);
        return canvas.toDataURL().split(',')[1];
      }));
    },q);
    const i=Number(q.id)-1;
    const answer=q.options[q.correct-1];
    const record={id:q.id,kind:q.kind,size:q.size,block:q.block,correct:q.correct,answer};
    ['classic','synthetic'].forEach((mode,j)=>{
      const selected=[classic,synthetic][j][i];
      const guess=q.options[selected-1];
      const exported=blobs[q.correct-1][j];
      if(dirs.length)assert(fs.readFileSync(path.join(dirs[j],q.id+'.png')).equals(Buffer.from(exported,'base64')));
      const matches=blobs.flatMap((pair,k)=>pair[j]===exported?[k+1]:[]);
      record[mode]={selected,guess,confidence:j?'低':'高',chars:[...answer].filter((c,k)=>c===guess[k]).length,matches};
    });
    results.push(record);
    console.log(record.id,answer,record.classic.guess,record.synthetic.guess,record.classic.matches.length,record.synthetic.matches.length);
  }
  for(const mode of ['classic','synthetic']){
    console.log(mode,'correct',results.filter(q=>q.answer===q[mode].guess).length,
      'characters',results.reduce((n,q)=>n+q[mode].chars,0),
      'expected with exact matching',results.reduce((n,q)=>n+1/q[mode].matches.length,0));
  }
  const filename=path.join(__dirname,'agent-scores.json');
  if(dirs.length)fs.writeFileSync(filename,JSON.stringify({chrome:version,results},null,2)+'\n');
  else{
    const archived=JSON.parse(fs.readFileSync(filename,'utf8'));
    assert(archived.chrome);
    if(version!==archived.chrome)console.warn('Chrome version: archive %s, local %s',archived.chrome,version);
    assert.deepEqual(results,archived.results);
  }
  for(const r of reports.rows)for(const mode of ['classic','synthetic']){
    const m=r[mode];
    assert(m.whole<=m.distinct && m.unique<=m.distinct && m.distinct<=r.n);
    assert(m.chars<=r.n*r.length && m.chars>=m.whole*r.length);
    assert(m.shift.chars<=r.n*r.length && m.shift.chars>=m.shift.whole*r.length);
  }
},'v1').then(()=>withBrowser(async page=>{
  // Cross-check the test harness against the unmodified demo's public download
  // canvas for one fixed, fictional six-digit value at the original scale.
  const ref=await page.evaluate(()=>fixture({kind:'digits',size:88,block:30,seed:[23,71]})
    .paint('803164').map(img=>img.data.join(',')));
  const demo=await page.context().browser().newPage();
  await demo.goto(require('node:url').pathToFileURL(path.join(__dirname,'..','index.html')).href);
  await demo.evaluate(()=>{
    const random=crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues=a=>a.length===6?new Uint32Array([8,0,3,1,6,4]):a.length===2?new Uint32Array([23,71]):random(a);
  });
  await demo.click('[data-sample=digits]');
  await demo.locator('#block').press('Home');
  for(let k=2;k<30;k++)await demo.locator('#block').press('ArrowRight');
  const rendered=await demo.evaluate(async()=>{
    await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
    return Array.from(document.querySelectorAll('.paper canvas'),v=>v.getContext('2d').getImageData(230,320,640,116).data.join(','));
  });
  for(const j of [0,1])assert(ref[j]===rendered[j],'Demo diverges from fixture '+j);
  console.log('Demo pixel parity OK');
})).catch(e=>{console.error(e);process.exitCode=1;});
