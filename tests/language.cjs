// Check automatic selection, persistent overrides, live editor state and localized exports.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.OMOSAIC_URL||'http://127.0.0.1:8731/';
(async()=>{
  const browser=process.env.WEBKIT_PATH?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({channel:'chrome'});
  try{
    const errors=[];
    for(const [locale,lang] of [['fr-FR','en'],['zh-TW','zh-Hans'],['zh-CN','zh-Hans'],['en-US','en']]){
      const p=await browser.newPage({locale,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      p.on('pageerror',e=>errors.push(e.message));
      if(locale==='fr-FR')await p.addInitScript(()=>{
        Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage blocked')}});
      });
      await p.goto(base);
      assert.equal(await p.getAttribute('html','lang'),lang,locale);
      assert.equal(await p.innerText('#sample button:first-child'),lang==='en'?'Chat':'聊天记录');
      if(locale==='zh-CN'||locale==='en-US'){
        // The copy can wrap differently, but the landscape must keep square pixels.
        for(const width of [320,375,560,561,760,761,820,1030,1031,1100,1279,1280,1440,1896,2560,390]){
          await p.setViewportSize({width,height:844});
          const {sx,sy,ratio}=await p.locator('#landscape').evaluate(svg=>{
            const {a,b,c,d}=svg.getScreenCTM();
            const box=svg.getBoundingClientRect(),view=svg.viewBox.baseVal;
            return {sx:Math.hypot(a,b),sy:Math.hypot(c,d),ratio:box.width*view.height/(box.height*view.width)};
          });
          assert(sx>0&&Math.abs(sx-sy)<0.001&&Math.abs(1-ratio)<0.001,
            `${locale} at ${width}px: landscape scales ${sx} × ${sy}, viewport ratio drift ${ratio-1}`);
        }
      }
      if(locale==='fr-FR'){
        await p.evaluate(()=>{
          Object.defineProperty(navigator,'languages',{value:['zh-CN','en-US']});
          window.dispatchEvent(new Event('languagechange'));
        });
        assert.equal(await p.getAttribute('html','lang'),'zh-Hans');
        await p.tap('#language');
        await p.evaluate(()=>window.dispatchEvent(new Event('languagechange')));
        assert.equal(await p.getAttribute('html','lang'),'en');
      }
      if(locale!=='en-US'){await p.close();continue}
      p.setDefaultTimeout(5500);
      const flip=()=>p.tap('#language');
      const png=()=>p.locator('.previews canvas').last().evaluate(c=>c.toDataURL());
      const before=await png();
      await p.tap('#create');await p.waitForSelector('#attach:enabled');
      assert.match(await p.inputValue('#prompt'),/Region 1.*\[638, 325/);
      await p.keyboard.press('Escape');
      await flip();
      assert.equal(await p.getAttribute('html','lang'),'zh-Hans');
      assert.match(await p.innerText('#tip'),/框选/);
      assert.equal(await p.getAttribute('#agentDocs','href'),'llms.zh-hans.txt');
      await p.tap('#records');await p.tap('#answer');
      assert.match(await p.locator('#recordAnswer strong').first().innerText(),/^[A-Z][a-z]{2}$/);
      await p.keyboard.press('Escape');
      await flip();assert.equal(await png(),before);
      await flip();await p.reload();
      assert.equal(await p.getAttribute('html','lang'),'zh-Hans');
      await p.setInputFiles('#file','compare/web/demos/chat-full.png');
      await p.waitForSelector('#mobileEditor[open]');
      await p.tap('#precise');
      for(const [k,v] of Object.entries({x:20,y:30,w:220,h:48}))await p.fill('#coords input[name='+k+']',String(v));
      await p.tap('#coords button');await p.tap('#editDone');
      await p.tap('#shuffle');
      const custom=await png();
      await flip();
      assert.equal(await png(),custom);
      assert.equal(await p.innerText('#count'),'1 region');
      await p.tap('#undo');assert.notEqual(await png(),custom);
      await p.tap('#redo');assert.equal(await png(),custom);
      await p.tap('nav a[href="#inspect"]');await p.waitForSelector('#trial canvas');
      await p.selectOption('#caseKind','variable');await p.selectOption('#pick','083');
      await p.waitForSelector('#trial[data-question="083"]');
      await flip();
      await p.waitForSelector('#trial[data-question="083"]');
      assert.match(await p.innerText('#question'),/变宽气泡/);
      await flip();await p.waitForSelector('#trial[data-question="083"]');
      assert.equal(await p.inputValue('#filter'),'variable');
      assert.match(await p.innerText('#question'),/Variable bubble/);
      assert.equal(await p.innerText('#rows .bestMatch .rate b'),'16%');
      assert.equal(await p.evaluate(()=>/[一-龥]/.test(document.querySelector('main').innerText)),false);
      if(!process.env.WEBKIT_PATH){
        const download=p.waitForEvent('download');
        await p.tap('#exportScores');
        assert.match(fs.readFileSync(await (await download).path(),'utf8'),/All scenes,OMosaic,60,0,60,300,26,8.67%/);
      }
      for(const width of [320,375,390,430,768,1024,1280]){
        await p.setViewportSize({width,height:844});
        assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth&&
          [...document.querySelectorAll('header .bar,.actions,.tools,.caption,.pager,.tablewrap,.snippet .bar')].every(el=>el.scrollWidth<=el.clientWidth+1)),width+'px overflow');
      }
      await p.close();
    }
    assert.deepEqual(errors,[]);
    console.log('Language detection, persistence, blind history, uploads, filters, labels and layout passed.');
  }finally{await browser.close()}
})();
