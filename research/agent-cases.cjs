const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const {random,labels,withBrowser}=require('./fixtures.cjs');
const base=fs.mkdtempSync(path.join(os.tmpdir(),'om-case-'));
const dirs=['A','B'].map(()=>fs.mkdtempSync(path.join(os.tmpdir(),'om-set-')));
const paired=process.argv.includes('--paired');
const rng=random(crypto.randomInt(2**32));
const tasks=[];
const extra=process.argv.includes('--jpeg-test');
const replay=extra||process.argv.includes('--replay-v3');
const configs=paired?Array.from({length:8},(_,i)=>[40,16,i>=4]):[[24,8],[24,30],[40,16],[64,48]];
const seedPair=()=>[crypto.randomInt(2**32),crypto.randomInt(2**32)];
if(replay){
  for(const q of require('./agent-v3-questions.json')){
    tasks.push({...q,correct:q.correct-1,seed:seedPair()});
  }
  if(extra){
    for(const jpegQuality of [.55,.35]){
      for(const [bg,ink] of [
        ['#1d2430','#eff2f7'],['#ffffff','#df354d'],['#a4ec77','#161a22'],
        ['#ffffff','#858585'],['#1d2430','#eff2f7'],['#ffffff','#df354d'],
        ['#f0f5fe','#245edf'],['#263341','#fdd464']
      ]){
        tasks.push({kind:'name',size:32,block:12,bg,ink,jpegQuality,
          seed:seedPair(),options:labels('name',16,rng),correct:crypto.randomInt(16)});
      }
    }
  }
}else for(const [size,block,jpeg] of configs){
  for(const kind of ['digits','name','mixed']) {
    tasks.push({kind,size,block,seed:seedPair(),jpegQuality:jpeg?0.85:null,options:labels(kind,16,rng),correct:crypto.randomInt(16)});
  }
}
withBrowser(async(page,version)=>{
  const answer=[];
  for(const [j,task] of tasks.entries()){
    const {kind,size,block,options,correct}=task;
    const id=String(j+1).padStart(2,'0');
    const {info,images}=await page.evaluate(async cfg=>{
      const f=fixture(cfg);
      const label=cfg.options[cfg.correct];
      const images=(cfg.jpegQuality?await f.paintJPEG(label):f.paint(label)).map(img=>{
        const canvas=document.createElement('canvas');
        canvas.width=img.width;canvas.height=img.height;
        canvas.getContext('2d').putImageData(img,0,0);
        return canvas.toDataURL().split(',')[1];
      });
      return {info:f.info,images};
    },task);
    answer.push({id,kind,size,block,seed:task.seed,jpegQuality:task.jpegQuality,...info,options,correct:correct+1});
    dirs.forEach((dir,i)=>fs.writeFileSync(path.join(dir,id+'.png'),Buffer.from(images[i],'base64')));
  }
  const questions=answer.map(({correct,seed,...rest})=>rest);
  for(const dir of dirs) fs.writeFileSync(path.join(dir,'questions.json'),JSON.stringify(questions,null,2));
  fs.writeFileSync(path.join(base,'key.json'),JSON.stringify(answer,null,2));
  console.log({base,dirs,version});
});
