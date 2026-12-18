// Synthetic fixtures use the standalone library. Only archived revisions require canvas adapters.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const root = path.join(__dirname, '..');
const digits='0123456789';
const last='陈赵孙周林唐江张杨徐陆秦李王谢叶';
const given='青云白晨轩宇夏澄晓雪岚之川安知然';
const letter='ABCDEFGHJKLMNPQR';
const alphabets={digits:Array(6).fill(digits), name:[last,given,given], mixed:[given,letter,letter,given,digits,digits]};

function random(seed) {
  return n => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(n*seed/4294967296);
  };
}
function labels(kind,count,rng){
  const a=alphabets[kind], result=new Set();
  while(result.size<count) result.add(a.map(s=>s[rng(s.length)]).join(''));
  return [...result];
}

// Keep previous algorithms available to replay the original study.
async function withBrowser(fn,revision='current'){
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage();
    const compare=revision==='compare-v4';
    const legacy=compare?'v4':revision;
    const archive=['v1','v2','v3','v4'].includes(legacy)
      ?fs.readFileSync(path.join(__dirname,'baseline-'+legacy+'.js'),'utf8'):'';
    await page.addScriptTag({path:path.join(root,'packages/javascript/omosaic.js')});
    await page.addScriptTag({content:`
      (() => {
      const views=[0,1].map(()=>document.createElement('canvas'));
      const g=views.map(v=>v.getContext('2d',{alpha:false,willReadFrequently:true}));
      let source;
      ${archive}
      window.fixture=(cfg)=>{
        const {kind,size,block}=cfg;
        const demo=size===88;
        const w=demo?640:size*({digits:5,name:4,mixed:6})[kind],h=demo?116:size*1.5;
        const x=demo?230:0,y=demo?320:0;
        const bg=cfg.bg??{digits:'#f1f5fc',name:'#a4ec77',mixed:'#ffffff'}[kind];
        const ink=cfg.ink??(kind==='digits'?'#19263c':'#161a22');
        source=document.createElement('canvas');
        const W=source.width=w+x, H=source.height=h+y;
        views.forEach(v=>{v.width=W;v.height=H;});
        const c=source.getContext('2d',{willReadFrequently:true});
        const font=(kind==='digits'?650:500)+' '+size+'px Menlo, "PingFang SC", monospace';
        c.font=font;
        c.textAlign=demo?'left':'center';
        const baseline=demo?91:Math.round(h/2+size*.35);
        function draw(label,dx=0,dy=0){
          c.fillStyle=bg;
          c.fillRect(x,y,w,h);
          c.fillStyle=ink;
          c.fillText(demo?[...label].join(' '):label,x+(demo?27:w/2)+dx,y+baseline+dy);
        }
        let last;
        function masked(previous=false){
          const input=c.getImageData(x,y,w,h);
          if(previous||${!!archive&&!compare}){
            const rect={x,y,w,h};
            if(cfg.seed&&typeof styles!=='undefined'){
              styles.set(rect,{seed:cfg.seed,palette:regionPalette(input.data)});
            }
            drawMask(rect,block);
            last=rect;
            return g.map(ctx=>ctx.getImageData(x,y,w,h));
          }
          const region={x:0,y:0,width:w,height:h,seed:cfg.seed};
          last=null;
          return ['classic','synthetic'].map(mode=>{
            const {data}=OMosaic.mosaic(input,{regions:[region],blockSize:block,mode,palette:cfg.palette});
            return new ImageData(data,w,h);
          });
        }
        function paint(label,dx,dy){
          draw(label,dx,dy);
          return masked();
        }
        async function paintJPEG(label){
          draw(label);
          const jpeg=await new Promise(resolve=>source.toBlob(resolve,'image/jpeg',cfg.jpegQuality??0.85));
          const bitmap=await createImageBitmap(jpeg);
          c.drawImage(bitmap,0,0);
          bitmap.close();
          return masked();
        }
        function tiles(img){
          const a=new Uint8Array(3*Math.ceil(w/block)*Math.ceil(h/block));
          let k=0;
          for(let j=0;j<h;j+=block)for(let i=0;i<w;i+=block){
            const p=(j*w+i)*4;
            a[k++]=img.data[p]; a[k++]=img.data[p+1]; a[k++]=img.data[p+2];
          }
          return a;
        }
        function paintPixels(img){
          if(img.width!==w||img.height!==h)throw Error('Wrong source size');
          c.putImageData(img,x,y);
          return masked();
        }
        function palette(){
          if(last)return typeof styles==='undefined'?palettes.get(last):styles.get(last).palette;
          return OMosaic.paletteOf(c.getImageData(x,y,w,h));
        }
        return {info:{w,h,bg,ink,font,baseline,align:c.textAlign},paint,paintJPEG,paintPixels,tiles,
          previous:()=>masked(true),palette,original:()=>c.getImageData(x,y,w,h)};
      };
      })();
    `});
    if(!await page.evaluate(()=>!!window.fixture))throw Error('Missing fixture');
    await fn(page,browser.version());
  } finally {await browser.close();}
}
module.exports={alphabets,random,labels,withBrowser};
