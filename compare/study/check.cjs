const { chromium }=require('playwright'),assert=require('node:assert/strict');
const networkDiagnostics=require('../../tests/network.cjs');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  let diagnose;
  try{
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:1360,height:960}});
    diagnose=networkDiagnostics(page);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url())});
    page.setDefaultTimeout(5500);
    const requested=[];
    page.on('request',req=>requested.push(req.url()));
    const base=process.env.OMOSAIC_URL||'http://127.0.0.1:8731/';
    await page.goto(base,{waitUntil:'networkidle'});
    assert(!requested.some(url=>/\.png|results\.json|crops\.json/.test(url)));
    const bytes=await page.evaluate(()=>['navigation','resource'].flatMap(type=>performance.getEntriesByType(type))
      .reduce((total,entry)=>total+entry.encodedBodySize,0));
    assert(bytes>0&&bytes<80000,'Unexpected initial transfer size: '+bytes);
    assert.equal(await page.locator('#rows tr').count(),5);
    await page.setViewportSize({width:390,height:844});
    await page.click('nav a[href="#summary"]');
    await page.waitForFunction(()=>document.querySelector('#proofText').naturalWidth>0);
    const editor=()=>page.locator('.paper canvas').last().evaluate(c=>c.toDataURL());
    const initial=await editor();
    assert.equal(await page.locator('#galleryToggle').count(),0);
    assert(await page.isVisible('#gallery'));
    await page.locator('#gallery').scrollIntoViewIfNeeded();
    await page.waitForSelector('#examples canvas');
    assert.equal(await page.locator('#examples canvas').count(),6);
    assert(await page.isVisible('#inspect'));
    assert.equal(await page.locator('#inspectToggle').count(),0);
    await page.click('#scenes [data-name=digits]');
    await page.waitForFunction(()=>document.querySelector('#observation').textContent.includes('数字')&&document.querySelector('#examples canvas'));
    assert.equal(await page.getAttribute('#sample [aria-pressed=true]','data-sample'),'chat');
    assert(!requested.some(url=>/cases\/|results\.json/.test(url)));
    await page.click('nav [href="#inspect"]');await page.waitForSelector('#trial canvas');
    await page.click('#galleryShuffle');
    await page.waitForSelector('#examples canvas');
    assert.equal(await editor(),initial);
    await page.locator('#inspect').scrollIntoViewIfNeeded();
    assert.equal(await page.locator('#trial canvas').count(),6);
    await page.evaluate(()=>document.getElementById('summary').scrollIntoView());
    async function check(size){
      await page.setViewportSize({width:size,height:920});
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'/preview'+size+'.png'});
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
      assert(await page.evaluate(()=>{
        const headings=document.querySelectorAll('.chapter h2');
        return headings.length===5&&[...headings].every(h=>{
          const style=getComputedStyle(h);
          const title=h.getBoundingClientRect();
          if(title.height>parseFloat(style.lineHeight)+1||parseFloat(style.fontSize)<20)return false;
          return [...h.closest('.headline,.sectionTitle').querySelectorAll('a,button,select')].every(control=>{
            const box=control.getBoundingClientRect();
            return !box.width||box.top>=title.bottom||box.left>=title.right;
          });
        });
      }),'Chapter heading overlaps a control or wraps at '+size+'px');
      assert(await page.evaluate(()=>document.querySelector('.tablewrap').scrollWidth<=document.querySelector('.tablewrap').clientWidth));
      assert(await page.evaluate(()=>{const ids=Array.from(document.querySelectorAll('[id]'),e=>e.id);return ids.length===new Set(ids).size}));
      assert(await page.evaluate(()=>{
        const card=document.querySelector('.proof').getBoundingClientRect();
        return [...document.querySelectorAll('.intro p')].every(p=>{
          const box=p.getBoundingClientRect();
          return box.left===card.left && box.right===card.right;
        });
      }),'Intro and example should align at '+size+'px');
      assert.equal(await page.locator('.grid canvas').count(),12);
    }
    // Switching between cropped and full views must reuse the loaded gallery.
    const requestsBeforeResize=requested.length;
    for(const v of [1360,1236,988,768,320,390])await check(v);
    assert(!requested.slice(requestsBeforeResize).some(url=>url.includes('/demos/')));
    const proofImages=()=>page.locator('.proof img').evaluateAll(images=>images.map(img=>img.src));
    const before=await proofImages();
    await page.click('#changeText');
    await page.waitForSelector('#changeText:enabled');
    assert.match(await page.innerText('#proofHint'),/4\.23%.*Sealpixel 和 OMosaic.* 0%/);
    const after=await proofImages();
    assert.notEqual(before[0],after[0]);
    assert.deepEqual(before.slice(1),after.slice(1));
    await page.click('#changePattern');
    await page.waitForSelector('#changePattern:enabled');
    assert.match(await page.innerText('#proofHint'),/OMosaic.*52\.84%.*Sealpixel.* 0%/);
    const pattern=await proofImages();
    assert.deepEqual(after.slice(0,2),pattern.slice(0,2));
    assert.notEqual(after[2],pattern[2]);
    assert.equal(await page.locator('#benchmark #rows .rate b').nth(1).textContent(),'8.67%');
    assert.equal(await page.locator('.openScore em').nth(1).innerText(),'0/60 · 全部弃答');
    assert.equal(await page.locator('.openScore em').nth(3).innerText(),'4/60 · 弃答 50 题');
    assert.equal(await page.locator('#summary .intro a[href="#case-083"]').count(),1);
    assert.equal(await page.locator('#exampleScore a').count(),2);
    await page.goto(base+'#case-083');
    const shown=id=>page.waitForSelector('#trial[data-question="'+id+'"]');
    await shown('083');
    await page.click('#next');await shown('084');
    assert(page.url().endsWith('#case-084'));
    await page.click('#summary a[href="#case-083"]');await shown('083');
    await page.click('#prev');await shown('082');
    assert(page.url().endsWith('#case-082'));
    await page.selectOption('#pick','083');await shown('083');
    const loaded=[];
    const recordCase=req=>{if(req.url().includes('/cases/'))loaded.push(req.url().split('/').pop())};
    page.on('request',recordCase);
    await page.reload();await shown('083');
    page.off('request',recordCase);
    assert.deepEqual(loaded,['083.png']);
    const scores=await page.innerText('#rows');
    await page.click('#caseType [data-name=open]');
    await page.click('a[href="#case-316"]');
    await shown('316');
    assert.equal(await page.inputValue('#filter'),'all');
    assert.equal(await page.inputValue('#caseKind'),'all');
    assert.equal(await page.innerText('#rows'),scores);
    await page.selectOption('#filter','fixed');
    await page.click('#summary a[href="#case-083"]');await shown('083');
    async function checkVariable(){
      assert.equal(await page.inputValue('#filter'),'variable');
      assert.equal(await page.inputValue('#caseKind'),'variable');
      assert.equal(await page.innerText('#rows .bestMatch .rate b'),'16%');
      assert.equal(await page.inputValue('#pick'),'083');
    }
    await checkVariable();
    await page.click('nav a[href="#benchmark"]');
    await page.selectOption('#filter','large');await shown('001');
    assert.equal(await page.innerText('#rows .bestMatch .rate b'),'6%');
    await page.goBack();await shown('083');await checkVariable();
    await page.goForward();await shown('001');
    assert.equal(await page.inputValue('#filter'),'large');
    assert.equal(await page.inputValue('#caseKind'),'large');
    assert.equal(await page.innerText('#rows .bestMatch .rate b'),'6%');
    await page.goBack();await shown('083');await checkVariable();
    await page.selectOption('#filter','all');
    await shown('083');
    await page.route('**/cases/084.png',route=>route.abort(),{times:1});
    await page.click('#next');
    await page.waitForSelector('#trial .loading button');
    assert.equal(await page.locator('#trial canvas,#options code').count(),0);
    assert.equal(await page.innerText('#evidence'),'');
    await page.click('#trial .loading button');await shown('084');
    const pending=page.waitForRequest('**/cases/085.png');
    const aborted=page.waitForEvent('requestfailed',{predicate:r=>r.url().endsWith('/085.png')});
    let release;
    const hold=new Promise(resolve=>{release=resolve});
    await page.route('**/cases/085.png',async route=>{await hold;await route.abort()},{times:1});
    await page.click('#next');await pending;
    await page.click('#prev');await shown('084');
    release();await aborted;
    assert.equal(await page.getAttribute('#trial','data-question'),'084');
    await page.click('#prev');await shown('083');
    await page.setViewportSize({width:988,height:830});
    await page.locator('#scores').scrollIntoViewIfNeeded();
    await page.evaluate(()=>document.getElementById('scores').scrollIntoView());
    if(process.argv[2])await page.screenshot({path:process.argv[2]+'/scores.png'});
    await page.goto(base+'#gallery-span');
    await page.waitForSelector('[data-name="span"][aria-pressed=true]');
    await page.waitForFunction(()=>document.querySelector('#observation').textContent.includes('共用'));
    if(process.argv[2])await page.screenshot({path:process.argv[2]+'/span.png'});
    await page.setViewportSize({width:1280,height:900});
    const update=async fn=>{
      await page.evaluate(()=>{window.last=document.querySelector('#examples canvas')});
      await fn();
      await page.waitForFunction(()=>document.querySelector('#examples canvas')&&window.last!==document.querySelector('#examples canvas'));
    };
    for(const scene of ['chat','span','digits','ticket','gradient']){
      await update(()=>page.click('[data-name="'+scene+'"]'));
      for(const b of [8,16,24]){
        await update(()=>page.selectOption('#step',String(b)));
        const snap=()=>page.locator('#examples canvas').evaluateAll(cs=>cs.map(c=>c.toDataURL()));
        const orig=await snap();
        await update(()=>page.click('#galleryShuffle'));
        const changed=await snap();
        for(const i of [0,1,3])assert(orig[i]===changed[i]);
        for(const i of [2,4,5])assert(orig[i]!==changed[i]);
        await update(()=>page.click('#galleryShuffle'));
        await update(()=>page.click('#galleryShuffle'));
        assert.deepEqual(await snap(),orig);
      }
    }
    await update(()=>page.click('#focus'));
    await page.setViewportSize({width:390,height:844});
    await page.click('#examples .card[data-key=omosaic]');
    const canvasSize=selector=>page.locator(selector+' canvas').evaluate(c=>[c.width,c.getBoundingClientRect().width]);
    const tile=await canvasSize('#examples [data-key=omosaic]');
    const zoomed=await canvasSize('#view');
    assert.equal(tile[0],zoomed[0]);
    assert(zoomed[1]>tile[1]);
    assert.equal(await page.innerText('#zoomFit'),'100%');
    assert(await page.locator('#view').evaluate(v=>v.scrollWidth<=v.clientWidth+1&&v.scrollHeight<=v.clientHeight+1));
    await page.click('#zoomIn');
    assert((await canvasSize('#view'))[1]>zoomed[1]);
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.innerText('#which'),'原图');
    assert.equal(await page.innerText('#zoomFit'),'150%');
    await page.click('#zoomOut');
    await page.click('#zoomFit');
    assert.equal(await page.innerText('#zoomFit'),'100%');
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:1280,height:900});
    await page.click('nav [href="#inspect"]');
    await page.waitForSelector('#trial canvas');
    await page.click('#about');await page.click('#info .close');
    for(const kind of ['regular','horizontal','vertical','jpeg70','fixed','variable','large','all']){
      await page.selectOption('#filter',kind);
      assert.equal(await page.locator('#rows tr').count(),5);
      const rates=(await page.locator('#rows .rate b').allTextContents()).map(parseFloat);
      assert.deepEqual(rates,[...rates].sort((a,b)=>a-b),kind);
      assert.equal(await page.locator('#pick option').count(),kind=='all'?360:kind=='regular'?300:60);
      const prior=await page.inputValue('#pick');
      await page.click('#next');
      assert.notEqual(await page.inputValue('#pick'),prior);
      await page.click('#prev');assert.equal(await page.inputValue('#pick'),prior);
    }
    await page.selectOption('#caseKind','variable');
    assert.equal(await page.inputValue('#filter'),'variable');
    for(const [type,count] of [['open',10],['choice',50],['all',60]]){
      await page.click('#caseType [data-name="'+type+'"]');
      const options=await page.locator('#pick option').allTextContents();
      assert.equal(options.length,count);
      assert(options.every(s=>s.includes('变宽气泡')));
      await page.selectOption('#pick',{index:0});
      await page.click('#prev');
      assert.equal(await page.locator('#position').innerText(),count+' / '+count);
      await page.click('#next');
      assert.equal(await page.locator('#position').innerText(),'1 / '+count);
    }
    await page.selectOption('#caseKind','all');
    for(const width of [1117,850,390,320]){
      await page.setViewportSize({width,height:888});
      let prior;
      for(const id of ['063','014','001','083']){
        await page.selectOption('#pick',id);
        await page.waitForFunction(id=>document.querySelector('#trial').dataset.question===id,id);
        await page.evaluate(()=>document.querySelector('#inspect').scrollIntoView());
        const layout=await page.evaluate(()=>{
          const rect=el=>el.getBoundingClientRect();
          const center=el=>{const r=rect(el);return [r.x+r.width/2,r.y+r.height/2]};
          for(const btn of document.querySelectorAll('.pager button')){
            const mid=center(btn.querySelector('svg'));
            if(center(btn).some((v,i)=>Math.abs(v-mid[i])>0.1))throw Error('off-center icon');
          }
          if(document.body.scrollWidth>innerWidth)throw Error('overflow');
          return ['#prev','#next','#trial','#trial .frame','footer'].map(sel=>{
            const r=rect(document.querySelector(sel));return [r.x,r.y,r.height];
          });
        });
        if(prior)assert.deepEqual(layout,prior,'Unstable layout '+width+'px '+id);
        prior=layout;
        if(process.argv[2]&&id==='063')await page.screenshot({path:process.argv[2]+'/questions'+width+'.png'});
      }
    }
    console.log('Errors',errors);assert.deepEqual(errors,[]);
    console.log('Five scenes, sizes, variants, filters, dialogs, paging and responsive layout passed.');
  }catch(error){
    await diagnose?.(error);
    throw error;
  }finally{await browser.close()}
})();
