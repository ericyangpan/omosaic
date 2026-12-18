// Each mask belongs to one immutable source. The palette is independent of grid size.
const palettes=new WeakMap();
// Fixed rendering targets. Never infer ink coverage from the input text.
const MID_TONE=0.275;
const MEAN_TONE=0.175;

// A flat background with many rare colors is common in compressed screenshots.
// Limit texture to a small, fixed luminance offset if that exact RGB exists.
function subtlePalette(words,bg){
  const rgb=new Uint8ClampedArray(new Uint32Array([bg]).buffer);
  const sign=rgb[0]+rgb[1]+rgb[2]>382?-1:1;
  for(const step of [4,2,1]){
    const target=rgb.slice();
    for(let i=0;i<3;i++)target[i]+=sign*step;
    const tone=new Uint32Array(target.buffer)[0];
    if(words.includes(tone))return [bg,tone];
  }
  return [bg];
}

function multicolor(words,noisy=false){
  // Bound memory for photographs. Bin counts never become output RGB values.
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
  const bins=[];
  for(let i=0;i<counts.length;i++)if(counts[i])bins.push(i);
  bins.sort((a,b)=>counts[b]-counts[a]);
  if(noisy && counts[bins[0]]>=0.12*words.length){
    // Only count exact colors in the leading bin, bounded by 17³ entries.
    const local=new Map();
    let bg=0,max=0;
    for(const pixel of words){
      const r=pixel&255,g=(pixel>>>8)&255,b=(pixel>>>16)&255;
      const k=(Math.round(r/17)<<8)|(Math.round(g/17)<<4)|Math.round(b/17);
      if(k!==bins[0])continue;
      const count=(local.get(pixel)||0)+1;
      local.set(pixel,count);
      if(count>max||(count===max&&pixel<bg)){max=count;bg=pixel;}
    }
    if(max>=0.12*words.length)return subtlePalette(words,bg);
  }
  let j=0,sum=counts[bins[0]];
  return Array.from({length:8},(_,i)=>{
    const target=(i+0.5)*words.length/8;
    while(sum<target)sum+=counts[bins[++j]];
    return best[bins[j]];
  });
}

function regionPalette(pixels){
  const words=new Uint32Array(pixels.buffer,pixels.byteOffset,pixels.length/4);
  const counts=new Map();
  for(const pixel of words){
    counts.set(pixel,(counts.get(pixel)||0)+1);
    if(counts.size>512)return multicolor(words,true);
  }
  const colors=[...counts].map(([pixel,count])=>({
    pixel,count,r:pixel&255,g:(pixel>>>8)&255,b:(pixel>>>16)&255
  })).sort((a,b)=>b.count-a.count||a.pixel-b.pixel);
  const base=colors[0];
  if(colors.length===1)return [base.pixel];
  if(base.count<words.length*0.55)return multicolor(words);

  const distance=(a,b)=>(a.r-b.r)**2+(a.g-b.g)**2+(a.b-b.b)**2;
  const score=c=>distance(base,c)*Math.sqrt(c.count);
  const ink=colors.reduce((a,b)=>score(b)>score(a)?b:a);
  // The reference tone is used for ranking only. Emit an actual input pixel.
  function shade(t){
    const target={r:base.r+t*(ink.r-base.r),g:base.g+t*(ink.g-base.g),b:base.b+t*(ink.b-base.b)};
    const nearest=colors.reduce((a,b)=>distance(b,target)<distance(a,target)?b:a,base);
    return nearest.pixel;
  }
  const mid=shade(MID_TONE);
  const bg=base.pixel;
  if(mid===bg)return [bg,bg,bg,bg,bg,bg,bg,ink.pixel];
  return [bg,mid,ink.pixel];
}

function tileIndex(x,y){
  let n=Math.imul(x+19,0x45d9f3b)^Math.imul(y+17,0x27d4eb2d);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  return (n^(n>>>15))>>>0;
}

// Allocate tones by area, including partial edge tiles. Only geometry influences
// the ordering. Bound sorting and memory for very fine grids on large images.
function textureRanks(w,h,step){
  const cols=Math.ceil(w/step), rows=Math.ceil(h/step);
  if(cols*rows>16384)return null;
  const order=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const dy=Math.min(step,h-j*step);
    const area=dy*Math.min(step,w-i*step);
    const offset=(j*step+dy/2)/h-0.5;
    const noise=tileIndex(i,j)/4294967296;
    const score=noise+0.42*Math.cos(2*Math.PI*offset);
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
function tileColor(palette,ranks,u,v,step,w,h){
  const col=u/step,row=v/step;
  const hash=tileIndex(col,row);
  if(palette.length!==3)return palette[hash%palette.length];
  const rank=ranks?ranks[row*Math.ceil(w/step)+col]:hash/4294967296;
  const dense=Math.max(0,0.116-0.43*step/h);
  if(rank<dense)return palette[2];
  return rank<dense+(MEAN_TONE-dense)/MID_TONE?palette[1]:palette[0];
}
function drawMask(mask,step){
  const {x,y,w,h}=mask;
  const data = source.getContext('2d').getImageData(x,y,w,h);
  const out = g[1].createImageData(w,h);
  const pixels = data.data;
  if(!palettes.has(mask))palettes.set(mask,regionPalette(pixels));
  const palette=palettes.get(mask);
  const ranks=palette.length===3?textureRanks(w,h,step):null;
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
    const tile=tileColor(palette,ranks,u,v,step,w,h);
    for(let j=v;j<bottom;j++){
      means.fill(mean,j*w+u,j*w+right);
      tiles.fill(tile,j*w+u,j*w+right);
    }
  }
  g[0].putImageData(data,x,y);
  g[1].putImageData(out,x,y);
}
