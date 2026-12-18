// Controlled, synthetic crops. Keep geometry constant within every group.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {withBrowser}=require('./fixtures.cjs');
const {cases,seed}=require('./dependence-cases.cjs');
async function test({cfg,jpeg}){
  const f=fixture(cfg);
  let seed=5119;
  function shuffle(img){
    const values=new Uint32Array(img.data.buffer);
    for(let i=values.length-1;i>0;i--){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=Math.floor((seed/4294967296)*(i+1));
      const tmp=values[i];values[i]=values[j];values[j]=tmp;
    }
  }
  function key(rgb){return btoa(String.fromCharCode(...rgb));}
  function pattern(rgb){
    // Replace each new color by its order of first appearance, ignoring RGB.
    const codes=new Map(), seq=[];
    for(let j=0;j<rgb.length;j+=3){
      const p=(rgb[j]<<16)|(rgb[j+1]<<8)|rgb[j+2];
      if(!codes.has(p))codes.set(p,codes.size);
      seq.push(codes.get(p));
    }
    return key(seq);
  }
  const controls=[[],[]];
  for(const label of cfg.strings){
    const obs=jpeg?await f.paintJPEG(label):f.paint(label);
    const src=f.original();
    const repeat=f.paintPixels(src);
    shuffle(src);
    const shuffled=f.paintPixels(src);
    for(const j of [0,1]){
      const rgb=f.tiles(obs[j]);
      const same=other=>other.data.every((v,i)=>obs[j].data[i]===v);
      controls[j].push({label,rgb:key(rgb),pattern:pattern(rgb),
        repeat:same(repeat[j]),shuffled:same(shuffled[j])});
    }
  }
  function stats(rows){
    const groups=new Map();
    for(const row of rows){
      if(!groups.has(row.rgb))groups.set(row.rgb,[]);
      groups.get(row.rgb).push(row.label);
    }
    const lists=[...groups.values()].sort((a,b)=>b.length-a.length);
    const n=rows.length;
    return {n,repeat:rows.filter(r=>r.repeat).length,shuffled:rows.filter(r=>r.shuffled).length,
      patterns:new Set(rows.map(r=>r.pattern)).size,distinct:lists.length,
      unique:lists.filter(g=>g.length===1).length,largest:lists[0].length,
      samePairs:lists.reduce((sum,g)=>sum+g.length*(g.length-1)/2,0),pairs:n*(n-1)/2,
      sameExamples:lists[0].slice(0,3),differentExample:lists[1]?.[0]||null};
  }
  return {kind:cfg.kind,jpeg,classic:stats(controls[0]),v3:stats(controls[1])};
}
withBrowser(async (page,chrome)=>{
  const rows=[];
  for(const jpeg of [false,true])for(const cfg of cases){
    const row=await page.evaluate(test,{cfg,jpeg});
    assert.equal(row.v3.shuffled,256);
    assert.equal(row.v3.repeat,256);
    rows.push(row);
    console.log(row.kind,jpeg,row.v3.patterns,row.v3.distinct,row.v3.unique,row.v3.largest);
  }
  const totals=[];
  for(const jpeg of [false,true])for(const mode of ['classic','v3']){
    const sums={jpeg,mode};
    for(const field of ['n','repeat','shuffled','patterns','distinct','unique','samePairs','pairs']){
      sums[field]=rows.filter(r=>r.jpeg===jpeg).reduce((s,r)=>s+r[mode][field],0);
    }
    totals.push(sums);
  }
  console.table(totals);
  fs.writeFileSync(path.join(__dirname,'v3-dependence.json'),JSON.stringify({seed,chrome,size:40,block:16,jpegQuality:.85,totals,rows},null,2)+'\n');
},'v3').catch(e=>{console.error(e);process.exitCode=1;});
