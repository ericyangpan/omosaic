// Run against python3 server.py with Playwright and Chrome.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.OMOSAIC_URL||'http://127.0.0.1:8731/';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    page.setDefaultTimeout(4000);
    const cdp=await page.context().newCDPSession(page);
    const failures=[],requests=[];
    page.on('pageerror',e=>failures.push(e.message));
    page.on('request',r=>requests.push(r.url()));
    const capture=async name=>{
      if(process.argv[2])await page.screenshot({path:process.argv[2]+'/'+name+'.png',scale:'css'});
    };
    const gesture=async points=>{
      for(let j=0;j<=10;j++){
        const touchPoints=points.map(([x,y,dx,dy],id)=>({id,x:x+dx*j/10,y:y+dy*j/10}));
        await cdp.send('Input.dispatchTouchEvent',{type:j?'touchMove':'touchStart',touchPoints});
        await page.waitForTimeout(16);
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await page.waitForTimeout(130);
    };
    const count=()=>page.innerText('#count');
    const box=()=>page.locator('.paper canvas:visible').first().boundingBox();
    await page.goto(base,{waitUntil:'networkidle'});
    await page.tap('.hero [href="#docs"]');
    await page.waitForTimeout(850);
    assert(!requests.some(r=>/cases\/|demos\/|results\.json/.test(r)),requests.join('\n'));
    await page.tap('nav [href="#playground"]');
    const before=await box();
    const start=await page.evaluate(()=>scrollY);
    await gesture([[before.x+130,before.y+145,8,-115]]);
    assert((await page.evaluate(()=>scrollY))>start+50);
    assert.equal(await count(),'2 个选区');
    assert(!await page.isVisible('#mobileEditor'));
    await page.tap('[data-view=classic]');
    await page.tap('#create');await page.waitForSelector('#attach:enabled');
    assert.match(await page.innerText('#testinfo'),/传统马赛克/);
    await page.keyboard.press('Escape');
    await page.tap('.blind .switch button:last-child');
    assert.equal(await page.getAttribute('[data-view=classic]','aria-pressed'),'true');
    await page.tap('[data-view=both]');
    for(const [i,view] of ['classic','synthetic'].entries()){
      await page.locator('.previews canvas').nth(i).tap();
      await page.waitForSelector('#mobileEditor[open]');
      assert.equal(await page.getAttribute('.previews','data-viewing'),view);
      await page.tap('#editDone');
      assert.equal(await page.getAttribute('.previews','data-viewing'),'both');
      assert.equal(await page.getAttribute('.blind .switch button:last-child','aria-pressed'),'true');
    }
    await page.tap('[data-view=synthetic]');
    await page.tap('.previews canvas:visible');
    await page.waitForSelector('#mobileEditor[open]');
    await capture('sample');
    await page.tap('#editDone');
    // Generate a local fixture with the aspect ratio of a phone screenshot.
    const png=await page.evaluate(()=>{
      const canvas=document.createElement('canvas');
      canvas.width=1170;canvas.height=2532;
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#f1f4fd';ctx.fillRect(0,0,1170,2532);
      ctx.font='44px sans-serif';ctx.fillStyle='#123';
      for(let i=0;i<28;i++)ctx.fillText('0123456789 - mobile test '+i,55,105+85*i);
      return canvas.toDataURL().split(',')[1];
    });
    await page.setInputFiles('#file',{name:'portrait.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    await page.waitForSelector('#mobileEditor[open]');
    await capture('upload');
    const initial=await box();
    console.log('Portrait at open',initial);
    assert(initial.width>=350&&initial.width<=390);
    const rotate=async(width,height)=>{
      await page.setViewportSize({width,height});
      await page.waitForFunction(w=>Math.abs(document.querySelector('.paper').getBoundingClientRect().width-w)<1,width-20);
      await page.waitForTimeout(80);
    };
    const center=()=>page.locator('.area:visible').first().evaluate(a=>{
      const rect=a.getBoundingClientRect(),image=a.querySelector('canvas').getBoundingClientRect();
      return (rect.y+rect.height/2-image.y)/image.height;
    });
    await page.locator('.area:visible').evaluate(a=>a.scrollTop=a.scrollHeight);
    await page.waitForTimeout(100);
    const bottom=await center();
    assert(bottom>0.6);
    await rotate(844,390);
    assert(Math.abs(await center()-bottom)<.01);
    await rotate(390,844);
    assert(Math.abs(await center()-bottom)<.01);
    await rotate(844,390);
    await page.tap('#editDone');await page.tap('#openEditor');
    await rotate(390,844);
    assert(Math.abs((await box()).y-initial.y)<1);
    const x=initial.x+40,y=initial.y+100;
    await gesture([[x,y,164,26]]);
    assert.equal(await count(),'1 个选区');
    await gesture([[x+50,y+20,-50,-25],[x+180,y+100,60,30]]);
    assert((await box()).width>initial.width*1.6);
    assert.equal(await count(),'1 个选区');
    await capture('pinch');
    await page.tap('#pan');
    const prior=await box();
    await gesture([[x+120,y+155,-40,-100]]);
    assert((await box()).y<prior.y-65);
    assert.equal(await count(),'1 个选区');
    await page.tap('#selectMode');
    await page.tap('#undo');assert.equal(await count(),'0 个选区');
    await page.tap('#redo');assert.equal(await count(),'1 个选区');
    await page.tap('#palette');await page.waitForSelector('#paletteDialog[open]');
    await page.keyboard.press('Escape');assert(await page.isVisible('#mobileEditor'));
    for(const [width,height] of [[320,640],[430,932],[568,320],[844,390],[390,844]]){
      await page.setViewportSize({width,height});await page.waitForTimeout(100);
      await capture('editor'+width);
      const sizes=await page.evaluate(()=>['#mobileEditor','.tools','.summary','.mobileView','.editHead','.studio'].map(s=>{
        const e=document.querySelector(s);return [s,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight];
      }));
      assert(sizes.every(([,w,h])=>w<=1&&h<=1),width+JSON.stringify(sizes));
    }
    await page.tap('#editDone');
    assert.equal(await count(),'1 个选区');
    assert(await page.isHidden('#mobileEditor'));
    await page.tap('#openEditor');await page.tap('#undo');assert.equal(await count(),'0 个选区');
    await page.keyboard.press('Escape');await page.waitForSelector('#mobileEditor',{state:'hidden'});
    await page.tap('nav [href="#summary"]');
    await page.locator('#gallery').scrollIntoViewIfNeeded();await page.waitForSelector('#examples canvas');
    assert.equal(await page.getAttribute('#focus','aria-pressed'),'true');
    assert(await page.locator('#examples canvas').first().evaluate(c=>c.width<1100));
    await page.tap('nav [href="#inspect"]');await page.waitForSelector('#trial canvas');
    await page.selectOption('#pick','083');await page.waitForSelector('#trial[data-question="083"]');
    await page.evaluate(()=>document.querySelector('#evidence').scrollIntoView({block:'end'}));
    await capture('pager');
    const top=await page.locator('#next').boundingBox();
    assert(top.y>=(await page.locator('header').boundingBox()).height);
    await page.tap('#next');await page.waitForSelector('#trial[data-question="084"]');
    assert.deepEqual(failures,[]);
    console.log('Touch editing, independent blind override, navigation loading and sticky paging passed.');
  }finally{await browser.close()}
})();
