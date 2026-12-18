// Score fixed first choices and compare every candidate against the received image.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {withBrowser}=require('./fixtures.cjs');
const model=['v4','v5'].includes(process.argv[2])?process.argv[2]:'v3';
const questions=require('./agent-'+model+'-questions.json');
const choices=require('./agent-'+model+'-choices.json');
const dirs=process.argv.slice(model==='v3'?2:3);
assert(dirs.length===0||dirs.length===2);
assert.equal(questions.length,model==='v5'?40:24);
withBrowser(async(page,chrome)=>{
  const rows=[];
  for(const [i,q] of questions.entries()){
    assert.equal(new Set(q.options).size,16);
    const {outputs,elapsed}=await page.evaluate(async ({q,compare})=>{
      const f=fixture(q);
      const images=[];
      const start=performance.now();
      for(const label of q.options){
        const pair=q.jpegQuality?await f.paintJPEG(label):f.paint(label);
        if(compare)pair.push(f.previous()[1]);
        images.push(pair.map(img=>{
          const canvas=document.createElement('canvas');
          canvas.width=img.width;canvas.height=img.height;
          canvas.getContext('2d').putImageData(img,0,0);
          return canvas.toDataURL().split(',')[1];
        }));
      }
      return {outputs:images,elapsed:performance.now()-start};
    },{q,compare:model==='v5'});
    const row={id:q.id,kind:q.kind,jpeg:!!q.jpegQuality,correct:q.correct,...(model==='v5'?{}:{renderBothMs:elapsed})};
    for(const [j,mode] of ['classic',model].entries()){
      const actual=outputs[q.correct-1][j],pick=choices[mode][i];
      if(dirs.length){
        const original=fs.readFileSync(path.join(dirs[j],q.id+'.png'));
        assert(original.equals(Buffer.from(actual,'base64')));
        const prompts=JSON.parse(fs.readFileSync(path.join(dirs[j],'questions.json')));
        const {correct,seed,...publicFields}=q;
        assert.deepEqual(prompts[i],publicFields);
      }
      const matches=outputs.flatMap((p,k)=>p[j]===actual?[k+1]:[]);
      assert(pick>=1&&pick<=16);
      row[mode]={pick,matches,hit:pick===q.correct};
    }
    if(model==='v5'){
      const reference=outputs[q.correct-1][2];
      row.v4Matches=outputs.flatMap((p,k)=>p[2]===reference?[k+1]:[]);
      row.quality=q.jpegQuality;
    }
    rows.push(row);
  }
  const totals=[];
  for(const jpeg of [false,true])for(const mode of ['classic',model]){
    const samples=rows.filter(r=>r.jpeg===jpeg).map(r=>r[mode]);
    totals.push({jpeg,mode,n:samples.length,hits:samples.filter(r=>r.hit).length,
      unique:samples.filter(r=>r.matches.length===1).length,
      hitsAmongUnique:samples.filter(r=>r.hit&&r.matches.length===1).length,
      expectedIfKnown:samples.reduce((s,r)=>s+1/r.matches.length,0)});
  }
  console.table(totals);
  if(model==='v5'){
    for(const quality of [null,.85,.55,.35]){
      const subset=rows.filter(r=>r.quality===quality);
      console.log(quality,subset.length,subset.filter(r=>r.v5.hit).length,
        subset.filter(r=>r.v4Matches.length<16).length,subset.filter(r=>r.v5.matches.length<16).length);
    }
  }
  for(const jpeg of [false,true]){
    const times=rows.filter(r=>r.jpeg===jpeg).map(r=>r.renderBothMs).sort((a,b)=>a-b);
    if(model!=='v5')console.log({jpeg,medianRenderBothMs:(times[5]+times[6])/2});
  }
  fs.writeFileSync(path.join(__dirname,'agent-'+model+'-scores.json'),JSON.stringify({chrome,totals,rows},null,2)+'\n');
},model==='v5'?'compare-v4':model).catch(e=>{console.error(e);process.exitCode=1;});
