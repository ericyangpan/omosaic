/*!
MIT License

Copyright (c) 2026 OMosaic contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
'use strict';
// OMosaic v5. No DOM, file system, image codec or network dependencies.
(() => {
const toneSteps=[0,.08,.17,.27,.39,.54];
function interpolateTones(a,b){
  return toneSteps.map(t=>a.map((v,i)=>v+t*(b[i]-v)));
}
function newSeed(){
  return crypto.getRandomValues(new Uint32Array(2));
}
// In compressed text the most frequent RGB and strongest foreground bin
// can flip between nearby colors. Estimate the foreground from a population
// of high-contrast pixels instead of a single bin. Never use their positions.
function stableTextColors(pixels,bg){
  const n=pixels.length/4;
  const hist=new Uint32Array(256);
  const sums=new Float64Array(256*3);
  let near=0;
  for(let p=0;p<pixels.length;p+=4){
    const r=pixels[p],g=pixels[p+1],b=pixels[p+2];
    const d=Math.max(Math.abs(r-bg[0]),Math.abs(g-bg[1]),Math.abs(b-bg[2]));
    if(d>0&&d<=14)near++;
    hist[d]++;
    sums[3*d]+=r;sums[3*d+1]+=g;sums[3*d+2]+=b;
  }
  // Keep v4's exact flat backgrounds on clean screenshots.
  if(near<n*.06)return null;
  const total=n*.05, sum=[0,0,0];
  let remaining=total;
  for(let d=255;d>=0&&remaining>0;d--){
    if(!hist[d])continue;
    const take=Math.min(remaining,hist[d]);
    for(let j=0;j<3;j++)sum[j]+=sums[3*d+j]*(take/hist[d]);
    remaining-=take;
  }
  const round=(v,step)=>Math.min(255,Math.round(v/step)*step);
  const base=bg.map(v=>round(v,16));
  const color=sum.map(v=>v/total);
  const hi=Math.max(...color),lo=Math.min(...color);
  let ink;
  if(hi-lo<80){
    // For low saturation, even a small shift in one channel can change
    // the inferred hue drastically. Keep brightness in broad bands.
    const mid=(hi+lo)/2;
    const gray=mid<80?32:mid<112?96:mid<152?128:mid<192?176:224;
    ink=[gray,gray,gray];
  }else{
    // Select broad intensity bands first. Encode hue by the position of
    // the middle channel within that range, independently of saturation.
    const light=hi<176?152:lo<96?216:240;
    const dark=hi<176||lo<96?40:112;
    ink=color.map(v=>dark+Math.round(4*(v-lo)/(hi-lo))*(light-dark)/4);
  }
  if(ink.every((v,i)=>v===base[i]))return null;
  return {base,ink};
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
  // Compression can split a flat field across adjacent bins, especially
  // near a channel boundary. Check local support before using photo mode.
  let support=counts[base];
  if(support<=n*.25&&support>=n*.08){
    const [r,g,b]=center(base);
    support=0;
    for(let i=0;i<counts.length;i++){
      if(!counts[i])continue;
      const [x,y,z]=center(i);
      if(Math.max(Math.abs(x-r),Math.abs(y-g),Math.abs(z-b))<=16)support+=counts[i];
    }
    if(support<n*.45)support=0;
  }
  if(support<=n*.25){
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
  const blend=(a,b)=>interpolateTones(a,b).map(pack);
  const stable=stableTextColors(pixels,bg);
  if(stable)return blend(stable.base,stable.ink);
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
  return blend(bg,ink);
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

function tones({base,ink}){
  function read(hex){
    if(typeof hex!=='string'||!/^#[0-9a-f]{6}$/i.test(hex))throw new TypeError('Expected #rrggbb');
    return hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  }
  return interpolateTones(read(base),read(ink)).map(c=>new Uint8ClampedArray([...c,255]));
}

function validateImage({data,width,height}){
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||
    !(data instanceof Uint8ClampedArray||data instanceof Uint8Array)||data.length!==width*height*4)
    throw new TypeError('Expected packed 8-bit RGBA data matching width and height');
}

function validateRegion(region,width,height){
  const {x,y,width:w,height:h,seed}=region;
  if(![x,y,w,h].every(Number.isSafeInteger)||x<0||y<0||w<1||h<1||x+w>width||y+h>height)
    throw new RangeError('Region must be a nonempty integer rectangle inside the image');
  if(seed!==undefined&&(!(Array.isArray(seed)||seed instanceof Uint32Array)||seed.length!==2||
     ![seed[0],seed[1]].every(n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff)))
    throw new TypeError('Seed must contain two unsigned 32-bit integers');
}

// White backing prevents invisible RGB from contributing to color estimation.
function crop(image,{x,y,width:w,height:h}){
  const pixels=new Uint8ClampedArray(4*w*h);
  for(let j=0;j<h;j++){
    const start=4*((y+j)*image.width+x);
    pixels.set(image.data.subarray(start,start+4*w),4*j*w);
  }
  for(let i=0;i<pixels.length;i+=4){
    const a=pixels[i+3];
    if(a===255)continue;
    for(let c=i;c<i+3;c++)pixels[c]=255-(255-pixels[c])*a/255;
    pixels[i+3]=255;
  }
  return pixels;
}

// Look for straight boundaries with a flat rectangle on BOTH sides.
// No glyph contours, per-cell source averages, or unpainted "background" pixels.
function backgroundBands(words,start,lines,span,across,along){
  const cuts=[0],depth=10,minRun=Math.max(16,Math.ceil(span/8));
  for(let line=depth;line<=lines-depth;line++){
    const offset=start+line*across;
    let run=0;
    for(let i=0;i<span;i++){
      const p=offset+i*along;
      const a=words[p-across],b=words[p];
      if(a===b){run=0;continue;}
      if(run&&(words[p-along]!==b||words[p-along-across]!==a))run=0;
      if(++run<minRun)continue;
      let flat=true;
      for(let k=0;k<minRun&&flat;k++){
        const q=p-k*along;
        for(let d=1;d<depth;d++){
          if(words[q+d*across]!==b||words[q-(d+1)*across]!==a){flat=false;run=k;break;}
        }
      }
      if(flat){
        cuts.push(line);
        if(cuts.length>32)return null;
        line+=depth-1;
        break;
      }
    }
  }
  cuts.push(lines);
  return cuts;
}

// Fit gradients from the outermost rows/columns only. A glyph in the interior
// must not change either the estimate or the decision to use it.
function edgeModel(pixels,w,h){
  if(Math.min(w,h)<24)return null;
  function axis(vertical){
    const span=vertical?h:w,n=Math.min(32,Math.floor(span/12));
    if(n<4)return null;
    const ends=[],groups=[];
    let total=0,valid=0;
    for(let side=0;side<2;side++){
      const colors=[];
      for(let i=0;i<n;i++){
        const start=Math.floor(i*span/n),end=Math.floor((i+1)*span/n);
        const sum=[0,0,0],lo=[255,255,255],hi=[0,0,0];
        for(let k=start;k<end;k++){
          const p=4*(vertical?k*w+side*(w-1):side*(h-1)*w+k);
          for(let c=0;c<3;c++){
            const v=pixels[p+c];
            sum[c]+=v;lo[c]=Math.min(lo[c],v);hi[c]=Math.max(hi[c],v);
          }
        }
        if(hi.some((v,c)=>v-lo[c]>28)){colors.push(null);continue;}
        const rgb=sum.map(v=>Math.floor(v/(end-start)));
        valid++;total+=rgb[0]+rgb[1]+rgb[2];
        if(!groups.some(g=>g.every((v,c)=>Math.abs(v-rgb[c])<=16)))groups.push(rgb);
        colors.push(rgb);
      }
      if(colors.filter(Boolean).length*2<n)return null;
      for(let i=0;i<n;i++)if(!colors[i]){
        let j=i+1;
        while(j<n&&!colors[j])j++;
        colors[i]=colors[i-1]??colors[j];
      }
      ends.push(colors.map((a,i)=>a.map((v,k)=>Math.floor(
        ((colors[i-1]??a)[k]+2*v+(colors[i+1]??a)[k]+2)/4))));
    }
    if(groups.length<4)return null;
    return {vertical,ends,score:groups.length,dark:total>=valid*384};
  }
  const x=axis(false),y=axis(true);
  return !x||y&&y.score>x.score?y:x;
}

function gradientTile(model,hash,cx,cy,w,h,rgb){
  const {vertical,ends,dark}=model;
  const n=ends[0].length;
  const pos=Math.floor(vertical?cy*n/h:cx*n/w);
  const mix=Math.floor((vertical?cx/w:cy/h)*32);
  const row=Math.min(8,Math.floor(9*cy/h));
  const strength=[1,2,5,8,9,8,5,2,1][row];
  const amount=Math.floor([0,5,10,15,20,27,35,48][hash%8]*strength/9);
  for(let c=0;c<3;c++){
    const base=Math.floor((ends[0][pos][c]*(32-mix)+ends[1][pos][c]*mix+16)/32);
    const ink=dark?Math.floor(base/5):255-Math.floor((255-base)/5);
    rgb[c]=Math.floor((base*(100-amount)+ink*amount+50)/100);
  }
}

// Coarsen panel boundaries before shading. Diffusion only blends synthesized
// colors, never the original pixels. Every output tile stays opaque and solid.
function panelTile(parts,hash,u,v,right,bottom,halo,rgb){
  let area=0,r=0,g=0,b=0;
  for(const p of parts){
    const dy=Math.min(bottom+halo,p.bottom)-Math.max(v-halo,p.y);
    const dx=Math.min(right+halo,p.right)-Math.max(u-halo,p.x);
    if(dx<=0||dy<=0)continue;
    const t=dx*dy,colors=p.colors;
    const i=colors.length===6?[0,1,1,2,2,3,4,5][hash%8]:hash%colors.length;
    area+=t;r+=t*colors[i][0];g+=t*colors[i][1];b+=t*colors[i][2];
  }
  rgb[0]=Math.floor(r/area+.5);rgb[1]=Math.floor(g/area+.5);rgb[2]=Math.floor(b/area+.5);
}

function textLayout(pixels,width,height){
  const gradient=edgeModel(pixels,width,height);
  if(gradient)return {gradient};
  const words=new Uint32Array(pixels.buffer);
  const rows=backgroundBands(words,0,height,width,width,1);
  if(!rows)return null;
  const parts=[];
  for(let j=1;j<rows.length;j++){
    const y=rows[j-1],h=rows[j]-y;
    const cols=backgroundBands(words,y*width,width,h,1,width);
    if(!cols)return null;
    for(let i=1;i<cols.length;i++){
      if(parts.length>=64)return null;
      parts.push({x:cols[i-1],y,width:cols[i]-cols[i-1],height:h});
    }
  }
  if(parts.length===1)return null;
  for(const p of parts)p.palette=regionPalette(crop({data:pixels,width},p));
  if(!parts.some(p=>p.palette.length>1))return null;
  const corners=[0,width-1,words.length-width,words.length-1];
  if(corners.every(i=>words[i]===words[0])){
    if(parts.every(p=>p.palette[0]===words[0]))return null;
    if(rows.length===2&&words.subarray(0,width).every(c=>c===words[0])&&
      words.subarray(-width).every(c=>c===words[0]))return null;
  }
  const snap=(v,max,q)=>v===max?max:Math.min(max,q*Math.round(v/q));
  return {parts:parts.map(p=>({
    x:snap(p.x,width,32),right:snap(p.x+p.width,width,32),
    y:snap(p.y,height,8),bottom:snap(p.y+p.height,height,8),
    colors:p.palette.map(word=>new Uint8ClampedArray(new Uint32Array([word]).buffer))
  }))};
}

// A cached layout only contains geometry and color tables, never the source raster.
const layouts=new WeakMap();
function paletteOf(image,kind='auto'){
  validateImage(image);
  if(kind!=='auto'&&kind!=='text')throw new TypeError('Unknown palette kind');
  const pixels=crop(image,{x:0,y:0,width:image.width,height:image.height});
  if(kind==='text'){
    const layout=textLayout(pixels,image.width,image.height);
    if(layout){
      const token=Object.freeze({width:image.width,height:image.height});
      layouts.set(token,layout);
      return token;
    }
  }
  return regionPalette(pixels).map(word=>new Uint8ClampedArray(new Uint32Array([word]).buffer));
}

// Only accept opaque color tables in the same formats that paletteOf emits.
function packPalette(palette){
  if(palette==='auto')return null;
  const colors=Array.isArray(palette)?palette:tones(palette);
  if(![1,6,8].includes(colors.length))throw new TypeError('Expected 1, 6 or 8 colors');
  return Array.from(colors,c=>{
    if(!(c instanceof Uint8ClampedArray)||c.length!==4||c[3]!==255)
      throw new TypeError('Expected an opaque RGBA palette');
    return new Uint32Array(c.slice().buffer)[0];
  });
}

function draw(image,out,region,step,fixed,classic){
  const {x,y,width:w,height:h}=region;
  const pixels=classic||!fixed||fixed==='text'?crop(image,region):null;
  let layout=null;
  if(!classic&&fixed==='text'){
    layout=textLayout(pixels,w,h);
    fixed=null;
  }else if(!classic&&layouts.has(fixed)){
    if(fixed.width!==w||fixed.height!==h)throw new RangeError('Text layout size mismatch');
    layout=layouts.get(fixed);
  }
  const seed=classic?null:region.seed??newSeed();
  const style=classic||layout?null:{seed,palette:fixed??regionPalette(pixels)};
  const halo=Math.max(1,Math.min(8,Math.floor(step/3)));
  const stride=image.width;
  const tiles=out.subarray(y*stride+x);
  const rgb=new Uint8ClampedArray([0,0,0,255]);
  const value=new Uint32Array(rgb.buffer);
  for(let v=0;v<h;v+=step)for(let u=0;u<w;u+=step){
    const right=Math.min(w,u+step), bottom=Math.min(h,v+step);
    let tile;
    if(classic){
      let r=0,g=0,b=0;
      for(let j=v;j<bottom;j++)for(let p=(j*w+u)*4,end=(j*w+right)*4;p<end;p+=4){
        r+=pixels[p];g+=pixels[p+1];b+=pixels[p+2];
      }
      const n=(right-u)*(bottom-v);
      rgb[0]=r/n;rgb[1]=g/n;rgb[2]=b/n;
      tile=value[0];
    }else if(layout){
      const hash=tileHash(u/step,v/step,seed);
      if(layout.gradient)gradientTile(layout.gradient,hash,(u+right)/2,(v+bottom)/2,w,h,rgb);
      else panelTile(layout.parts,hash,u,v,right,bottom,halo,rgb);
      tile=value[0];
    }else tile=tileColor(style,u,v,step,stride,h,tiles);
    for(let j=v;j<bottom;j++)tiles.fill(tile,j*stride+u,j*stride+right);
  }
}

function mosaic(image,{regions,blockSize=16,palette='auto',mode='synthetic'}){
  validateImage(image);
  if(!Number.isSafeInteger(blockSize)||blockSize<2)throw new RangeError('blockSize must be an integer >= 2');
  if(mode!=='synthetic'&&mode!=='classic')throw new TypeError('Unknown mosaic mode');
  if(!Array.isArray(regions)||!regions.length)throw new RangeError('Provide at least one region');
  for(const region of regions)validateRegion(region,image.width,image.height);
  const fixed=palette==='text'||layouts.has(palette)?palette:packPalette(palette);
  const data=new Uint8ClampedArray(image.data);
  const out=new Uint32Array(data.buffer);
  for(const region of regions)draw(image,out,region,blockSize,fixed,mode==='classic');
  return {data,width:image.width,height:image.height};
}

if(typeof module==='object'&&module.exports){
  exports.mosaic=mosaic;
  exports.newSeed=newSeed;
  exports.tones=tones;
  exports.paletteOf=paletteOf;
}else globalThis.OMosaic=Object.freeze({mosaic,newSeed,tones,paletteOf});
})();
