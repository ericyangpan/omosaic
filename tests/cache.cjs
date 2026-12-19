// Run against a built site served by Wrangler. Keep the browser cache enabled.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const networkDiagnostics=require('./network.cjs');
const base=process.env.OMOSAIC_URL||'http://127.0.0.1:8745/';

(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const diagnose=networkDiagnostics(page);
  try{
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    const assets=new Map(),failures=[];
    page.on('response',r=>{
      const path=new URL(r.url()).pathname;
      if(r.status()>=400)failures.push([path,r.status()]);
      if(path.startsWith('/assets/'))assets.set(path,r.headers()['cache-control']);
    });
    const response=await page.goto(base+'#inspect');
    await page.waitForSelector('#trial[data-question="001"]');
    assert.doesNotMatch(response.headers()['cache-control']||'',/immutable/);
    const icon=await page.locator('link[rel="icon"]').evaluate(el=>el.href);
    const paths=await page.evaluate(()=>[...document.querySelectorAll('script[src],link[rel="stylesheet"],link[rel="icon"]')]
      .map(el=>new URL(el.src||el.href).pathname));
    for(const path of paths){
      assert.match(path,/^\/assets\/[0-9a-f]{16}-/);
      assert.match(assets.get(path)||'',/max-age=31536000, immutable/,path);
    }
    assert.equal(await page.getAttribute('header .get','href'),'packages/javascript/omosaic.js');
    const iconRequests=new Set();
    cdp.on('Network.requestWillBeSent',e=>{
      if(e.request.url===icon)iconRequests.add(e.requestId);
    });
    cdp.on('Network.requestServedFromCache',e=>iconRequests.delete(e.requestId));
    cdp.on('Network.responseReceived',e=>{
      if(e.response.fromDiskCache)iconRequests.delete(e.requestId);
    });
    for(const scene of ['regular','horizontal','vertical','jpeg70','fixed','variable','large','all']){
      await page.selectOption('#filter',scene);
      await page.click('#next');
      await page.click('#prev');
    }
    const start=Date.now();
    await page.selectOption('#pick','083');
    await page.waitForFunction(()=>document.querySelector('#trial').dataset.question==='083');
    const elapsed=Date.now()-start;
    assert.equal(new URL(page.url()).hash,'#case-083');
    assert.deepEqual(failures,[]);
    assert.equal(iconRequests.size,0,'Favicon fetched again while switching questions');
    console.log('Versioned assets cached. No favicon downloads during paging. Q083 rendered in '+elapsed+' ms.');
  }catch(error){
    await diagnose(error);
    throw error;
  }finally{await browser.close()}
})();
