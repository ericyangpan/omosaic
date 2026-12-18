// Each mask belongs to one immutable source. Changing the grid never resamples its palette.
const palettes = new WeakMap();
function regionPalette(pixels) {
  // Quantize for counting only. The representative is an actual pixel, with
  // deterministic tie breaks so permuting pixels cannot change the result.
  const counts = new Uint32Array(4096);
  const best = new Uint32Array(4096);
  const errors = new Uint16Array(4096);
  const words = new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length / 4);
  for(let i=0;i<words.length;i++){
    const r=pixels[i*4], g=pixels[i*4+1], b=pixels[i*4+2];
    const R=Math.round(r/17), G=Math.round(g/17), B=Math.round(b/17);
    const k=(R<<8)|(G<<4)|B;
    const error=(r-17*R)**2+(g-17*G)**2+(b-17*B)**2;
    if(!counts[k] || error<errors[k] || (error===errors[k] && words[i]<words[best[k]])){
      errors[k]=error;
      best[k]=i;
    }
    counts[k]++;
  }
  const bins=[];
  for(let k=0;k<counts.length;k++){
    if(!counts[k])continue;
    const i=best[k]*4;
    bins.push({count:counts[k],pixel:words[best[k]],r:pixels[i],g:pixels[i+1],b:pixels[i+2]});
  }
  bins.sort((a,b)=>b.count-a.count);
  const base=bins[0];
  if(bins.length===1)return [base.pixel];
  if(base.count<words.length*0.55){
    // Photos and multicolor selections: eight coarse quantiles of the global palette.
    let j=0, sum=base.count;
    return Array.from({length:8},(_,i)=>{
      const target=(i+0.5)*words.length/8;
      while(sum<target)sum+=bins[++j].count;
      return bins[j].pixel;
    });
  }
  // Flat backgrounds: use existing antialiased shades near the background.
  // Fixed tone weights avoid copying the input's ink coverage into the pattern.
  const distance=(a,b)=>(a.r-b.r)**2+(a.g-b.g)**2+(a.b-b.b)**2;
  const score=b=>distance(base,b)*Math.sqrt(b.count);
  const ink=bins.reduce((a,b)=>score(b)>score(a)?b:a);
  function shade(t){
    const target={r:base.r+t*(ink.r-base.r),g:base.g+t*(ink.g-base.g),b:base.b+t*(ink.b-base.b)};
    return bins.reduce((a,b)=>distance(b,target)<distance(a,target)?b:a,base).pixel;
  }
  const bg=base.pixel, light=shade(0.14), dark=shade(0.33);
  // With no intermediate shades, use sparse accents instead of inventing a tint.
  if(dark===bg)return [bg,bg,bg,bg,bg,bg,bg,ink.pixel];
  return [bg,light,dark];
}
function tileIndex(x,y) {
  let n=Math.imul(x+19,0x45d9f3b)^Math.imul(y+17,0x27d4eb2d);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  return (n^(n>>>15))>>>0;
}
function drawMask(mask,step){
  const {x,y,w,h}=mask;
  const data = source.getContext('2d').getImageData(x,y,w,h);
  const out = g[1].createImageData(w,h);
  const pixels = data.data;
  if(!palettes.has(mask))palettes.set(mask,regionPalette(pixels));
  const palette=palettes.get(mask);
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
    const index=tileIndex(Math.floor((x+u)/step),Math.floor((y+v)/step));
    let tile=palette[index%palette.length];
    if(palette.length===3){
      // A fixed central band suggests a line of text without copying glyph positions.
      const edge=Math.abs((v+bottom)/h-1)>0.6;
      const rank=index%8;
      tile=palette[edge ? (rank<4?0:rank<7?1:2) : (rank<1?0:rank<4?1:2)];
    }
    for(let j=v;j<bottom;j++){
      means.fill(mean,j*w+u,j*w+right);
      tiles.fill(tile,j*w+u,j*w+right);
    }
  }
  g[0].putImageData(data,x,y);
  g[1].putImageData(out,x,y);
}
