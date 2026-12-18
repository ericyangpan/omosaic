// Paired visual statistics and output collisions on generated images.
const fs=require('node:fs');
const path=require('node:path');
const {alphabets,labels,random,withBrowser}=require('./fixtures.cjs');

async function evaluate({cfg,strings,jpeg}){
  const f=fixture(cfg), {w,h}=f.info, step=cfg.block;
  const columns=Math.ceil(w/step);
  function visual(rgb){
    let r=0,g=0,b=0,mean=0,sq=0,delta=0,boundary=0;
    const levels=[];
    for(let y=0,k=0;y<h;y+=step)for(let x=0;x<w;x+=step,k+=3){
      const width=Math.min(step,w-x),height=Math.min(step,h-y),area=width*height;
      const L=.2126*rgb[k]+.7152*rgb[k+1]+.0722*rgb[k+2];
      if(x){delta+=height*Math.abs(L-levels[levels.length-1]);boundary+=height;}
      if(y){delta+=width*Math.abs(L-levels[levels.length-columns]);boundary+=width;}
      levels.push(L);
      mean+=area*L;sq+=area*L*L;
      r+=area*rgb[k];g+=area*rgb[k+1];b+=area*rgb[k+2];
    }
    const n=w*h;
    return [r/n,g/n,b/n,Math.sqrt(Math.max(0,sq/n-(mean/n)**2)),boundary?delta/boundary:0];
  }
  const counts=new Map();
  let color=0,contrast=0,texture=0,flat=0;
  for(const label of strings){
    const [classic,synth]=(jpeg?await f.paintJPEG(label):f.paint(label)).map(f.tiles);
    const key=btoa(String.fromCharCode(...synth));
    counts.set(key,(counts.get(key)||0)+1);
    const a=visual(classic),b=visual(synth);
    for(let i=0;i<3;i++)color+=Math.abs(a[i]-b[i])/3;
    contrast+=Math.abs(a[3]-b[3]);
    texture+=Math.abs(a[4]-b[4]);
    if(!b[4])flat++;
  }
  const n=strings.length;
  return {...cfg,n,color:color/n,contrast:contrast/n,texture:texture/n,flat,
    distinct:counts.size,unique:[...counts.values()].filter(n=>n===1).length};
}

function summary(rows){
  const values={};
  for(const key of ['color','contrast','texture','flat','distinct','unique']){
    const sum=rows.reduce((n,r)=>n+r[key],0);
    values[key]=['color','contrast','texture'].includes(key)?+(sum/rows.length).toFixed(3):sum;
  }
  return values;
}

async function compare(revision,cases,jpeg=false,seed){
  const rows=[];
  await withBrowser(async page=>{
    for(const [kind,strings] of Object.entries(cases)){
      for(const size of (jpeg?[40]:[24,40,64]))for(const block of (jpeg?[16]:[8,16,30,48])){
        rows.push(await page.evaluate(evaluate,{cfg:{kind,size,block,seed},strings,jpeg}));
      }
    }
  },revision);
  return {summary:summary(rows),rows};
}

function corpus(split){
  const rng=random(791993);
  const original=Object.fromEntries(Object.keys(alphabets).map(k=>[k,labels(k,1280,rng)]));
  const unseen=random(297014);
  const reserve=random(468911);
  return Object.fromEntries(Object.entries(original).map(([kind,all])=>{
    if(split==='pilot')return [kind,all.slice(0,96)];
    if(split==='paired')return [kind,all.slice(1024)];
    const excluded=new Set(all);
    const fresh=labels(kind,1280+256,unseen).filter(s=>!excluded.has(s)).slice(0,256);
    if(fresh.length!==256)throw Error('Missing samples');
    if(split!=='jpegHoldout')return [kind,fresh];
    for(const s of fresh)excluded.add(s);
    const holdout=labels(kind,1280+512,reserve).filter(s=>!excluded.has(s)).slice(0,256);
    if(holdout.length!==256)throw Error('Missing JPEG cases');
    return [kind,holdout];
  }));
}

module.exports={compare,summary,corpus};
if(require.main===module)(async()=>{
  if(['v4','v5'].includes(process.argv[2])){
    const version=process.argv[2];
    const result=await compare(version==='v4'?'v4':'current',corpus('paired'),false,[763973,2308311]);
    console.log(version,'shared seed',result.summary);
    fs.writeFileSync(path.join(__dirname,'comparison-'+version+'.json'),JSON.stringify(result,null,2)+'\n');
    return;
  }
  const historical=process.argv[2]==='v2';
  const results={};
  for(const split of ['paired','unseen','jpeg','jpegHoldout']){
    const cases=corpus(split);
    results[split]={};
    for(const version of (historical?['v1','current']:['current'])){
      const revision=version==='current'?(historical?'v2':'v3'):version;
      const result=await compare(revision,cases,split.startsWith('jpeg'));
      console.log(split,version,result.summary);
      results[split][version]=result;
    }
  }
  fs.writeFileSync(path.join(__dirname,historical?'comparison.json':'comparison-v3.json'),JSON.stringify(results,null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1;});
