// Exercise real touch targets and view state across phone and tablet breakpoints.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.OMOSAIC_URL||'http://127.0.0.1:8731/';

async function checkLayout(browser,locale){
  const page=await browser.newPage({locale,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  };
  await page.goto(base);
  await page.tap('#openEditor');
  for(const [w,h] of [[320,568],[375,667],[480,320],[521,320],[560,320],[561,320],[568,320],[640,360],[641,360],[667,375],[711,375],[844,390]]){
    await resize(w,h);
    const problems=await page.evaluate(()=>{
      const issues=[];
      for(const e of document.querySelectorAll('#mobileEditor .tools,#mobileEditor .tools>.row,#mobileEditor .mobileView,#mobileEditor .summary')){
        if(e.scrollWidth>e.clientWidth+1)issues.push(e.className+' overflow');
      }
      for(const el of document.querySelectorAll('#mobileEditor .tools button,#editDone,#bigger')){
        const r=el.getBoundingClientRect();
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
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const browser=process.env.WEBKIT_PATH?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):await chromium.launch({channel:'chrome'});
  try{
    for(const locale of ['en-US','zh-CN'])await checkLayout(browser,locale);
    console.log('Touch targets, rotation, gallery focus and question picker passed.');
  }finally{await browser.close()}
})();
