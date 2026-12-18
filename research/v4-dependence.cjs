// Same samples as v3. Reuse a controlled seed across candidates for a stronger
// test, then run fresh random draws separately to measure visual diversity.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {withBrowser}=require('./fixtures.cjs');
const {cases,seed}=require('./dependence-cases.cjs');

const latest=process.argv[2]==='v5';
async function run({cfg,jpeg}){
  const f=fixture(cfg);
  const key=img=>btoa(String.fromCharCode(...f.tiles(img)));
  const fresh=new Set(),fixed=new Map(),palettes=new Map(),sameText=new Set();
  let identical=0,shuffled=0;
  const record=(m,k)=>m.set(k,(m.get(k)||0)+1);
  let state=5119;
  for(const label of cfg.strings){
    delete cfg.seed;
    const out=jpeg?await f.paintJPEG(label):f.paint(label);
    fresh.add(key(out[1]));
    record(palettes,f.palette().join(','));
    const src=f.original();
    if(label===cfg.strings[0])for(let i=0;i<256;i++)sameText.add(key(f.paintPixels(src)[1]));
    cfg.seed=[763973,2308311];
    const a=f.paintPixels(src)[1];
    const equal=img=>img.data.every((v,i)=>a.data[i]===v);
    record(fixed,key(a));
    if(equal(f.paintPixels(src)[1]))identical++;
    const values=new Uint32Array(src.data.buffer);
    for(let i=values.length-1;i>0;i--){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const j=Math.floor((state/4294967296)*(i+1));
      const tmp=values[i];values[i]=values[j];values[j]=tmp;
    }
    if(equal(f.paintPixels(src)[1]))shuffled++;
  }
  const stats=map=>({distinct:map.size,unique:[...map.values()].filter(n=>n===1).length,
    largest:Math.max(...map.values())});
  return {kind:cfg.kind,jpeg,n:cfg.strings.length,fresh:fresh.size,sameText:sameText.size,
    fixed:stats(fixed),palette:stats(palettes),identical,shuffled};
}
withBrowser(async (page,chrome)=>{
  const rows=[];
  for(const jpeg of [false,true])for(const cfg of cases){
    const r=await page.evaluate(run,{cfg,jpeg});
    assert.equal(r.identical,r.n);assert.equal(r.shuffled,r.n);
    rows.push(r);
    console.log(JSON.stringify(r));
  }
  fs.writeFileSync(path.join(__dirname,latest?'v5-dependence.json':'v4-dependence.json'),JSON.stringify({seed,chrome,size:40,block:16,jpegQuality:.85,rows},null,2)+'\n');
},latest?'current':'v4').catch(e=>{console.error(e);process.exitCode=1;});
