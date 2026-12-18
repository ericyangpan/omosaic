// Each mask belongs to one immutable source. The palette is independent of grid size.
const palettes=new WeakMap();
// Keep exact colors for flat artwork and a bounded sample for photos and JPEG.
// The bin center only scores candidates. Every returned color is an input pixel.
function quantizedColors(words){
  const counts=new Uint32Array(4096), best=new Uint32Array(4096), errors=new Uint16Array(4096);
  for(const pixel of words){
    const r=pixel&255,g=(pixel>>>8)&255,b=(pixel>>>16)&255;
    const R=Math.round(r/17),G=Math.round(g/17),B=Math.round(b/17);
    const k=(R<<8)|(G<<4)|B;
    const error=(r-17*R)**2+(g-17*G)**2+(b-17*B)**2;
    if(!counts[k]||error<errors[k]||(error===errors[k]&&pixel<best[k])){
      best[k]=pixel;
      errors[k]=error;
    }
    counts[k]++;
  }
  const bins=new Map();
  for(let i=0;i<counts.length;i++)if(counts[i])bins.set(best[i],counts[i]);
  return bins;
}

function regionPalette(pixels){
  const words=new Uint32Array(pixels.buffer,pixels.byteOffset,pixels.length/4);
  let counts=new Map(),manyColors=false;
  for(const pixel of words){
    counts.set(pixel,(counts.get(pixel)||0)+1);
    if(counts.size>512){counts=quantizedColors(words);manyColors=true;break;}
  }
  const colors=[...counts].map(([pixel,count])=>({
    pixel,count,r:pixel&255,g:(pixel>>>8)&255,b:(pixel>>>16)&255
  })).sort((a,b)=>b.count-a.count||a.pixel-b.pixel);
  const base=colors[0];
  if(colors.length===1)return [base.pixel];
  if(base.count<words.length*0.4){
    let j=0,sum=base.count;
    return Array.from({length:8},(_,i)=>{
      const target=(i+0.5)*words.length/8;
      while(sum<target)sum+=colors[++j].count;
      return colors[j].pixel;
    });
  }

  if(manyColors){
    // In a noisy region anchor the targets to the most frequent exact
    // background RGB. Keep only the dominant bin's counts in memory.
    const local=new Map();
    let bg=base.pixel,max=0;
    const R=Math.round(base.r/17),G=Math.round(base.g/17),B=Math.round(base.b/17);
    for(const pixel of words){
      if(Math.round((pixel&255)/17)!==R||Math.round(((pixel>>>8)&255)/17)!==G||Math.round(((pixel>>>16)&255)/17)!==B)continue;
      const count=(local.get(pixel)||0)+1;
      local.set(pixel,count);
      if(count>max||(count===max&&pixel<bg)){max=count;bg=pixel;}
    }
    const r=bg&255,g=(bg>>>8)&255,b=(bg>>>16)&255;
    const anchor=r+g+b>382?24:232;
    const tones=[bg];
    for(const t of [.16,.41]){
      const tr=r+(anchor-r)*t,tg=g+(anchor-g)*t,tb=b+(anchor-b)*t;
      let best=Infinity,shade=bg;
      for(const p of words){
        const d=((p&255)-tr)**2+(((p>>>8)&255)-tg)**2+(((p>>>16)&255)-tb)**2;
        if(d<best||(d===best&&p<shade)){best=d;shade=p;}
      }
      if(!tones.includes(shade))tones.push(shade);
    }
    if(tones.length>1)return tones;
  }
  const distance=(a,b)=>(a.r-b.r)**2+(a.g-b.g)**2+(a.b-b.b)**2;
  const score=c=>distance(base,c)*Math.sqrt(c.count);
  const ink=colors.reduce((a,b)=>score(b)>score(a)?b:a);
  function shade(t){
    const target={r:base.r+t*(ink.r-base.r),g:base.g+t*(ink.g-base.g),b:base.b+t*(ink.b-base.b)};
    return colors.reduce((a,b)=>distance(b,target)<distance(a,target)?b:a,base).pixel;
  }
  const tones=[...new Set([0,.115,.25,.445].map(shade))];
  if(tones.length===1)tones.push(ink.pixel);
  return tones;
}

