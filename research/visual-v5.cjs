// Equal seeds isolate any visual changes from the shuffle action.
const path=require('node:path');
const {withBrowser}=require('./fixtures.cjs');
const rows=[
  ['无损','digits','835417','#f1f5fc','#19263c',null],
  ['JPEG 85','name','江之云','#a4ec77','#161a22',.85],
  ['JPEG 55','name','叶安然','#1d2430','#eff2f7',.55],
  ['JPEG 55','name','王青云','#ffffff','#df354d',.55],
  ['JPEG 35','name','唐知夏','#f0f5fe','#245edf',.35],
  ['JPEG 35','name','张晓川','#263341','#fdd464',.35]
];
withBrowser(async page=>{
  const images=await page.evaluate(async rows=>{
    const groups=[];
    for(const [type,kind,label,bg,ink,jpegQuality] of rows){
      const cfg={kind,bg,ink,jpegQuality,size:40,block:16,seed:[31415,92653]};
      const f=fixture(cfg);
      const [classic,v5]=jpegQuality?await f.paintJPEG(label):f.paint(label);
      const v4=f.previous()[1],src=f.original();
      cfg.seed=[21831,9882];
      const other=f.paintPixels(src)[1];
      const urls=[src,classic,v4,v5,other].map(img=>{
        const canvas=document.createElement('canvas');
        canvas.width=img.width;canvas.height=img.height;
        canvas.getContext('2d').putImageData(img,0,0);
        return canvas.toDataURL();
      });
      groups.push(urls);
    }
    return groups;
  },rows);
  const preview=await page.context().browser().newPage();
  const cells=rows.map(([label],i)=>'<small>'+label+'</small>'+images[i].map(url=>'<div><img src="'+url+'"></div>').join('')).join('');
  await preview.setContent(`<meta charset="utf-8"><style>
    body{margin:0;background:#f4f7fc;color:#192943;font:16px -apple-system,"PingFang SC",sans-serif}
    main{width:max-content;padding:20px;display:grid;gap:10px;grid-template-columns:80px repeat(5,214px);align-items:center;text-align:center}
    div{background:white;display:grid;place-items:center;border-radius:8px;border:1px solid #dde4ef;height:78px}
    b{padding:6px}b:nth-of-type(n+5){color:#284dea}small{font-size:14px;color:#53627c}
    img{outline:1px solid #e4eaf5}
  </style><main><b>输入</b><b>虚构原文</b><b>传统</b><b>v4</b><b>v5 · 相同种子</b><b>v5 · 换个图案</b>${cells}</main>`);
  await preview.locator('main').screenshot({path:path.join(__dirname,'visual-v5.png')});
},'compare-v4').catch(e=>{console.error(e);process.exitCode=1;});
