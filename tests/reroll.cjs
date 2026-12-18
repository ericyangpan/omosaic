// Run against python3 server.py. Keep fixture answers out of the production UI.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({locale:'zh-CN'});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const rng=crypto.getRandomValues.bind(crypto);
      let digit=0;
      crypto.getRandomValues=buffer=>buffer.length===6?buffer.fill(++digit):rng(buffer);
    });
    // Count real palette estimations without exposing test hooks in the editor.
    await page.route('**/omosaic.js',async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:await response.text()+`
        const originalPaletteOf=OMosaic.paletteOf;
        window.estimates=0;
        window.OMosaic={...OMosaic,paletteOf(...args){window.estimates++;return originalPaletteOf(...args);}};
      `});
    });
    const base=process.env.OMOSAIC_URL||'http://127.0.0.1:8731/';
    await page.goto(base+'#digits');
    const click=selector=>page.click(selector);
    const count=()=>page.evaluate(()=>window.estimates);
    const image=()=>page.locator('.paper canvas').nth(1).evaluate(c=>c.toDataURL());
    const download=async selector=>{
      const pending=page.waitForEvent('download');
      await click(selector);
      return fs.readFile(await (await pending).path());
    };
    async function challenge(number){
      await click('#create');
      await page.waitForSelector('#copy:enabled');
      const prompt=await page.inputValue('#prompt');
      assert(prompt.includes(number));
      assert(!/111111|222222/.test(prompt));
      const bytes=await download('#attach');
      await page.keyboard.press('Escape');
      return bytes;
    }
    assert.equal(await count(),1);
    const first=await challenge('Q001');
    await page.locator('#block').press('ArrowRight');
    await page.waitForFunction(()=>document.querySelector('#snippet').textContent.includes('blockSize: 17'));
    await click('#shuffle');
    assert.equal(await count(),1);
    const before=await image();
    await click('#lockPattern');
    await click('#reroll');
    assert(before===await image());
    assert.equal(await count(),2,'Locked pattern must still estimate new source colors');
    await click('#undo');await click('#redo');
    assert.equal(await count(),4);
    const second=await challenge('Q002');
    await click('#count');await click('#regionList button');
    await page.fill('[name=w]','400');await click('#coords button');
    assert.equal(await count(),5,'Edited rectangle cannot reuse the previous palette');
    await challenge('Q003');
    await click('[data-sample=chat]');
    const chat=await image();
    await click('#records');
    assert(await page.isHidden('#recordAnswer'));
    await click('#answer');
    assert.equal(await page.locator('#recordAnswer canvas').count(),1);
    await page.selectOption('#recordSelect','0');
    assert(await page.isHidden('#recordAnswer'));
    await click('#answer');
    assert.equal(await page.textContent('#recordAnswer strong'),'111111');
    assert(first.equals(await download('#recordDownload')));
    await page.selectOption('#recordSelect','1');
    assert(await page.isHidden('#recordAnswer'));
    await click('#answer');
    assert.equal(await page.textContent('#recordAnswer strong'),'222222');
    assert(second.equals(await download('#recordDownload')));
    if(process.env.PREVIEW)await page.screenshot({path:'/tmp/om-records.png'});
    await page.keyboard.press('Escape');
    assert(chat===await image(),'Viewing a past task must not change the editor');
    await page.setInputFiles('#file',{name:'synthetic.png',mimeType:'image/png',buffer:first});
    await page.waitForSelector('#reroll',{state:'hidden'});
    assert(await page.isHidden('#lockPattern'));
    await click('#precise');
    await page.fill('[name=w]','230');await page.fill('[name=h]','120');await click('#coords button');
    await click('#create');await page.waitForSelector('#copy:enabled');
    await page.keyboard.press('Escape');
    assert.equal(await page.innerText('#records'),'盲测记录 (3)');
    await page.reload();
    assert(await page.isHidden('#records'));
    assert.equal(await page.getAttribute('#lockPattern','aria-pressed'),'false');
    assert.deepEqual(errors,[]);
    console.log('Palette caching and invalidation, locked rerolls, blind records, cropped answers, uploads and refresh OK');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