function tileIndex(x,y){
  let n=Math.imul(x+19,0x45d9f3b)^Math.imul(y+17,0x27d4eb2d);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  return (n^(n>>>15))>>>0;
}

// Allocate tones by area, including partial edge tiles. Only geometry influences
// the ordering. Bound sorting and memory for very fine grids on large images.
function textureRanks({x,y,w,h},step){
  const cols=Math.ceil(w/step), rows=Math.ceil(h/step);
  if(cols*rows>16384)return null;
  const order=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const dy=Math.min(step,h-j*step);
    const area=dy*Math.min(step,w-i*step);
    const offset=(j*step+dy/2)/h-0.5;
    const noise=tileIndex(x+i+w*7,y+j+h*13)/4294967296;
    const score=noise+0.23*Math.cos(2*Math.PI*offset);
    order.push({k:j*cols+i,score,area});
  }
  const ranks=new Float32Array(order.length);
  let covered=0;
  for(const {k,area} of order.sort((a,b)=>b.score-a.score)){
    ranks[k]=(covered+area/2)/(w*h);
    covered+=area;
  }
  return ranks;
}
function tileColor(palette,ranks,u,v,step,w,tiles){
  const col=u/step,row=v/step;
  const hash=tileIndex(col,row);
  if(!ranks)return palette[hash%palette.length];
  const rank=ranks[row*Math.ceil(w/step)+col];
  if(palette.length===2)return palette[rank<=0.25?1:0];
  const i=palette.length===3?(rank<.28?2:rank<.71?1:0)
                            :(rank<.19?3:rank<.48?2:rank<.76?1:0);
  // Break up long runs without turning the grid into a checkerboard.
  const left=u?tiles[v*w+u-1]:null,above=v?tiles[(v-1)*w+u]:null;
  const color=palette[i];
  if((color===left||color===above) && (left===above||hash%4!==0)){
    const direction=hash&256?1:-1;
    for(const j of [i+direction,i-direction]){
      if(j>=0&&j<palette.length&&palette[j]!==left&&palette[j]!==above)return palette[j];
    }
  }
  return color;
}
function drawMask(mask,step){
  const {x,y,w,h}=mask;
  const data = source.getContext('2d').getImageData(x,y,w,h);
  const out = g[1].createImageData(w,h);
  const pixels = data.data;
  if(!palettes.has(mask))palettes.set(mask,regionPalette(pixels));
  const palette=palettes.get(mask);
  const ranks=palette.length>1&&palette.length<=4?textureRanks(mask,step):null;
  const means = new Uint32Array(pixels.buffer);
  const tiles = new Uint32Array(out.data.buffer);
  const rgb = new Uint8ClampedArray(4), value = new Uint32Array(rgb.buffer);
  rgb[3]=255;
  for(let v=0;v<h;v+=step) for(let u=0;u<w;u+=step){
    const right=Math.min(w,u+step), bottom=Math.min(h,v+step);
    let r=0,green=0,b=0;
    for(let j=v;j<bottom;j++) for(let p=(j*w+u)*4,end=(j*w+right)*4;p<end;p+=4){
      r+=pixels[p]; green+=pixels[p+1]; b+=pixels[p+2];
    }
    const n=(right-u)*(bottom-v);
    rgb[0]=r/n;rgb[1]=green/n;rgb[2]=b/n;
    const mean=value[0];
    const tile=tileColor(palette,ranks,u,v,step,w,tiles);
    for(let j=v;j<bottom;j++){
      means.fill(mean,j*w+u,j*w+right);
      tiles.fill(tile,j*w+u,j*w+right);
    }
  }
  g[0].putImageData(data,x,y);
  g[1].putImageData(out,x,y);
}
