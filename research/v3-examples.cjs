const {withBrowser}=require('./fixtures.cjs');
const {rows,size,block}=require('./v3-dependence.json');
const path=require('node:path');
const {kind,v3}=rows[0];
withBrowser(async page=>{
  const html=await page.evaluate(({kind,size,block,values})=>{
    const f=fixture({kind,size,block});
    let reference;
    return values.map((label,i)=>{
      const [classic,synthetic]=f.paint(label);
      const tiles=f.tiles(synthetic);
      if(!reference)reference=tiles;
      const changes=tiles.map((v,k)=>Math.abs(v-reference[k]));
      const max=Math.max(...changes);
      if((i<3)!==(max===0))throw Error('Example no longer holds');
      const cells=[f.original(),classic,synthetic].map(img=>{
        const c=document.createElement('canvas');
        c.width=img.width;c.height=img.height;
        c.getContext('2d').putImageData(img,0,0);
        return '<img src="'+c.toDataURL()+'">';
      });
      const text=i===0?'参照图':max?'通道最大相差 '+max+' 级':'逐像素相同';
      return cells.join('')+'<span>'+text+'</span>';
    }).join('');
  },{kind,size,block,values:[...v3.sameExamples,v3.differentExample]});
  const gallery=await page.context().browser().newPage();
  await gallery.setContent(`<meta charset="utf-8"><style>
  body{margin:0;background:#f6f8fc;color:#1d2e4a;font:16px -apple-system,"PingFang SC",sans-serif}
  main{display:grid;grid-template-columns:repeat(3,200px) 175px;gap:12px 18px;width:max-content;align-items:center;text-align:center;padding:24px}
  b{padding-bottom:3px}b:nth-child(3){color:#3354fa}span{font-size:15px}img{outline:1px solid #d4dceb}
  </style><main><b>虚构原文</b><b>传统马赛克</b><b>原色合成 v3</b><b>v3 与首行比较</b>${html}</main>`);
  await gallery.locator('main').screenshot({path:path.join(__dirname,'v3-examples.png')});
},'v3').catch(e=>{console.error(e);process.exitCode=1;});
