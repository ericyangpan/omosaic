const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const p=await browser.newPage({locale:'zh-CN',viewport:{width:1240,height:900}});
    p.setDefaultTimeout(5000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href+'#chat');
    const snapshot=(index=1)=>p.locator('.paper canvas').nth(index).evaluate(c=>c.toDataURL());
    const download=async selector=>{
      const done=p.waitForEvent('download');
      await p.click(selector);
      return fs.readFile(await (await done).path());
    };
    const scheme=async value=>{
      await p.click('#palette');
      await p.check('#paletteForm [value="'+value+'"]');
    };
    const apply=()=>p.click('#paletteForm [type=submit]');
    const original=await snapshot(),classic=await snapshot(0);
    await scheme('fixed');
    await p.click('.presets button:nth-child(2)');
    if(process.env.PREVIEW)await p.screenshot({path:'/tmp/om-fixed-dialog.png'});
    await p.keyboard.press('Escape');
    assert(original===await snapshot());
    await scheme('fixed');
    assert.equal(await p.inputValue('#baseColor'),'#ffffff');
    await p.click('.presets button:nth-child(3)');
    await apply();
    const fixed=await snapshot();
    assert(original!==fixed);
    assert(classic===await snapshot(0),'Traditional preview changed');
    const file=await download('.save[data-index="1"]');
    await p.click('#create');
    assert(file.equals(await download('#attach')));
    await p.keyboard.press('Escape');
    await scheme('auto');
    await apply();
    assert(original===await snapshot());
    await scheme('fixed');
    await apply();
    assert(fixed===await snapshot());
    await p.click('#shuffle');
    assert(fixed!==await snapshot());
    await p.click('#undo');
    assert(fixed===await snapshot());
    await p.click('[data-sample=digits]');
    assert.equal(await p.innerText('#palette span'),'固定配色');
    await p.click('#shuffle');
    await scheme('auto');
    await apply();
    assert.equal(await p.innerText('#palette span'),'自动取色');
    for(const w of [320,360,375,390,414,421,470,760,761,820,906,942,988,1240]){
      await p.setViewportSize({width:w,height:900});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
        [...document.querySelectorAll('.previews .caption')].every(el=>el.scrollWidth<=el.clientWidth&&el.querySelector('h2').clientHeight<=28)),'Caption overflow '+w);
      await scheme('fixed');
      assert(await p.evaluate(()=>{const dialog=document.querySelector('#paletteDialog');return dialog.scrollWidth<=dialog.clientWidth;}),'Dialog overflow '+w);
      await p.keyboard.press('Escape');
    }
    assert.deepEqual(errors,[]);
    console.log('Palette selection, cancel, auto restore, shuffle, history, persistence, export, blind attachment and widths OK');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
