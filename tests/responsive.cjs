// Exercise real touch targets and view state across phone and tablet breakpoints.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const networkDiagnostics=require('./network.cjs');
const base=process.env.OMOSAIC_URL||'http://127.0.0.1:8731/';

async function checkLayout(page,locale){
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  };
  await page.goto(base+'#digits');
  const repo='https://github.com/ericyangpan/omosaic';
  assert.equal(await page.getAttribute('header .repo','href'),repo);
  assert.equal(await page.getAttribute('#docs a[target="_blank"]','href'),repo);
  assert.deepEqual(await page.locator('.repoLinks a').evaluateAll(links=>links.map(a=>a.href)),
    [repo,repo+'/blob/main/LICENSE',repo+'/issues']);
  for(const width of [320,390,760,761,1050,1051,1440]){
    await resize(width,844);
    assert(await page.isVisible('header .repo'));
    assert.equal(await page.isVisible('header .get'),width>1050);
    assert(await page.locator('header .bar').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  }
  await resize(390,844);
  const activeSample=()=>page.getAttribute('[data-sample][aria-pressed=true]','data-sample');
  assert.equal(await activeSample(),'digits');
  await page.tap('[data-sample=ticket]');
  assert.equal(new URL(page.url()).hash,'#ticket');
  await page.reload();
  assert.equal(await activeSample(),'ticket');
  await page.goto(base+'#chat');
  await page.waitForSelector('[data-sample=chat][aria-pressed=true]');
  await page.tap('#openEditor');
  for(const [w,h] of [[320,568],[375,667],[460,320],[480,320],[521,320],[560,320],[561,320],[568,230],[568,320],[640,360],[641,360],[667,260],[667,375],[711,375],[844,280],[844,390]]){
    await resize(w,h);
    const problems=await page.evaluate(()=>{
      const issues=[];
      for(const e of document.querySelectorAll('#mobileEditor .tools,#mobileEditor .tools>.row,#mobileEditor .mobileView,#mobileEditor .summary')){
        if(e.scrollWidth>e.clientWidth+1)issues.push(e.className+' overflow');
      }
      if(document.querySelector('#mobileEditor .area').clientHeight<120)issues.push('canvas too short');
      for(const el of document.querySelectorAll('#mobileEditor :is(.tools,.caption,.mobileView,.zoom) button,#editDone')){
        const r=el.getBoundingClientRect();
        if(!r.width||getComputedStyle(el).visibility==='hidden')continue;
        if(r.left<0||r.right>innerWidth||r.bottom>innerHeight||r.height<44||r.width<44)issues.push(el.id+' bounds');
        if(!el.disabled&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push(el.id+' blocked');
      }
      return issues;
    });
    assert.deepEqual(problems,[],locale+' '+w+'×'+h+' '+problems);
    const button=await page.locator('#clear').boundingBox();
    await page.touchscreen.tap(button.x+button.width/2,button.y+button.height/2);
    await page.waitForFunction(()=>document.querySelector('#count').textContent.startsWith('0'));
    await page.tap('#undo');
    await page.waitForFunction(()=>document.querySelector('#count').textContent.startsWith('2'));
  }
  await resize(820,1180);
  await page.tap('#bigger');
  await page.tap('#bigger');
  await page.tap('#pan');
  const scale=()=>page.innerText('#scale');
  const prior=await scale();
  for(const [w,h] of [[1180,820],[820,1180]]){
    await resize(w,h);
    assert(await page.isVisible('#mobileEditor'));
    assert.equal(await page.getAttribute('#pan','aria-pressed'),'true');
    assert.match(await page.innerText('#count'),/^2/);
  }
  assert.equal(await scale(),prior);
  await page.tap('#editDone');

  await resize(390,844);
  await page.setInputFiles('#file',require('node:path').join(__dirname,'../compare/web/demos/chat-full.png'));
  await page.tap('#editDone');
  assert.equal(new URL(page.url()).hash,'#playground');
  await page.goto(base+'#ticket');
  await page.waitForURL(base+'#playground');
  assert.equal(await page.locator('[data-sample][aria-pressed=true]').count(),0);
  assert.match(await page.innerText('#count'),/^0/);
  await page.locator('#gallery').evaluate(e=>e.scrollIntoView());
  await page.tap('#examples .card:first-child:not(:disabled)');
  const view=page.locator('#view');
  assert.equal(await page.innerText('#zoomFit'),'100%');
  assert(await view.evaluate(v=>v.scrollWidth<=v.clientWidth+1&&v.scrollHeight<=v.clientHeight+1));
  await page.tap('#zoomIn');
  await view.evaluate(v=>v.scrollTo(v.scrollWidth,v.scrollHeight));
  const center=()=>view.evaluate(v=>[(v.scrollLeft+v.clientWidth/2)/v.scrollWidth,(v.scrollTop+v.clientHeight/2)/v.scrollHeight]);
  const before=await center();
  assert(before[0]>.6);
  await page.tap('#switch button:last-child');
  assert.deepEqual(await center(),before);
  await resize(844,390);
  const after=await center();
  assert(after.every((n,i)=>Math.abs(n-before[i])<.01));
  assert(await page.locator('#zoom').evaluate(d=>d.scrollHeight<=d.clientHeight+1));
  await page.tap('#zoom .close');

  await page.tap('nav a[href="#inspect"]');
  await page.waitForSelector('#trial canvas');
  await page.selectOption('#pick','083');
  for(const w of [320,379,390,411]){
    await resize(w,740);
    const fits=await page.locator('#pick').evaluate(el=>{
      const css=getComputedStyle(el),ctx=document.createElement('canvas').getContext('2d');
      ctx.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
      const space=el.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
      return [...el.options].every(o=>ctx.measureText(o.text).width<=space+1);
    });
    assert(fits,locale+' picker at '+w);
    assert.equal(await page.inputValue('#pick'),'083');
  }
  await page.waitForSelector('#trial[data-question="083"] canvas');
  const trial=page.locator('#trial');
  await trial.evaluate(el=>el.scrollIntoView({block:'center'}));
  const initialY=(await trial.boundingBox()).y;
  for(let i=0;i<2;i++){
    // Tap the visible sticky control without scrolling it into view first.
    const language=await page.getAttribute('html','lang');
    const r=await page.locator('#language').boundingBox();
    await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
    await resize(411,740);
    assert.notEqual(await page.getAttribute('html','lang'),language);
    assert.equal(await trial.getAttribute('data-question'),'083');
    assert(Math.abs((await trial.boundingBox()).y-initialY)<3,'question moved after language change');
    assert.equal(await page.getAttribute('nav [aria-current]','href'),'#inspect');
  }
  assert.deepEqual(errors,[]);
}

(async()=>{
  const browser=process.env.WEBKIT_PATH?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({channel:'chrome'});
  try{
    for(const locale of ['en-US','zh-CN']){
      const page=await browser.newPage({locale,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      const diagnose=networkDiagnostics(page);
      try{await checkLayout(page,locale)}
      catch(error){await diagnose(error);throw error}
      finally{await page.close()}
    }
    console.log('Touch targets, rotation, gallery focus and question picker passed.');
  }finally{await browser.close()}
})();
