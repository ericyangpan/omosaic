// Run against python3 server.py. Simulate transient failures without taking the server offline.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.OMOSAIC_URL||'http://127.0.0.1:8731/';
(async()=>{
  const browser=process.env.WEBKIT_PATH
    ?await webkit.launch({executablePath:process.env.WEBKIT_PATH})
    :await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({locale:'en-US',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const failFirst=async pattern=>{
      let calls=0;
      await page.route(pattern,route=>++calls===1?route.abort():route.continue());
      return ()=>calls;
    };
    const seal=await failFirst('**/proof/sealpixel-0.png');
    const pattern=await failFirst('**/proof/omosaic-1.png');
    const report=await failFirst('**/compare/web/results.json');
    await page.route(/\/(?:compare\/web\/|assets\/[a-f0-9]+-)summary\.js$/,route=>route.abort());
    await page.goto(base+'#summary');
    await page.tap('#proofHint button');
    await page.waitForFunction(()=>document.querySelector('#proofSeal').naturalWidth>0);
    assert.equal(seal(),2);
    await page.tap('#changePattern');
    await page.waitForSelector('#proofHint button');
    await page.tap('#language');
    assert.equal(await page.innerText('#proofHint button'),'重试');
    await page.tap('#proofHint button');
    await page.waitForFunction(()=>document.querySelector('#proofHint').innerText.includes('52.84%'));
    await page.tap('#language');
    assert.match(await page.innerText('#proofHint'),/Same text.*52.84%/);
    assert.equal(pattern(),2);
    assert.equal(report(),0);
    await page.locator('#gallery').scrollIntoViewIfNeeded();
    await page.waitForSelector('#examples canvas');
    await page.tap('nav [href="#benchmark"]');
    await page.waitForSelector('#scoreStatus button');
    await page.tap('#language');
    assert.equal(await page.innerText('#scoreStatus button'),'重试');
    assert.equal(report(),1);
    await page.tap('#scoreStatus button');
    await page.waitForSelector('#rows .bestMatch');
    assert.equal(await page.innerText('#rows .bestMatch .rate b'),'8.67%');
    assert(await page.isEnabled('#exportScores'));
    await page.tap('#exampleScore a[href="#case-083"]');
    await page.waitForSelector('#trial[data-question="083"]');
    assert.equal(report(),2);
    assert.equal(await page.locator('#trial canvas').count(),6);
    await page.reload();
    await page.waitForSelector('#trial[data-question="083"]');
    assert.equal(await page.locator('#rows tr').count(),5);
    assert.equal(report(),3);
    // Keep one request pending until the reader changes questions.
    await page.evaluate(()=>{
      const original=window.fetch;
      window.fetch=(url,options)=>{
        if(!String(url).endsWith('/cases/120.png'))return original(url,options);
        window.pendingQuestion=options.signal;
        return new Promise((resolve,reject)=>{
          options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true});
        });
      };
    });
    await page.selectOption('#pick','120');
    await page.waitForFunction(()=>window.pendingQuestion);
    await page.selectOption('#pick','083');
    await page.waitForSelector('#trial[data-question="083"]');
    assert(await page.evaluate(()=>window.pendingQuestion.aborted),'Obsolete request still active');
    const cases=[];
    page.on('request',r=>{if(r.url().includes('/cases/'))cases.push(r.url().split('/').pop())});
    await page.evaluate(()=>{
      const pick=document.querySelector('#pick');
      for(const id of ['028','038','048','058','068']){
        pick.value=id;
        pick.dispatchEvent(new Event('change'));
      }
    });
    await page.waitForSelector('#trial[data-question="068"]');
    assert.deepEqual(cases,['068.png']);
    assert.deepEqual(errors,[]);
    console.log('Proof image retries, gallery isolation, score fallback and direct question loading passed.');
  }finally{await browser.close()}
})();
