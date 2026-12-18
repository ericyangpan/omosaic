// Independent holdout. Decode only the masked raster and the public candidate list.
// Keep target glyphs at identical coordinates when toggling the panel width.
const {withBrowser,random}=require('./fixtures.cjs');
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const rng=random(18519764),answers=random(897411);
const letters='ABCDEFGHJKLMNPQRSTUVWXYZ';
const samples=[];
const used=new Set(require('./text-questions.json').flatMap(q=>q.options));
for(let i=0;i<256;i++){
  const options=[];
  while(options.length<16){
    const s=Array.from({length:6},()=>letters[rng(letters.length)]).join('');
    if(!used.has(s)){options.push(s);used.add(s);}
  }
  const uint32=()=>rng(2**32);
  samples.push({options,size:[28,32,36][i%3],block:[8,12,16,20][i%4],seed:[uint32(),uint32()]});
}
async function evaluate(samples){
  const canvas=document.createElement('canvas');
  const w=canvas.width=352,h=canvas.height=160;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  // No seed, clear text or layout flag enters the decoder. Ties go to the first candidate.
  function predict(img,options,font){
    const y=img.height-1;
    let edge=img.width;
    for(let x=img.width-1;x>=0;x--){
      const p=4*(y*img.width+x);
      const [r,g,b]=img.data.subarray(p,p+3);
      if(g-r<20||g-b<20)break;
      edge=x;
    }
    const width=img.width-edge;
    c.font=font;
    const widths=options.map(s=>Math.ceil(c.measureText(s).width)+48);
    const matches=widths.flatMap((v,k)=>v===width?[k+1]:[]);
    // Also give the evaluator knowledge of the public snapping rule.
    const coarse=widths.flatMap((v,k)=>Math.round((img.width-v)/32)===Math.round(edge/32)?[k+1]:[]);
    return {width,n:matches.length,pick:matches[0]??1,coarse};
  }
  return samples.map(({options,size,block,seed,label})=>{
    const font='500 '+size+'px Arial, sans-serif';
    c.font=font;
    const width=Math.ceil(c.measureText(label).width)+48;
    if(width>256)throw Error('Text exceeds panel');
    const result={};
    for(const variable of [false,true]){
      c.fillStyle='#eeeff2';c.fillRect(0,0,w,h);
      c.fillStyle='#ffffff';c.fillRect(0,0,224,64);
      c.fillStyle='#161a22';c.fillText('确认信息',24,44);
      c.fillStyle='#a4ec77';c.fillRect(w-(variable?width:256),96,256,64);
      c.fillStyle='#161a22';c.fillText(label,w-width+24,140);
      const image=c.getImageData(0,0,w,h);
      const modes={};
      for(const palette of ['auto','text']){
        const masked=OMosaic.mosaic(image,{regions:[{x:0,y:0,width:w,height:h,seed}],blockSize:block,palette});
        modes[palette]=predict(masked,options,font);
      }
      result[variable?'variable':'fixed']=modes;
    }
    return {width,...result};
  });
}
withBrowser(async(page,chrome)=>{
  const correct=samples.map(()=>answers(16)+1);
  const rows=await page.evaluate(evaluate,samples.map((q,i)=>({...q,label:q.options[correct[i]-1]})));
  const summary=[];
  for(const layout of ['fixed','variable'])for(const palette of ['auto','text']){
    const outputs=rows.map(r=>r[layout][palette]);
    const hits=outputs.filter((p,i)=>p.pick===correct[i]).length;
    const widthMatches=outputs.filter((p,i)=>p.width===rows[i].width).length;
    const unique=outputs.filter((p,i)=>p.n===1&&p.width===rows[i].width).length;
    const noMatch=outputs.filter(p=>p.n===0).length;
    const coarseHits=outputs.filter((p,i)=>(p.coarse[0]??1)===correct[i]).length;
    const coarseUnique=outputs.filter((p,i)=>p.coarse.length===1&&p.coarse[0]===correct[i]).length;
    summary.push({layout,palette,n:rows.length,hits,widthMatches,unique,noMatch,coarseHits,coarseUnique});
  }
  const archived=require('./text-width.json').cases;
  assert(rows.every((r,i)=>correct[i]===archived[i].correct&&r.width===archived[i].width));
  console.table(summary);
  const cases=rows.map((r,i)=>({id:i+1,correct:correct[i],...r}));
  fs.writeFileSync(path.join(__dirname,'text-width-04.json'),JSON.stringify({chrome,summary,cases})+'\n');
}).catch(e=>{console.error(e);process.exitCode=1});
