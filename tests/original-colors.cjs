// Run with Node.js and Playwright, using a local Chrome installation.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');

async function snapshot(page,index){
  return page.locator('.paper canvas').nth(index).evaluate(c=>c.toDataURL());
}

async function save(page, index) {
  const done=page.waitForEvent('download');
  await page.locator('.save').nth(index).click();
  return fs.readFile(await (await done).path());
}

async function checkSelection(page) {
  const preview=await snapshot(page,1);
  await page.click('#create');
  await page.waitForSelector('#attach:enabled');
  const prompt=await page.inputValue('#prompt');
  const regions=Array.from(prompt.matchAll(/\[([\d, ]+)\]/g), m=>m[1].split(',').map(Number));
  assert(regions.length>0);
  const attachment=page.waitForEvent('download');
  await page.click('#attach');
  const blind=await fs.readFile(await (await attachment).path());
  await page.keyboard.press('Escape');
  const png=await save(page,1);
  assert(blind.equals(png),'Blind PNG changed after preview');
  await page.hover('#peek');
  await page.mouse.down();
  const colors=await page.evaluate(async ({regions,encoded,preview})=>{
    const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))]));
    const dest=document.createElement('canvas');
    dest.width=bitmap.width;dest.height=bitmap.height;
    dest.getContext('2d').drawImage(bitmap,0,0);
    const src=document.querySelector('.original');
    const words=(canvas,rect)=>new Uint32Array(canvas.getContext('2d').getImageData(...rect).data.buffer);
    const reference=new Image();
    reference.src=preview;
    await reference.decode();
    const canvas=document.createElement('canvas');
    canvas.width=reference.width;canvas.height=reference.height;
    canvas.getContext('2d').drawImage(reference,0,0);
    const full=[0,0,bitmap.width,bitmap.height],before=words(canvas,full);
    if(!words(dest,full).every((p,i)=>p===before[i]))throw Error('Preview pixels changed during export');
    return regions.map(rect=>{
      const original=new Set(words(src,rect)), output=new Set(words(dest,rect));
      if(original.size===1 && (output.size!==1||!original.has([...output][0])))throw Error('Solid color changed');
      if(original.size===2 && output.size<3)throw Error('No interpolated tones');
      const values=new Uint32Array(dest.getContext('2d').getImageData(...rect).data.buffer);
      const step=Number(document.querySelector('#block').value),w=rect[2];
      for(let i=0;i<values.length;i++){
        const x=i%w,y=Math.floor(i/w);
        if(values[i]!==values[(y-y%step)*w+x-x%step])throw Error('Tile is not solid');
      }
      return output.size;
    });
  },{regions,encoded:png.toString('base64'),preview});
  await page.mouse.up();
  return {png,colors};
}

async function run(browser){
  const page=await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href);
  for(const kind of ['ticket','chat','digits']){
    await page.click('[data-sample='+kind+']');
    const {colors}=await checkSelection(page);
    assert(colors.every(n=>n>=3 && n<=6));
    const classic=await snapshot(page,0);
    const prior=await snapshot(page,1);
    await page.click('#shuffle');
    const updated=await snapshot(page,1);
    assert.notEqual(updated,prior,'Shuffle should change the pattern');
    assert.equal(classic,await snapshot(page,0),'Shuffle must not touch classic');
    await page.click('#undo');
    assert.equal(prior,await snapshot(page,1),'Undo must restore original seed');
    await page.click('#redo');
    await page.locator('#block').press('ArrowRight');
    await page.locator('#block').press('ArrowLeft');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
    assert.equal(updated,await snapshot(page,1),'Redo and slider round trip changed seed');
    console.log(kind,colors);
  }
  // Force equal seeds only for the permutation comparison.
  // Only the whole-region v5 palette ignores all spatial layout.
  await page.click('#palette');
  await page.check('input[value=auto]');
  await page.click('#paletteForm button[type=submit]');
  await page.evaluate(()=>{crypto.getRandomValues=a=>{a.set([137,251]);return a;};});
  async function fixture(offset,colors,expected){
    const encoded=await page.evaluate(({offset,colors})=>{
      const canvas=document.createElement('canvas');
      canvas.width=256;canvas.height=128;
      const ctx=canvas.getContext('2d');
      if(!Array.isArray(colors)){
        const image=ctx.createImageData(256,128);
        for(let y=0;y<128;y++)for(let x=0;x<256;x++){
          const u=(x+offset)%256;
          let color=[u,y*2,255-y,255];
          if(colors==='noisy' && u<180)color=u<160?[240,240,240,255]:[236,236,236,255];
          image.data.set(color,(256*y+x)*4);
        }
        ctx.putImageData(image,0,0);
      }else for(let x=0;x<256;x++){
        ctx.fillStyle=colors[Math.floor(((x+offset)%256)/256*colors.length)];
        ctx.fillRect(x,0,1,128);
      }
      return canvas.toDataURL().split(',')[1];
    },{offset,colors});
    await page.setInputFiles('#file',{name:'input.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
    await page.waitForFunction(()=>document.querySelector('#create').disabled);
    await page.click('#precise');
    await page.fill('[name=w]','256');
    await page.fill('[name=h]','128');
    await page.click('#coords button');
    const {png,colors:palette}=await checkSelection(page);
    if(colors)assert.equal(palette[0],expected??new Set(colors).size);
    else assert(palette[0]>=2 && palette[0]<=8);
    return [png,await snapshot(page,0)];
  }
  await fixture(0,['#abcdef']);
  await fixture(0,['#fff','#000','#fff','#fff'],6);
  const dark=[...Array(6).fill('#111111'),'#515151','#696969','#ffffff','#ffffff'];
  for(const [colors,expected] of [[dark,6],[['#121212','#aaaaff','#ff0033','#ffdfaa'],4],['noisy',6],[null]]){
    const [a,c]=await fixture(0,colors,expected);
    const [b,d]=await fixture(64,colors,expected);
    assert(a.equals(b),'Reordering pixels within a selection must preserve synthetic bytes');
    assert(c!==d,'Control images should differ');
  }
  console.log('Solid, binary, dark, multicolor, 32768-color and permutation checks passed');
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{await run(browser);}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
