import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {mosaic, tones, paletteOf} from '../packages/javascript/omosaic.js';

const vectors=JSON.parse(readFileSync(new URL('./v5-vectors.json',import.meta.url)));
for(const {pattern,width,height,options,rgbaBase64,...expected} of vectors){
  test('pre-extraction v5 RGBA parity: '+pattern,()=>{
    const data=new Uint8ClampedArray(Buffer.from(rgbaBase64,'base64'));
    const original=data.slice();
    const palette=paletteOf({width,height,data});
    for(const blockSize of [3,16,33]){
      const auto=mosaic({width,height,data},{...options,palette:'auto',blockSize});
      const cached=mosaic({width,height,data},{...options,palette,blockSize});
      assert.deepEqual(cached.data,auto.data);
    }
    for(const mode of ['classic','synthetic']){
      const result=mosaic({width,height,data},{...options,mode});
      assert.equal(createHash('sha256').update(result.data).digest('hex'),expected[mode]);
      assert.deepEqual(data,original);
    }
  });
}
const rect={x:2,y:1,width:19,height:20,seed:[99,1]};
const image={width:32,height:24,data:Buffer.alloc(32*24*4)};
const options={regions:[rect],palette:{base:'#112233',ink:'#ffffff'},blockSize:4};
test('opaque fixed output, any source, transparent exterior, random default',()=>{
  const a=mosaic(image,options);
  const b=mosaic({...image,data:Buffer.alloc(image.data.length,255)},options);
  for(let i=0;i<32*24;i++){
    const inside=i%32>=2&&i%32<21&&i>=32&&i<32*21;
    assert.equal(a.data[4*i+3],inside?255:0);
    if(inside)assert.deepEqual(a.data.slice(4*i,4*i+4),b.data.slice(4*i,4*i+4));
  }
  const fresh=()=>mosaic(image,{...options,regions:[{...rect,seed:undefined}]}).data;
  assert.notDeepEqual(fresh(),fresh());
  assert.equal(tones(options.palette).length,6);
});
test('overlap reads original pixels, last wins',()=>{
  const last={x:10,y:1,width:20,height:18,seed:[1,2]};
  const input={...image,data:Buffer.alloc(image.data.length,255)};
  input.data.set([0,0,0,255],4*(32+11));
  const a=mosaic(input,{regions:[rect,last],blockSize:3});
  const b=mosaic(input,{regions:[last],blockSize:3});
  const single=mosaic({width:20,height:18,data:Buffer.concat(Array.from({length:18},(_,j)=>
    input.data.subarray((32*(j+1)+10)*4,(32*(j+1)+30)*4)))},
    {regions:[{...last,x:0,y:0}],blockSize:3});
  for(let j=1;j<19;j++)assert.deepEqual(a.data.slice((32*j+10)*4,(32*j+30)*4),single.data.slice((j-1)*80,j*80));
  for(let j=1;j<19;j++)assert.deepEqual(a.data.slice((32*j+10)*4,(32*j+30)*4),b.data.slice((32*j+10)*4,(32*j+30)*4));
  const transparent=mosaic(image,{regions:[last]});
  assert.deepEqual([...transparent.data.slice(168,172)],[255,255,255,255]);
});
test('invalid inputs fail explicitly',()=>{
  for(const bad of [{regions:[]},{blockSize:0},{blockSize:1.2},{palette:'fixed'},{mode:'blur'},
      {palette:[]},{palette:[new Uint8ClampedArray([0,0,0,0])]},{palette:new Array(6)},
      ...[{x:-1},{height:24},{width:0},{y:0.5},{seed:[-1,3]}].map(p=>({regions:[{...rect,...p}]}))])
    assert.throws(()=>mosaic(image,{...options,...bad}));
  assert.throws(()=>mosaic({...image,width:2},options));
});

