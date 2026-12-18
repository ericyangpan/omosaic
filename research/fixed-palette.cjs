// Use known scene colors, chosen before rendering any candidate.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {withBrowser}=require('./fixtures.cjs');
const {finalNames}=require('./v5-labels.cjs');
const cases=require('./v5-holdout.json').rows;
withBrowser(async(page,chrome)=>{
  const rows=[];
  for(const {kind,bg,ink,size,block,jpegQuality,seed,v5} of cases){
    const cfg={kind,bg,ink,size,block,jpegQuality,seed};
    const row=await page.evaluate(async({cfg,strings})=>{
      const f=fixture({...cfg,palette:{base:cfg.bg,ink:cfg.ink}});
      const fixed=new Set(),control=new Set();
      const {w,h}=f.info;
      const reference=f.paintPixels(new ImageData(w,h))[1].data;
      const key=img=>btoa(String.fromCharCode(...f.tiles(img)));
      for(const text of strings){
        const pair=await f.paintJPEG(text);
        if(!pair[1].data.every((value,i)=>value===reference[i]))throw Error('Fixed colors changed with input');
        control.add(key(pair[0]));
        fixed.add(key(pair[1]));
      }
      return {n:strings.length,classic:control.size,fixed:fixed.size};
    },{cfg,strings:finalNames});
    assert.equal(row.fixed,1);
    assert(row.classic>1);
    rows.push({...cfg,...row,auto:v5.distinct});
  }
  console.log('Groups:',rows.length,'variable before:',rows.filter(r=>r.auto>1).length,'variable fixed:',rows.filter(r=>r.fixed>1).length);
  fs.writeFileSync(path.join(__dirname,'fixed-palette.json'),JSON.stringify({chrome,rows},null,2)+'\n');
}).catch(e=>{console.error(e);process.exitCode=1});
