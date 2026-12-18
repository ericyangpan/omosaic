// Matched trials. Generate only the masked images and public instructions for reviewers.
// node research/text-trial.cjs <empty-directory> [key.json]
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {withBrowser,labels,random}=require('./fixtures.cjs');
const root=process.argv[2];
const write=(file,value)=>fs.writeFileSync(path.join(root,file),JSON.stringify(value)+'\n',{flag:'wx'});
const layouts=['chat','twoLines','color','variable'];
function sample(){
  const rng=random(21389231);
  const items=require('./agent-v5-questions.json').map(q=>({...q,layout:'original'}));
  for(const layout of layouts)for(const jpegQuality of [null,.85,.55,.35])for(let n=0;n<10;n++){
    const id=String(items.length+1).padStart(3,'0');
    const kind=layout==='variable'?'letters':layout==='twoLines'?'digits':'name';
    let options;
    if(kind==='letters'){
      const letters='ABCDEFGHJKLMNPQRSTUVWXYZ';
      const set=new Set();
      while(set.size<16)set.add(Array.from({length:6},()=>letters[rng(letters.length)]).join(''));
      options=[...set];
    }else options=labels(kind,16,rng);
    const size=[28,32,36][n%3],block=[8,12,16,20][n%4];
    const font='500 '+size+'px '+(kind==='letters'?'Arial, sans-serif':'Menlo, "PingFang SC", monospace');
    const rgb=(low,length)=>'#'+Array.from({length:3},()=> (low+rng(length)).toString(16).padStart(2,'0')).join('');
    const dark=n%2;
    const bg=layout!=='color'?'#a4ec77':dark?rgb(10,55):rgb(205,51);
    const ink=layout!=='color'?'#161a22':dark?rgb(126,130):rgb(12,143);
    const seed=[crypto.randomInt(2**32),crypto.randomInt(2**32)];
    items.push({id,kind,layout,size,block,font,w:352,h:160,bg,ink,jpegQuality,seed,options,correct:1+crypto.randomInt(16)});
  }
  return items;
}
// Shared candidate renderer. For the original 40 questions call the archived fixture.
async function trial(q){
  const {w,h,font,bg,ink,layout,block,jpegQuality,options,seed}=q;
  const orig=layout==='original'?fixture(q):null;
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const target=document.createElement('canvas');
  target.width=w;target.height=h;
  const output=target.getContext('2d');
  function png(img){
    output.putImageData(new ImageData(img.data,w,h),0,0);
    return target.toDataURL().split(',')[1];
  }
  const variants=[[],[]],images=[],widths=[],active=[];
  const regs=[{x:0,y:0,width:w,height:h,seed}];
  const rgba=img=>new Uint32Array(img.data.buffer);
  function key(img){
    // Lossless run length encoding of every RGBA word, including off-grid seams.
    const a=rgba(img);
    const runs=[];
    for(let i=0,j=0;i<a.length;i=j){
      j=i+1;
      while(j<a.length&&a[i]===a[j])j++;
      runs.push(a[i],j-i);
    }
    return runs.join(',');
  }
  const dictionary=[new Map(),new Map()];
  for(const [index,label] of options.entries()){
    let input,reference;
    if(orig){
      reference=(jpegQuality?await orig.paintJPEG(label):orig.paint(label))[1];
      input=orig.original();
    }else{
      const rect=(x,y,width,height,color)=>{
        ctx.fillStyle=color;ctx.fillRect(x,y,width,height);
      };
      ctx.font=font;ctx.textAlign='left';
      rect(0,0,w,h,'#eeeff2');
      rect(0,0,224,64,'#ffffff');
      ctx.fillStyle='#161a22';
      ctx.fillText(layout==='twoLines'?label.slice(0,3):'确认信息',24,44);
      const width=layout==='variable'?Math.ceil(ctx.measureText(label).width)+48:256;
      widths.push(width);
      rect(w-width,96,width,64,bg);
      ctx.fillStyle=ink;
      ctx.fillText(layout==='twoLines'?label.slice(3):label,w-width+24,140);
      if(jpegQuality){
        const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',jpegQuality));
        const bitmap=await createImageBitmap(blob);
        ctx.drawImage(bitmap,0,0);bitmap.close();
      }
      input=ctx.getImageData(0,0,w,h);
    }
    const opts={regions:regs,blockSize:block};
    const pair=['auto','text'].map(palette=>OMosaic.mosaic(input,{...opts,palette}));
    const layoutCache=OMosaic.paletteOf(input,'text');
    active.push(!Array.isArray(layoutCache));
    const cached=OMosaic.mosaic(input,{...opts,palette:layoutCache});
    const keys=pair.map(key);
    if(keys[1]!==key(cached))throw Error('Editor differs from library');
    if(reference&&keys[0]!==key(reference))throw Error('Replay mismatch');
    for(let j=0;j<2;j++){
      const map=dictionary[j];
      if(!map.has(keys[j]))map.set(keys[j],map.size);
      variants[j].push(map.get(keys[j]));
    }
    if(index+1===q.correct)images.push(...pair.map(png));
  }
  return {images,variants,widths,active};
}
async function run(page,chrome){
  const items=process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3])):sample();
  assert.equal(items.length,200);
  const dirs=['A','B'];
  const stats=[];
  for(const dir of dirs)fs.mkdirSync(path.join(root,dir));
  write('key.json',items);
  for(const q of items){
    const {images,variants,widths,active}=await page.evaluate(trial,q);
    const hash=images.map((s,i)=>{
      const bytes=Buffer.from(s,'base64');
      fs.writeFileSync(path.join(root,dirs[i],q.id+'.png'),bytes);
      return crypto.createHash('sha256').update(bytes).digest('hex');
    });
    if(q.layout==='original'){
      const old=require('./agent-v5-scores.json').rows[Number(q.id)-1];
      assert.equal(old.correct,q.correct);
      assert.deepEqual(old.v5.matches,variants[0].flatMap((v,k)=>v===variants[0][q.correct-1]?[k+1]:[]));
    }
    stats.push({id:q.id,hash,variants,widths,active});
  }
  const publicItems=items.map(({seed,correct,...q})=>q);
  for(const dir of dirs)write(dir+'/questions.json',publicItems);
  write('observations.json',{chrome,stats});
  console.log('Ready',chrome,items.length);
}
withBrowser(run).catch(err=>{console.error(err);process.exitCode=1});