test('text separates bubble backgrounds and repaints complete rectangles',()=>{
  const width=252,height=128;
  const src={width,height,data:new Uint8ClampedArray(width*height*4)};
  const gray=[238,239,242,255],green=[164,236,119,255],white=[255,255,255,255];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const bg=y<50&&x<194?white:y>=79&&x>=42?green:gray;
    const ink=(y>=10&&y<34&&x>12&&x<160)||(y>=90&&y<115&&x>53&&x<232);
    src.data.set(ink&&x%6===0?[22,26,34,255]:bg,4*(y*width+x));
  }
  const region={x:0,y:0,width,height,seed:[4294967295,55]};
  const opts={regions:[region],blockSize:13,palette:'text'};
  const cached=paletteOf(src,'text');
  const output=mosaic(src,opts);
  assert.deepEqual(output,mosaic(src,{...opts,palette:cached}));
  assert.throws(()=>mosaic(src,{...opts,palette:cached,regions:[{...region,width:251}]}));
  const color=(x,y)=>Array.from(output.data.subarray(4*(y*width+x),4*(y*width+x+1)));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const [r,g,b,a]=color(x,y);
    if(y<39&&x<182)assert(r===g&&g===b&&r>100);
    else if(y>=91&&x>=39)assert(g>r&&r>b&&b>34);
    else if(y>=52&&y<65||y<39&&x>=208||y>=91&&x<26)assert.deepEqual([r,g,b,a],gray);
    // The grid continues through the transitions, with no pixel-accurate seams.
    assert.deepEqual([r,g,b,a],color(x-x%13,y-y%13));
    assert.equal(a,255);
  }
  const edge=color(30,100);
  assert(edge[1]>edge[0]&&edge[1]-edge[0]<35);
  assert.notDeepEqual(output,mosaic(src,{...opts,palette:'auto'}));
  // Shifting glyphs inside the same panels must not leave an imprint.
  for(let y=10;y<34;y++){
    const i=4*(y*width+12);
    src.data.copyWithin(i+4,i,i+4*150);
    src.data.set(white,i);
  }
  assert.deepEqual(mosaic(src,opts),output);
});

test('text falls back to whole-region colors on unstructured or excessive boundaries',()=>{
  const width=72,height=720;
  const src={width,height,data:new Uint8ClampedArray(width*height*4)};
  const regions=[{x:0,y:0,width,height,seed:[111,5]}];
  const check=()=>assert.deepEqual(mosaic(src,{regions,palette:'text'}),mosaic(src,{regions}));
  for(let y=0;y<height;y++)src.data.fill(Math.floor(y/12)%2?240:170,y*width*4,(y+1)*width*4);
  src.data[0]=0;
  check();
  for(let i=0;i<src.data.length;i++)src.data[i]=i%251;
  check();
});

test('text keeps broad gradients without tracing thin strokes',()=>{
  const width=288,height=160;
  const options={regions:[{x:0,y:0,width,height,seed:[23,71]}],palette:'text',blockSize:13};
  function render(offset){
    const img={width,height,data:new Uint8ClampedArray(width*height*4)};
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const ink=y>=40&&y<120&&x>=48&&x<240&&(x+offset)%23<6;
      img.data.set(ink?[16,57,95,255]:[90+y,160+(y>>1),244,255],4*(y*width+x));
    }
    const output=mosaic(img,options);
    const cached=mosaic(img,{...options,palette:paletteOf(img,'text')});
    assert(Buffer.from(output.data).equals(Buffer.from(cached.data)),'Cached gradient differs');
    const row=y=>Array.from({length:width},(_,x)=>output.data[4*(y*width+x)]);
    assert(Math.max(...row(0))+80<Math.min(...row(159)));
    assert(new Set(row(80)).size>=4);
    return output;
  }
  assert(Buffer.from(render(0).data).equals(Buffer.from(render(9).data)),'Moving strokes changed the gradient');
});

test('large dark vertical strokes on one background do not split the panel',()=>{
  const width=320,height=144;
  const src={width,height,data:new Uint8ClampedArray(width*height*4).fill(255)};
  for(let y=28;y<116;y++)for(let x=122;x<136;x++)src.data.set([16,32,64,255],4*(y*width+x));
  const regions=[{x:0,y:0,width,height,seed:[23,71]}];
  const text=mosaic(src,{regions,palette:'text'}),whole=mosaic(src,{regions,palette:'auto'});
  assert(Buffer.from(text.data).equals(Buffer.from(whole.data)),'A stroke was mistaken for a background edge');
});

test('horizontal and vertical gradients ignore interior ink, including broad strokes',()=>{
  const width=384,height=128;
  const options={regions:[{x:0,y:0,width,height,seed:[23,71]}],palette:'text',blockSize:16};
  for(const horizontal of [true,false]){
    const img={width,height,data:new Uint8ClampedArray(width*height*4)};
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const v=Math.floor(120*(horizontal?x/width:y/height));
      img.data.set([112+v,167+(v>>1),212+(v>>2),255],4*(y*width+x));
    }
    const empty=mosaic(img,options);
    assert(!Array.isArray(paletteOf(img,'text')));
    for(let y=12;y<115;y++)for(let x=36;x<320;x++)if(x%92<42||y<48)
      img.data.set([16,57,95,255],4*(y*width+x));
    const masked=mosaic(img,options);
    assert(Buffer.from(empty.data).equals(Buffer.from(masked.data)));
    assert(Buffer.from(masked.data).equals(Buffer.from(mosaic(img,{...options,palette:paletteOf(img,'text')}).data)));
  }
});
