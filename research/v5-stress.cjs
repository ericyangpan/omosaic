// Same decoded source and same seed on both versions. Measure color leakage
// separately from random texture variation and compare all pixels by area.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {withBrowser,random}=require('./fixtures.cjs');
const {old,held,newNames,finalNames}=require('./v5-labels.cjs');
const colors=[
  ['#1d2430','#eff2f7'],['#ffffff','#df354d'],['#a4ec77','#161a22'],['#ffffff','#858585']
];
const other=[
  ['#f6efdb','#26365a'],['#263341','#fdd464'],['#f0f5fe','#245edf'],
  ['#fefefe','#169679'],['#fafafa','#7637ac'],['#ffe3d5','#91350e']
];
const configs=[];
function add(split,swatches,quality,size=32){
  for(const [bg,ink] of swatches)configs.push({split,bg,ink,jpegQuality:quality,kind:'name',size,block:12,seed:[31415,92653]});
}
for(const q of [null,.55])add('original',colors,q);
for(const q of [.35,.55,.75,.85])add('fresh',colors,q);
add('other',other,.55,36);
add('other',other,.85,36);
const independent=process.argv.includes('--holdout');
const diagnostic=process.argv.includes('--diagnostic');
if(independent||diagnostic){
  configs.length=0;
  const rng=random(independent?289341:130027);
  const rgb=(start,width)=>'#'+[0,1,2].map(()=> (start+rng(width)).toString(16).padStart(2,'0')).join('');
  for(let i=0;i<24;i++){
    const light=i%2===0;
    const bg=light?rgb(210,46):rgb(10,56);
    const ink=light?rgb(12,143):rgb(126,130);
    add(independent?'holdout':'diagnostic',[[bg,ink]],i%4<2 ? .48 : .7,[28,32,40][i%3]);
  }
}

async function evaluate({cfg,strings}){
  const f=fixture(cfg);
  const groups=[new Map(),new Map()];
  let same=0,err=0,peak=0,layouts=0;
  const pattern=img=>{
    const rgb=f.tiles(img),map=new Map(),ranks=[];
    for(let i=0;i<rgb.length;i+=3){
      const k=(rgb[i]<<16)|(rgb[i+1]<<8)|rgb[i+2];
      if(!map.has(k))map.set(k,map.size);
      ranks.push(map.get(k));
    }
    return ranks.join(',');
  };
  for(const s of strings){
    const current=cfg.jpegQuality?await f.paintJPEG(s):f.paint(s);
    const prior=f.previous();
    const keys=[prior[1],current[1]].map((img,i)=>{
      const key=btoa(String.fromCharCode(...f.tiles(img)));
      groups[i].set(key,(groups[i].get(key)||0)+1);
      return key;
    });
    if(keys[0]===keys[1])same++;
    if(pattern(prior[1])===pattern(current[1]))layouts++;
    const a=prior[1].data,b=current[1].data;
    for(let k=0;k<a.length;k++){
      const diff=Math.abs(a[k]-b[k]);
      err+=diff;peak=Math.max(peak,diff);
    }
  }
  const [v4,v5]=groups.map(g=>({distinct:g.size,unique:[...g.values()].filter(n=>n===1).length,largest:Math.max(...g.values())}));
  return {...cfg,n:strings.length,v4,v5,same,layouts,meanRGB:+(err/(strings.length*f.info.w*f.info.h*3)).toFixed(3),peak};
}
withBrowser(async(page,chrome)=>{
  const rows=[];
  for(const cfg of configs){
    const strings=independent?finalNames:diagnostic?newNames:cfg.split==='original'?old:held;
    const r=await page.evaluate(evaluate,{cfg,strings});
    if(cfg.split==='original'){
      const ref=require('./v4-stress.json').rows.find(row=>row.ink===cfg.ink&&row.jpegQuality===cfg.jpegQuality);
      for(const k of ['unique','distinct','largest'])assert.equal(r.v4[k],ref[k]);
    }
    rows.push(r);
    console.log(cfg.split,cfg.bg,cfg.ink,cfg.jpegQuality,r.v4.distinct,r.v5.distinct,r.v5.unique,r.meanRGB,r.layouts);
  }
  fs.writeFileSync(path.join(__dirname,independent?'v5-holdout.json':diagnostic?'v5-diagnostic.json':'v5-stress.json'),JSON.stringify({chrome,rows},null,2)+'\n');
},'compare-v4').catch(e=>{console.error(e);process.exitCode=1});
