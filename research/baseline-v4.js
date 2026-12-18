// Each mask owns one independent texture. History reuses mask objects.
const styles=new WeakMap();
function newSeed(){
  return crypto.getRandomValues(new Uint32Array(2));
}
function regionPalette(pixels){
  // Count coarse colors without retaining the original spatial arrangement.
  const counts=new Uint32Array(4096);
  let base=0,uniform=true;
  const bin=(r,g,b)=>((r>>4)<<8)|((g>>4)<<4)|(b>>4);
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
    if(r!==pixels[0]||g!==pixels[1]||b!==pixels[2])uniform=false;
    const k=bin(r,g,b);
    counts[k]++;
    if(counts[k]>counts[base]||(counts[k]===counts[base]&&k<base))base=k;
  }
  const rgb=new Uint8ClampedArray(4), word=new Uint32Array(rgb.buffer);
  rgb[3]=255;
  if(uniform){rgb.set(pixels.subarray(0,3));return [word[0]];}
  const center=k=>[(k>>8)*16+8,((k>>4)&15)*16+8,(k&15)*16+8];
  const pack=c=>{rgb.set(c);return word[0];};
  const n=pixels.length/4;
  if(counts[base]<=n*.25){
    // Photographs: use a small global palette. No per-cell sampling.
    const bins=[];
    for(let k=0;k<counts.length;k++)if(counts[k])bins.push(k);
    bins.sort((a,b)=>counts[b]-counts[a]||a-b);
    let j=0,sum=counts[bins[0]];
    return Array.from({length:8},(_,i)=>{
      while(sum<(i+.5)*n/8)sum+=counts[bins[++j]];
      return pack(center(bins[j]));
    });
  }

  // Find the background mode inside the winning bin. The second histogram
  // has at most 16^3 entries, even for a large compressed screenshot.
  const local=new Uint32Array(4096);
  let mode=0;
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
    if(bin(r,g,b)!==base)continue;
    const k=((r&15)<<8)|((g&15)<<4)|(b&15);
    local[k]++;
    if(local[k]>local[mode]||(local[k]===local[mode]&&k<mode))mode=k;
  }
  const bg=[8,4,0].map(s=>(((base>>s)&15)<<4)|((mode>>s)&15));
  let peak=0,ink=bg;
  for(let k=0;k<counts.length;k++){
    if(!counts[k]||k===base)continue;
    const c=center(k);
    const d=(c[0]-bg[0])**2+(c[1]-bg[1])**2+(c[2]-bg[2])**2;
    const score=d*Math.sqrt(counts[k]);
    if(score>peak){peak=score;ink=c;}
  }
  // Normalize foreground noise before interpolation. Do not carry through
  // individual antialiasing colors or the amount of ink in the selection.
  if(peak&&Math.max(...ink.map((v,i)=>Math.abs(v-bg[i])))>64){
    if(Math.max(...ink)<80)ink=[32,32,32];
    else if(Math.min(...ink)>=176)ink=[224,224,224];
    else ink=ink.map(v=>Math.floor(v/32)*32+16);
  }
  return [0,.08,.17,.27,.39,.54].map(t=>pack(bg.map((v,i)=>v+t*(ink[i]-v))));
}

function tileHash(x,y,seed){
  let n=Math.imul(x^seed[0],0x45d9f3b)^Math.imul(y^seed[1],0x27d4eb2d);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}
function tileColor(style,u,v,step,w,h,tiles){
  const {palette,seed}=style;
  if(palette.length===1)return palette[0];
  const hash=tileHash(u/step,v/step,seed);
  if(palette.length===8)return palette[hash%8];
  const noise=hash/4294967296;
  // With only one to three rows, center bias would darken the whole mask.
  const coarse=step>h/3;
  const offset=(v+Math.min(step,h-v)/2)/h-.5;
  const score=coarse ? .035+.78*noise : noise+.21*Math.cos(2*Math.PI*offset);
  const i=score<.13?0:score<.39?1:score<.61?2:score<.8?3:score<.99?4:5;
  const color=palette[i];
  const left=u?tiles[v*w+u-1]:null,above=v?tiles[(v-1)*w+u]:null;
  if((color===left||color===above)&&(coarse||left===above||hash%3!==0)){
    const d=hash&256?1:-1;
    for(const j of [i+d,i-d]){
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
  if(!styles.has(mask))styles.set(mask,{seed:newSeed(),palette:regionPalette(pixels)});
  const style=styles.get(mask);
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
    const tile=tileColor(style,u,v,step,w,h,tiles);
    for(let j=v;j<bottom;j++){
      means.fill(mean,j*w+u,j*w+right);
      tiles.fill(tile,j*w+u,j*w+right);
    }
  }
  g[0].putImageData(data,x,y);
  g[1].putImageData(out,x,y);
}
