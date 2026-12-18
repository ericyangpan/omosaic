// Run against python3 server.py. Uses only local, fictional images.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const base = process.env.OMOSAIC_URL || 'http://127.0.0.1:8731/';
(async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({locale:'zh-CN',viewport:{width:1280,height:900}});
    page.setDefaultTimeout(6000);
    const errors=[], posts=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.method()==='POST')posts.push(r.url());});
    await page.goto(base);
    const library=await page.request.get(base+'packages/javascript/omosaic.js');
    const tag=library.headers().etag;
    assert(tag);
    const rechecked=await page.request.get(base+'packages/javascript/omosaic.js',{headers:{'If-None-Match':tag}});
    assert.equal(rechecked.status(),304);
    const demo=await page.request.get(base+'compare/web/demos/chat.png');
    assert.match(demo.headers()['cache-control'],/max-age=[1-9]/);
    for(const href of await page.locator('a[href]:not([href^="#"]):not([href^=https])').evaluateAll(links=>links.map(l=>l.getAttribute('href')))){
      const res=await page.request.get(base+href);
      assert.equal(res.status(),200,href);
      assert((await res.body()).equals(fs.readFileSync(path.join(root,href))));
    }
    const click=s=>page.click(s);
    const activeSample=()=>page.getAttribute('#sample [aria-pressed=true]','data-sample');
    assert.equal(await activeSample(),'chat');
    assert.equal(await page.textContent('#count'),'2 个选区');
    assert.equal(await page.locator('#sample button svg[aria-hidden=true]:visible').count(),3);
    const chatSample=await page.locator('.paper canvas').first().evaluate(c=>c.toDataURL());
    await click('[data-sample=ticket]');
    assert.equal(await activeSample(),'ticket');
    assert.notEqual(await page.locator('.paper canvas').first().evaluate(c=>c.toDataURL()),chatSample);
    await page.locator('#sample').getByRole('button',{name:'六位数字',exact:true}).press('Enter');
    assert.equal(await activeSample(),'digits');
    assert.equal(await page.getAttribute('#scenes [aria-pressed=true]','data-name'),'chat');
    assert.equal(await page.textContent('#count'),'1 个选区');
    const scores=require('../compare/study/results/scores.json');
    const methods={classic:'传统马赛克',omosaic:'OMosaic',omasnap:'Omasnap',sealpixel:'Sealpixel',screenwide:'Screenwide'};
    const checkScores=async kind=>{
      const values=await page.locator('#rows tr').evaluateAll(rows=>rows.map(row=>[
        row.cells[0].textContent,row.querySelector('.rate b').textContent,row.querySelector('.openScore').firstChild.textContent,
        row.cells[3].textContent,row.cells[4].firstChild.textContent]));
      const pct=(n,d)=>Number((100*n/d).toFixed(2))+'%';
      const expected=Object.entries(methods).map(([id,name])=>{
        const g=scores[id][kind];
        return [name,pct(g.correct,g.choice),pct(g.restored,g.open),String(g.guessHits),pct(g.constant,g.choice)];
      }).sort((a,b)=>parseFloat(a[1])-parseFloat(b[1]));
      assert.deepEqual(values,expected);
    };
    await checkScores('all');
    await page.selectOption('#filter','regular');await checkScores('regular');
    assert.equal(await page.locator('#trial canvas').count(),0);
    const resultDownload=page.waitForEvent('download');
    await click('#exportScores');
    const download=await resultDownload;
    assert.equal(download.suggestedFilename(),'omosaic-0.4.0-five-methods.csv');
    const csv=fs.readFileSync(await download.path(),'utf8').trim().split(/\r?\n/).slice(1);
    assert.equal(csv.length,40);
    assert(csv.includes('全部场景,OMosaic,60,0,60,300,26,8.67%,298,24,267,89%'));
    const preview=i=>page.locator('.paper canvas').nth(i).evaluate(c=>c.toDataURL());
    const snippet=()=>page.textContent('#snippet');
    assert((await snippet()).includes("palette: 'text'"));
    await click('[data-code=python]');
    assert((await snippet()).includes("palette='text'"));
    await click('[data-code=web]');
    assert(await page.isDisabled('#pan'));
    await click('#bigger');await click('#pan');await click('#selectMode');
    assert.equal(await page.getAttribute('#pan','aria-pressed'),'false');
    await click('#fit');
    await click('#palette');await click('input[value=fixed]');await click('#paletteForm button[type=submit]');
    const original=await preview(0), fixed=await preview(1);
    assert.equal(await page.getAttribute('#lockPattern','aria-pressed'),'false');
    await click('#reroll');
    const next=await preview(0), pattern=await preview(1);
    assert(original!==next && fixed!==pattern);
    await page.keyboard.down('Space');
    assert.equal(await page.locator('.original').count(),2);
    await page.keyboard.up('Space');
    assert(next===await preview(0) && pattern===await preview(1));
    await click('#undo');
    assert(original===await preview(0) && fixed===await preview(1));
    await click('#redo');
    assert(next===await preview(0) && pattern===await preview(1));
    await click('#undo');
    await click('#lockPattern');
    await click('#reroll');
    assert(original!==await preview(0));
    assert(fixed===await preview(1));
    await click('#shuffle');assert(fixed!==await preview(1));
    await click('#count');await click('#regionList button');
    await page.fill('[name=w]','632');await click('#coords button');
    assert((await snippet()).includes('width: 632'));
    await click('#count');await click('#regionList button:last-child');
    assert(await page.isDisabled('#copyCode'));
    await click('#undo');await click('#undo');
    assert((await snippet()).includes('width: 640'));
    await page.locator('#block').press('ArrowRight');
    await page.waitForFunction(()=>document.querySelector('#snippet').textContent.includes('blockSize: 17'));
    // Run the example with an actual canvas and a known seed.
    await page.evaluate(()=>{crypto.getRandomValues=a=>{a.fill(13);return a;};});
    await click('#shuffle');
    await page.hover('#peek');await page.mouse.down();
    const browserCode=await snippet();
    const match=await page.evaluate('(()=>{const canvas=document.querySelector(".original");'+browserCode+
      '\nreturn canvas.toDataURL()===document.querySelectorAll(".paper canvas:not(.original)")[1].toDataURL();})()');
    await page.mouse.up();
    assert(match,'Browser snippet differs from preview');
    await click('[data-code=node]');
    const program=await snippet();
    let bytes;
    const modules={'./omosaic.js':require('../packages/javascript'),'node:fs':{
      readFileSync:()=>Buffer.alloc(1100*640*4),
      writeFileSync:(filename,data)=>{bytes=data.byteLength;}
    }};
    vm.runInNewContext(program,{require:name=>modules[name]});
    assert.equal(bytes,1100*640*4);
    await click('[data-code=python]');
    assert(await page.isVisible('#pythonInstall'));
    assert((await page.textContent('#pythonInstall')).includes(
      path.basename(await page.getAttribute('a[href$=".whl"]','href'))));
    const python=await snippet();
    assert(python.includes('from omosaic import mosaic'));
    assert(python.includes('(230, 320, 640, 116)'));
    assert(python.includes('block_size=17'));
    assert(python.includes("palette={'base':"));
    await click('[data-code=web]');
    assert(await page.isHidden('#pythonInstall'));
    await click('#create');await page.waitForSelector('#attach:enabled');
    assert.equal(posts.length,0);
    assert((await page.inputValue('#prompt')).includes('regionId'));
    await click('#linkTab');await page.waitForSelector('#revoke:visible');
    const url=(await page.inputValue('#prompt')).match(/http:\/\/[^\s]+/)[0];
    assert.equal(posts.length,1);
    const res=await page.request.get(url);
    assert.equal(res.status(),200);
    assert.equal(res.headers()['cache-control'],'no-store');
    assert.equal(res.headers().etag,undefined);
    const pending=page.waitForEvent('download');
    await click('#fileTab');await click('#attach');
    const file=await (await pending).path();
    assert(fs.readFileSync(file).equals(await res.body()));
    await page.keyboard.press('Escape');
    await click('#links');await click('#linkList button');
    await page.waitForSelector('#linkDialog',{state:'hidden'});
    assert.equal((await page.request.get(url)).status(),404);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.locator('#sample svg:visible').count(),3);
    assert(await page.locator('#benchmark').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await page.selectOption('#filter','all');await checkScores('all');
    await click('[data-view=classic]');
    const before=await page.locator('.paper canvas').first().boundingBox();
    await click('[data-view=synthetic]');
    const after=await page.locator('.paper canvas').last().boundingBox();
    assert.equal(before.y,after.y);
    await click('[data-view=both]');
    assert.equal(await page.locator('.paper canvas:visible').count(),2);
    // One box crosses two bubbles and the gutter. The editor uses the cached layout.
    await page.setViewportSize({width:1280,height:900});
    await click('[data-sample=chat]');
    await click('#palette');await click('input[value=text]');await click('#paletteForm button[type=submit]');
    await click('#precise');
    for(const [key,value] of Object.entries({x:348,y:223,w:303,h:130}))
      await page.fill('#coords [name='+key+']',String(value));
    await click('#coords button');
    const gap=()=>page.locator('.paper canvas').nth(1).evaluate(c=>{
      // Exclude the mixed boundary tiles, verify the center of the gap.
      const pixels=c.getContext('2d').getImageData(348,291,303,3).data;
      return pixels.every((v,i)=>v===[238,239,242,255][i%4]);
    });
    assert(await gap());
    const split=await preview(1);
    await click('#palette');await click('input[value=auto]');await click('#paletteForm button[type=submit]');
    assert(!await gap());
    await click('#palette');await click('input[value=text]');await click('#paletteForm button[type=submit]');
    assert.equal(await preview(1),split);
    await page.goto(base+'index.html#ticket-scene');
    assert.equal(await activeSample(),'ticket');
    assert.equal(await page.textContent('#count'),'3 个选区');
    assert((await snippet()).includes('x: 18, y: 62, width: 585, height: 160'));
    assert(await page.locator('.paper canvas').nth(1).evaluate(c=>
      c.getContext('2d').getImageData(18,62,585,160).data.every((v,i)=>i%4!==0||v>60)
    ),'Route should retain the sky gradient without dark ink tiles');
    await click('#lockPattern');
    const route=async()=>{
      await page.hover('#peek');await page.mouse.down();
      assert(await page.evaluate(()=>{
        const previews=[...document.querySelectorAll('.paper canvas:not(.original)')];
        return previews.length===2 && [[603,0,497,310],[0,222,603,88]].every(rect=>{
          const mountain=c=>c.getContext('2d').getImageData(...rect).data;
          const original=mountain(document.querySelector('.original'));
          return previews.every(c=>mountain(c).every((v,i)=>v===original[i]));
        });
      }),'Mountain background should remain unchanged in both previews');
      const crop=await page.locator('.original').first().evaluate(c=>{
        const ctx=c.getContext('2d');
        return [[48,94,207,86],[365,94,232,86],[48,184,543,38]].map(r=>
          ctx.getImageData(...r).data.reduce((a,v)=>Math.imul(a,31)+v|0,0));
      });
      await page.mouse.up();
      return crop;
    };
    const prior=await route();
    await click('#reroll');
    const changed=await route();
    assert(changed.every((v,i)=>v!==prior[i]));
    await click('#undo');assert.deepEqual(await route(),prior);
    await click('#redo');assert.deepEqual(await route(),changed);
    assert.deepEqual(errors,[]);
    console.log('Assets, pan, reroll, edits, generated code, attachment, link management and mobile comparison OK');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
