// Fixed geometry and one common seed per condition. Labels are fictional.
const fs=require('node:fs');
const path=require('node:path');
const {withBrowser,labels,random}=require('./fixtures.cjs');
const strings=labels('name',128,random(337921));
const cases=[
  {bg:'#1d2430',ink:'#eff2f7'},
  {bg:'#fff',ink:'#df354d'},
  {bg:'#a4ec77',ink:'#161a22'},
  {bg:'#ffffff',ink:'#858585'}
];
withBrowser(async(page,chrome)=>{
  const rows=[];
  for(const colors of cases)for(const jpegQuality of [null,.55]){
    const cfg={...colors,jpegQuality,kind:'name',size:32,block:12,seed:[31415,92653]};
    const result=await page.evaluate(async({cfg,strings})=>{
      const f=fixture(cfg),groups=new Map();
      for(const s of strings){
        const images=cfg.jpegQuality?await f.paintJPEG(s):f.paint(s);
        const key=btoa(String.fromCharCode(...f.tiles(images[1])));
        groups.set(key,(groups.get(key)||0)+1);
      }
      return {n:strings.length,distinct:groups.size,unique:[...groups.values()].filter(n=>n===1).length,largest:Math.max(...groups.values())};
    },{cfg,strings});
    rows.push({...colors,jpegQuality,...result});
  }
  console.table(rows);
  fs.writeFileSync(path.join(__dirname,'v4-stress.json'),JSON.stringify({chrome,rows},null,2)+'\n');
},'v4').catch(e=>{console.error(e);process.exitCode=1});
