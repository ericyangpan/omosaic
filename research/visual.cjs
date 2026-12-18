// Render the same fictional crops through the archived and current algorithms.
const path=require('node:path');
const {withBrowser}=require('./fixtures.cjs');
const historical=process.argv[2]==='v2';
const v4=process.argv[2]!=='v3'&&!historical;
const rows=[
  ['无损','name','江之云'],
  ['无损','digits','835417'],
  ['无损','mixed','云LP岚68'],
  ['JPEG','name','江之云'],
  ['JPEG','digits','835417'],
  ['JPEG','mixed','云LP岚68']
];
async function render(page,checkTexture=false,randomized=false){
  return page.evaluate(async ({rows,checkTexture,randomized})=>{
    const images=[];
    for(const [type,kind,label] of rows){
      const f=fixture({kind,size:40,block:16});
      const output=type==='JPEG'?await f.paintJPEG(label):f.paint(label);
      const original=f.original();
      const palette=new Set(new Uint32Array(original.data.buffer));
      const pixels=new Set(new Uint32Array(output[1].data.buffer));
      if(!randomized&&[...pixels].some(p=>!palette.has(p)))throw Error('Unexpected output color');
      if(checkTexture){
        const rgb=f.tiles(output[1]),cols=Math.ceil(f.info.w/16),levels=[];
        let visible=0,edges=0;
        for(let i=0;i<rgb.length;i+=3){
          const luma=.2126*rgb[i]+.7152*rgb[i+1]+.0722*rgb[i+2];
          const j=levels.length;
          for(const k of [j%cols?j-1:-1,j-cols]){
            if(k<0)continue;
            edges++;
            if(Math.abs(luma-levels[k])>=12)visible++;
          }
          levels.push(luma);
        }
        if(pixels.size<3||visible<edges*.55)throw Error('Too few visible cell boundaries: '+type+' '+kind);
      }
      const frames=[original,...output];
      if(randomized)frames.push(f.paintPixels(original)[1]);
      images.push(frames.map(img=>{
        const c=document.createElement('canvas');
        c.width=img.width;c.height=img.height;
        c.getContext('2d').putImageData(img,0,0);
        return c.toDataURL();
      }));
    }
    return images;
  },{rows,checkTexture,randomized});
}
(async()=>{
  let old;
  await withBrowser(async page=>{old=await render(page);},historical?'v1':v4?'v3':'v2');
  await withBrowser(async page=>{
    const current=await render(page,!historical,v4);
    const gallery=await page.context().browser().newPage();
    const cells=rows.map(([type],i)=>{
      const [src,classic,latest,reroll]=current[i];
      if(old[i][0]!==src||old[i][1]!==classic)throw Error('Different inputs');
      const frames=[src,classic,old[i][2],latest];
      if(v4)frames.push(reroll);
      return '<span>'+type+'</span>'+frames.map(p=>'<div><img src="'+p+'"></div>').join('');
    }).join('');
    await gallery.setContent(`<meta charset="utf-8"><style>
      body{margin:0;background:#f3f6fa;font:16px -apple-system,"PingFang SC",sans-serif;color:#152441}
      main{width:max-content;padding:24px;display:grid;grid-template-columns:70px repeat(${v4?5:4},256px);gap:10px;align-items:center;text-align:center}
      div{height:80px;display:grid;place-items:center;border-radius:8px;background:white;border:1px solid #dce3eb}
      span{color:#53627c;font-size:15px}b{padding:6px}b:last-of-type,b:nth-of-type(5){color:#284dea}
      img{outline:1px solid #edf1f7}
    </style><main><b>输入</b><b>虚构原文</b><b>传统马赛克</b><b>原色合成 ${historical?'v1':v4?'v3':'v2'}</b>${v4?'<b>合成 v4</b><b>v4 · 换个图案</b>':'<b>原色合成 '+(historical?'v2':'v3')+'</b>'}${cells}</main>`);
    await gallery.locator('main').screenshot({path:path.join(__dirname,historical?'visual.png':v4?'visual-v4.png':'visual-v3.png')});
  },historical?'v2':v4?'v4':'v3');
})().catch(e=>{console.error(e);process.exitCode=1;});
