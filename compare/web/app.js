'use strict';
(()=>{
const base='compare/web/';
const $=id=>document.getElementById(id);
const icons={
  refresh:'<path d="M20 11a8 8 0 0 0-14-4L4 9m0-5v5h5m-5 4a8 8 0 0 0 14 4l2-2m0 5v-5h-5"/>',
  prev:'<path d="M15 6l-6 6 6 6"/>',
  next:'<path d="M9 6l6 6-6 6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.3"/>',
  focus:'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="4"/>',
  mix:'<path d="M3 6h2c6 0 7 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5q2-3 5-3h2m-3-3 3 3-3 3"/>',
  expand:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>'
};
const icon=key=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[key]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const {t}=uiLanguage;
let algos,names,observations,kinds;
function labels(){
  algos=[
    ['source',t('Original','原图'),t('Unmasked','未经处理')],
    ['classic',t('Classic','传统马赛克'),t('Average of each tile','每格取原图均色')],
    ['screenwide','Screenwide',t('Random tones by zone','分区取色，随机混合深浅')],
    ['sealpixel','Sealpixel',t('Colors from outside','从框外取色，按位置调整亮度')],
    ['omasnap','Omasnap',t('Up to six local colors','整框提取最多六色，随机铺格')],
    ['omosaic','OMosaic',t('Blended backgrounds','区分底色，混合背景交界')]
  ];
  names={chat:t('Chat','聊天记录'),span:t('Bubbles','跨气泡'),digits:t('6 digits','六位数字'),ticket:t('Ticket','登机牌'),gradient:t('Gradient','渐变底色')};
  observations={
    chat:t('Compare the name and booking reference. Sealpixel nearly disappears on white, while Omasnap produces darker tiles.','留意姓名和编号两处的明暗差异。Sealpixel 在白底上接近留白，Omasnap 的深色块对比更强。'),
    span:t('One region crosses two bubbles. Look for green spilling onto the white background and check whether the boundary survives.','两个气泡共用一个选区。对照绿色气泡的边缘，观察绿色是否扩散到下方白底，以及原来的分界是否还在。'),
    digits:t('Look at the gaps between digits. Classic preserves some stroke locations. The other methods generate new tiles.','留意数字之间的空隙。传统马赛克会保留一部分笔画分布，其他四种方法会重新生成色块。'),
    ticket:t('The name and booking reference are masked separately. Compare the density and contrast of the tiles against white.','姓名和预订编号分别打码。白底上可以直接比较几种算法的色块密度和深浅。'),
    gradient:t('Follow the background from left to right. Does the gradient continue across the masked region?','对照选区左右两端的底色。这里可以看出渐变能否连续穿过马赛克。')
  };
  kinds={all:t('All scenes','全部场景'),regular:t('Regular text','常规字号'),horizontal:t('Horizontal','横向渐变'),vertical:t('Vertical','纵向渐变'),jpeg70:'JPEG 70',fixed:t('Fixed bubble','定宽气泡'),variable:t('Variable bubble','变宽气泡'),large:t('Large text','超大字')};
}
labels();
const get=async url=>{const r=await fetch(base+url);if(!r.ok)throw Error(url);return r.json()};
async function image(url,low=false){const img=new Image();if(low)img.fetchPriority='low';img.src=base+url;await img.decode();return img}
const data=typeof comparisonSummary==='undefined'?{widthHits:[]}:comparisonSummary;
const narrow=matchMedia('(max-width:760px)');
const compactPicker=matchMedia('(max-width:410px)');
let crops,mode='chat',pattern=0,focused=narrow.matches,current=[],zoomIndex=0;
let focusChosen=false;
let caseType='all';
const serial={examples:0,trial:0};
function tabs(el,items,onChange){
  el.innerHTML=items.map(([key,label])=>'<button data-name="'+key+'">'+label+'</button>').join('');
  el.querySelectorAll('button').forEach(btn=>btn.onclick=()=>onChange(btn.dataset.name));
}
function mark(el,name){
  el.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.name===String(name))));
}
function cropBounds([x,y,w,h]){
  const width=Math.min(1100,Math.max(w+92,(h+68)*1.88)),height=Math.round(width/1.88);
  return [Math.max(0,Math.min(Math.round(x+(w-width)/2),1100-width)),Math.max(0,Math.min(Math.round(y+(h-height)/2),640-height)),Math.ceil(width),height];
}
function answerCaption(q,i){
  const [value,guess]=q.picks[i-1]||[q.answer,false];
  const ok=value===q.answer;
  const result=value==null?t('Skipped','弃答'):(guess?t('Guess · ','猜测 · '):'')+(ok?t('Hit','命中'):t('Miss','未中'));
  return '<b>'+(value??'—')+'</b>'+(i?'<small class="'+(value==null?'':ok?'hit':'miss')+'">'+result+'</small>':t('Answer','正确答案'));
}
function grid(id,src,patch,region,q){
  const isDemo=id==='examples';
  const canvases=[];
  const cards=algos.map(([key,name,note],i)=>{
    const card=document.createElement('button');
    card.className='card';card.dataset.key=key;
    const label=i===5?' <small>0.4.0</small>':'';
    const caption=q?answerCaption(q,i):note;
    card.innerHTML='<span class="bar">'+name+label+icon('expand')+'</span><span class="frame"></span><span class="caption">'+caption+'</span>';
    const frame=card.querySelector('.frame');
    if(!src){
      // Reserve the real card sizes before the gallery comes into view.
      if(isDemo)frame.style.aspectRatio=focused?'1.88':'1100/640';
      else card.querySelector('.caption').textContent='';
      card.disabled=true;
      return card;
    }
    const canvas=document.createElement('canvas');
    canvas.width=src.width;canvas.height=isDemo?src.height:src.height/6;
    const ctx=canvas.getContext('2d');
    if(isDemo){
      ctx.drawImage(src,0,0);
      if(i){
        const [x,y,w,h]=region;
        ctx.drawImage(patch,0,h*i,w,h,x,y,w,h);
      }
    }else ctx.drawImage(src,0,-i*canvas.height);
    let tile=canvas;
    if(isDemo&&focused){
      const [x,y,w,h]=cropBounds(region);
      tile=document.createElement('canvas');tile.width=w;tile.height=h;
      tile.getContext('2d').drawImage(canvas,-x,-y);
    }
    if(isDemo)frame.style.aspectRatio=tile.width+'/'+tile.height;
    canvases.push(tile);
    frame.append(tile);
    card.onclick=()=>{
      current=canvases;
      zoom(i);
      $('zoom').showModal();
      resizeView(1);
    };
    return card;
  });
  $(id).replaceChildren(...cards);
}
function statusMessage(element,en,zh,retry){
  element.dataset.enMessage=en;
  element.dataset.zhMessage=zh;
  element.textContent=t(en,zh);
  if(retry){
    const button=document.createElement('button');
    button.textContent=t('Retry','重试');
    button.onclick=retry;
    element.append(button);
  }
}
async function loadGrid(id,urls,retry){
  const container=$(id),n=++serial[id];
  const status=document.createElement('div');
  status.className='loading';
  status.setAttribute('role','status');
  const message=document.createElement('span');
  statusMessage(message,'Loading images…','正在加载图片…');
  status.append(message);
  // Reserve the previous height during paging without showing stale answers.
  if(container.offsetHeight)status.style.height=container.offsetHeight+'px';
  container.replaceChildren(status);
  try{
    const requests=urls.map(url=>id==='trial'?caseImage(url):image(url));
    if(id==='examples'&&!crops){
      requests.push(get('demos/crops.json').then(value=>{crops=value}));
    }
    const images=await Promise.all(requests);
    return n===serial[id]?images:null;
  }catch{
    if(n===serial[id])statusMessage(message,'Images unavailable','图片加载失败',retry);
    return null;
  }
}
function reflectFocus(){
  $('focus').setAttribute('aria-pressed',String(focused));
  $('focus').querySelector('b').textContent=focused?t('Full image','查看全图'):t('Focus','聚焦选区');
}
let galleryImages;
function drawGallery(){
  if(galleryImages)grid('examples',galleryImages[0],galleryImages[1],crops[mode]);
  else if(!galleryStarted)grid('examples',null);
}
async function demo(){
  mark($('scenes'),mode);
  $('observation').textContent=observations[mode];
  galleryImages=null;
  const images=await loadGrid('examples',['demos/'+mode+'-full.png','demos/'+mode+'-'+$('step').value+'-'+pattern+'.png'],demo);
  if(!images)return;
  galleryImages=images;
  drawGallery();
}
let scale=1,focusX=.5,focusY=.5;
const view=$('view');
function centerView(){
  view.scrollLeft=focusX*view.scrollWidth-view.clientWidth/2;
  view.scrollTop=focusY*view.scrollHeight-view.clientHeight/2;
}
view.addEventListener('scroll',()=>{
  if(!$('zoom').open)return;
  focusX=(view.scrollLeft+view.clientWidth/2)/view.scrollWidth;
  focusY=(view.scrollTop+view.clientHeight/2)/view.scrollHeight;
});
new ResizeObserver(()=>{
  if($('zoom').open)centerView();
}).observe(view);
function resizeView(value){
  scale=Math.max(1,Math.min(4,value));
  if(scale===1)focusX=focusY=.5;
  view.style.setProperty('--scale',scale);
  $('zoomFit').textContent=scale*100+'%';
  $('zoomOut').disabled=scale===1;
  $('zoomIn').disabled=scale===4;
  centerView();
}
function zoom(i){
  zoomIndex=(i+6)%6;
  $('which').textContent=algos[zoomIndex][1];
  mark($('switch'),zoomIndex);
  const canvas=current[zoomIndex];
  // Redraw in place so comparing methods never replaces the panned viewport.
  const copy=view.firstElementChild||view.appendChild(document.createElement('canvas'));
  if(copy.width!==canvas.width)copy.width=canvas.width;
  if(copy.height!==canvas.height)copy.height=canvas.height;
  copy.getContext('2d').drawImage(canvas,0,0);
  view.style.setProperty('--ratio',canvas.width/canvas.height);
}
function rate(n,d){return +(100*n/d).toFixed(2)+'%'}
// The 704 × 192 selection relative to the cropped proof images in gallery.py.
function changedPixels(before,after){
  const canvas=document.createElement('canvas');
  canvas.width=704;canvas.height=192;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  function pixels(img){
    ctx.drawImage(img,-42,-34);
    return new Uint32Array(ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer);
  }
  const a=pixels(before),b=pixels(after);
  let count=0;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])count++;
  return rate(count,a.length);
}
function initProof(){
  const images=[...document.querySelectorAll('.proof img')];
  const hint=$('proofHint');
  const original=hint.firstChild;
  function failed(retry){
    statusMessage(hint,'Example unavailable.','示例图片加载失败。',retry);
  }
  function retryImages(){
    statusMessage(hint,'Loading example…','正在加载示例图片…');
    reveal();
    Promise.all(images.map(el=>el.decode())).then(()=>{
      delete hint.dataset.enMessage;
      delete hint.dataset.zhMessage;
      hint.replaceChildren(original);
    },()=>failed(retryImages));
  }
  for(const el of images)el.onerror=()=>failed(retryImages);
  function reveal(){
    for(const el of images){
      if(el.dataset.src||el.complete&&!el.naturalWidth){
        el.src=el.dataset.src||el.src;
        el.removeAttribute('data-src');
      }
    }
  }
  const observer=new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting)){reveal();observer.disconnect()}
  },{rootMargin:'280px'});
  observer.observe(document.querySelector('.proof'));
  const buttons=[$('changeText'),$('changePattern')];
  function cycle(button,preview,name){
    let i=0;
    $(button).onclick=async()=>{
      reveal();
      buttons.forEach(b=>b.disabled=true);
      const next=(i+1)%3,previous=$(preview);
      try{
        const [img]=await Promise.all([image('proof/'+name+'-'+next+'.png'),
          ...images.map(el=>el.decode())]);
        const delta=changedPixels(previous,img);
        previous.src=img.src;
        i=next;
        // gallery.py verifies all text/seed pairs before storing identical outputs once.
        if(name==='original'){
          for(const el of document.querySelectorAll('.proofSelection span')){
            el.animate([{opacity:1},{opacity:1,offset:0.45},{opacity:0}],{duration:1200});
          }
          statusMessage(hint,'New name and code. '+delta+' of the original pixels changed in the region. Both masked images changed by 0%.','换了姓名和编号，原图选区内有 '+delta+' 的像素发生变化。Sealpixel 和 OMosaic 的变化比例均为 0%。');
        }else{
          statusMessage(hint,'Same text. OMosaic changed '+delta+' of the masked pixels. Sealpixel changed 0%.','原文没变。OMosaic 选区内有 '+delta+' 的像素发生变化，Sealpixel 的变化比例为 0%。');
        }
      }catch{
        failed(()=>$(button).click());
      }finally{
        buttons.forEach(b=>b.disabled=false);
      }
    };
  }
  cycle('changeText','proofText','original');
  cycle('changePattern','proofPattern','omosaic');
}
function results(k,preferredId=$('pick').value,sync=false){
  $('filter').value=$('caseKind').value=k;
  // Only sort the table. The gallery and answer arrays share the original algorithm order.
  const rows=algos.slice(1).map(([id,name])=>({name,g:data.scores[id][k]}));
  rows.sort(({g:a},{g:b})=>a.correct/a.choice-b.correct/b.choice);
  $('rows').innerHTML=rows.map(({name,g})=>{
    const pct=rate(g.correct,g.choice);
    const passes=g.passCount===g.open?t('All skipped','全部弃答'):t(g.passCount+' skipped','弃答 '+g.passCount+' 题');
    return '<tr'+(name==='OMosaic'?' class="bestMatch"':'')+'><td>'+name+'</td><td class="openScore" data-label="'+t('Free response ↓','无候选还原率 ↓')+'">'+rate(g.restored,g.open)+'<em>'+g.restored+'/'+g.open+' · '+passes+'</em></td>'+
      '<td><div class="rate"><div class="track"><i style="width:'+pct+'"></i></div><b>'+pct+'</b><em>'+g.correct+'/'+g.choice+'</em></div></td>'+
      '<td data-label="'+t('Correct guesses','其中猜中')+'" title="'+t(g.guessed+' marked as guesses','共 '+g.guessed+' 次标记为猜测')+'">'+g.guessHits+'</td><td data-label="'+t('Same pattern ↑','图案不变 ↑')+'">'+rate(g.constant,g.choice)+'<em>'+g.constant+'/'+g.choice+'</em></td></tr>';
  }).join('');
  const g=data.scores.omosaic[k];
  const caption=$('exampleScore');
  caption.textContent=t('For OMosaic, the agent chose correctly on '+g.correct+' of '+g.choice+' questions, including '+g.guessHits+' marked as guesses. ','以 OMosaic 为例，'+g.choice+' 道选择题中答对了 '+g.correct+' 道，其中 '+g.guessHits+' 道标为猜测。');
  caption.append(t('With the seed fixed, all 16 candidates gave identical results on '+g.constant+' questions. ','固定随机种子后，有 '+g.constant+' 道题的 16 个候选生成了完全一样的图案。'));
  const hits=['all','regular','variable'].includes(k)?data.widthHits:[];
  if(hits.length){
    caption.append(t('Bubble width alone identified the answer in ','靠气泡宽度锁定唯一候选的题目有 '));
    hits.forEach((id,i)=>{
      const link=document.createElement('a');
      link.href='#case-'+id;
      link.textContent=t('Q'+id,'第 '+id+' 题');
      caption.append(link,i===hits.length-1?t('.','。'):t(' and ','、'));
    });
  }
  if(data.questions)return groupQuestions(preferredId,sync);
}
function questionsFor(k){
  return data.questions.filter(q=>k==='all'||q.kind===k||(k==='regular'&&q.kind!=='large'));
}
function questionLabel(q){
  const kind=compactPicker.matches?kinds[q.kind].replace(/ bubble$/,''):kinds[q.kind];
  return t('Q'+q.id+' · ','第 '+q.id+' 题 · ')+kind;
}
compactPicker.addEventListener('change',()=>{
  for(const option of $('pick').options)option.text=questionLabel(data.questions[Number(option.value)-1]);
});
function groupQuestions(preferredId=$('pick').value,sync=true){
  const group=questionsFor($('caseKind').value);
  const counts={all:group.length,choice:group.filter(q=>q.options).length};
  counts.open=counts.all-counts.choice;
  for(const btn of $('caseType').children)btn.querySelector('span').textContent=counts[btn.dataset.name];
  mark($('caseType'),caseType);
  const choices=group.filter(q=>caseType==='all'||caseType===(q.options?'choice':'open'));
  $('pick').replaceChildren(...choices.map(q=>new Option(questionLabel(q),q.id)));
  if(choices.some(q=>q.id===preferredId))$('pick').value=preferredId;
  return question(sync);
}
async function question(sync=false){
  const list=$('pick');
  $('position').textContent=(list.selectedIndex+1)+' / '+list.length;
  const q=data.questions[Number(list.value)-1];
  if(sync)history.replaceState(null,'','#case-'+q.id);
  $('question').textContent=kinds[q.kind]+'　·　'+q.block+' px　·　'+(q.options?t('1 of 16','十六选一'):t('Free response','无候选'))+(['fixed','variable'].includes(q.kind)?t(' · Green bubble','　·　看绿色气泡'):'');
  clearTimeout(prefetchTimer);
  if($('trial').dataset.question===q.id){
    // Keep the rendered images in place when only labels or filters change.
    $('trial').querySelectorAll('.card').forEach((card,i)=>{
      card.querySelector('.bar').firstChild.data=algos[i][1];
      card.querySelector('.caption').innerHTML=answerCaption(q,i);
    });
  }else{
    delete $('trial').dataset.question;
    $('options').replaceChildren();
    $('evidence').textContent='';
    const images=await loadGrid('trial',['cases/'+q.id+'.png'],()=>question());
    if(!images)return;
    grid('trial',images[0],null,null,q);
    $('trial').dataset.question=q.id;
  }
  if(!navigator.connection?.saveData&&!/2g/.test(navigator.connection?.effectiveType)){
    prefetchTimer=setTimeout(()=>{
      const rect=$('trial').getBoundingClientRect();
      if(document.hidden||rect.bottom<=document.querySelector('header').offsetHeight||rect.top>=innerHeight)return;
      for(const offset of [-1,1]){
        const neighbor=list.options[(list.selectedIndex+offset+list.length)%list.length];
        caseImage('cases/'+neighbor.value+'.png',true).catch(()=>{});
      }
    },650);
  }
  $('options').innerHTML=(q.options||[]).map(v=>'<code class="'+(v===q.answer?'right':'')+'">'+v+'</code>').join('');
  $('evidence').textContent=q.options?t('Distinct patterns for the 16 candidates. Fewer patterns make the options harder to distinguish. One pattern counts toward the last column above. ','本题换成 16 个候选后，出现了多少种不同图案？越少越难区分，只有 1 种就计入上表最后一列。　')+q.picks.map((p,i)=>algos[i+1][1]+' '+p[2]+t('',' 种')).join('　·　'):t('The agent may write the full text without choices or skip the question.','无候选题由 Agent 直接写出完整原文，也可以弃答。');
}
// Keep decoded images separate from requests that can still be cancelled.
const recent=new Map(),pendingCases=new Map();
let prefetchTimer,lastSelection=-Infinity;
async function fetchCase(path,signal,low,delay){
  // Let a burst of selections settle without delaying an isolated click.
  if(delay)await new Promise(resolve=>setTimeout(resolve,60));
  if(signal.aborted)throw signal.reason;
  const response=await fetch(base+path,{signal,priority:low?'low':'high'});
  if(!response.ok)throw Error('HTTP '+response.status+' '+path);
  const url=URL.createObjectURL(await response.blob());
  try{
    const img=new Image();
    img.src=url;
    await img.decode();
    if(signal.aborted)throw signal.reason;
    recent.set(path,img);
    if(recent.size>3)recent.delete(recent.keys().next().value);
    return img;
  }finally{URL.revokeObjectURL(url)}
}
function caseImage(path,low=false){
  const now=performance.now(),rapid=now-lastSelection<100;
  if(!low){
    lastSelection=now;
    for(const [key,entry] of pendingCases){
      if(key===path)continue;
      pendingCases.delete(key);
      entry.controller.abort();
    }
  }
  const cached=recent.get(path);
  if(cached){
    recent.delete(path);
    recent.set(path,cached);
    return Promise.resolve(cached);
  }
  const existing=pendingCases.get(path);
  if(existing)return existing.request;
  const controller=new AbortController();
  const request=fetchCase(path,controller.signal,low,!low&&rapid).finally(()=>{
    if(pendingCases.get(path)?.controller===controller)pendingCases.delete(path);
  });
  pendingCases.set(path,{controller,request});
  return request;
}
function exportScores(){
  const lines=[t('Scene,Method,Free responses,Exact matches,Skipped,1 of 16 questions,Hits,Accuracy,Guesses,Correct guesses,Identical patterns,Identical rate','场景,算法,无候选题数,完整还原,弃答,十六选一题数,命中,命中率,标为猜测,其中猜中,图案不变题数,图案不变比例')];
  for(const [kind,label] of Object.entries(kinds)){
    for(const [key,name] of algos.slice(1)){
      const g=data.scores[key][kind];
      lines.push([label,name,g.open,g.restored,g.passCount,g.choice,g.correct,rate(g.correct,g.choice),
        g.guessed,g.guessHits,g.constant,rate(g.constant,g.choice)].join(','));
    }
  }
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download='omosaic-0.4.0-five-methods.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
// Watch the actual grids. A section's trailing padding can still be behind the
// sticky header after a navigation jump to the following section.
const panelObserver=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue;
    if(target.id==='examples'&&!galleryStarted)showGallery();
    if(target.id==='trial'&&!questionNavigation)showQuestions();
    if(target.id==='benchmark')loadScores();
  }
},{rootMargin:'-88px 0px 200px 0px'});
let galleryStarted=false,questionsRequest;
// The full report also carries the scores. Only fetch it early if the small
// summary script failed and the user actually reaches the benchmark.
function report(){
  return questionsRequest??=get('results.json').catch(error=>{
    questionsRequest=null;
    throw error;
  });
}
function restoreScores({scores,widthHits}){
  if(data.scores)return;
  data.scores=scores;
  data.widthHits=widthHits||[];
  $('scoreStatus').hidden=true;
  $('exportScores').disabled=$('filter').disabled=false;
  results(history.state?.scene||$('filter').value);
}
async function loadScores(){
  panelObserver.unobserve($('benchmark'));
  if(data.scores)return;
  const status=$('scoreStatus');
  status.hidden=false;
  statusMessage(status,'Loading results…','正在加载盲测结果…');
  try{
    restoreScores(await report());
  }catch{
    statusMessage(status,'Results unavailable.','盲测结果加载失败。',loadScores);
  }
}
function showGallery(scene){
  panelObserver.unobserve($('examples'));
  if(galleryStarted&&(!scene||scene===mode))return;
  galleryStarted=true;
  if(scene)mode=scene;
  $('gallery').querySelectorAll('button,select').forEach(el=>el.disabled=false);
  demo();
  for(const img of $('scenes').querySelectorAll('img[data-src]')){
    img.fetchPriority='low';
    img.src=img.dataset.src;
    img.removeAttribute('data-src');
  }
}
let questionNavigation=0;
async function showQuestions(target){
  panelObserver.unobserve($('trial'));
  const token=++questionNavigation;
  if(!data.questions){
    const output=$('trial');
    output.setAttribute('aria-busy','true');
    // IDs in the unfiltered dataset start at 001. Reuse the same in-flight
    // request when the question metadata arrives.
    const initial=target||($('caseKind').value==='all'?'001':null);
    const totals=data.scores?.omosaic.all;
    if(initial&&totals&&Number(initial)>=1&&Number(initial)<=totals.open+totals.choice){
      caseImage('cases/'+initial+'.png').catch(()=>{});
    }
    try{
      const payload=await report();
      if(token!==questionNavigation)return;
      restoreScores(payload);
      data.questions=payload.questions;
      $('inspect').querySelectorAll('button,select').forEach(el=>el.disabled=false);
    }catch{
      if(token!==questionNavigation)return;
      const retry=document.createElement('button');
      if(location.protocol==='file:')statusMessage(retry,'Open this page via the local HTTP server','请通过本地 HTTP 服务打开页面');
      else statusMessage(retry,'Load failed. Retry','加载失败，点击重试');
      retry.onclick=()=>showQuestions(target);
      output.replaceChildren(retry);
      return;
    }finally{
      if(token===questionNavigation)output.removeAttribute('aria-busy');
    }
  }
  const q=target&&data.questions.find(item=>item.id===target);
  if(q){
    if(caseType!=='all'&&caseType!==(q.options?'choice':'open'))caseType='all';
    if(!questionsFor($('caseKind').value).includes(q))return results(q.kind,q.id);
  }
  if(!$('pick').value||(q&&$('pick').value!==q.id))groupQuestions(q?.id,false);
}
function navigate(){
  const anchor=location.hash.slice(1);
  const scene=anchor.replace(/^gallery-/,'');
  const caseId=/^case-([0-9]{3})$/.exec(anchor)?.[1];
  const saved=history.state?.scene;
  if(data.scores&&Object.hasOwn(kinds,saved)&&saved!==$('filter').value)results(saved);
  // Unprefixed chat, digits and ticket links still belong to the editor.
  if(anchor==='gallery'||((anchor.startsWith('gallery-')||['span','gradient'].includes(anchor))&&Object.hasOwn(names,scene))){
    showGallery(anchor==='gallery'?null:scene);
    $('gallery').scrollIntoView();
  }else if(anchor==='inspect'||caseId){
    showQuestions(caseId);
    $('inspect').scrollIntoView();
  }
}
function move(step){
  const list=$('pick');
  list.selectedIndex=(list.selectedIndex+step+list.length)%list.length;
  question(true);
}
function init(){
  $('exportScores').onclick=exportScores;
  tabs($('scenes'),Object.entries(names).map(([key,s])=>[key,'<img data-src="'+base+'demos/'+key+'.png" alt="">'+s]),v=>{
    mode=v;history.replaceState(null,'','#gallery-'+mode);demo();
  });
  mark($('scenes'),mode);
  $('observation').textContent=observations[mode];
  for(const [section,gridId] of [['gallery','examples'],['inspect','trial']]){
    grid(gridId,null);
    $(section).querySelectorAll('button,select').forEach(el=>el.disabled=true);
  }
  tabs($('switch'),algos.map(([,name],i)=>[i,name]),s=>zoom(+s));
  $('zoomOut').onclick=()=>resizeView(scale-.5);
  $('zoomIn').onclick=()=>resizeView(scale+.5);
  $('zoomFit').onclick=()=>resizeView(1);
  $('zoom').onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();zoom(zoomIndex+(e.key==='ArrowRight'?1:-1));
    }
  };
  $('about').onclick=()=>$('info').showModal();
  document.querySelectorAll('.comparison dialog').forEach(d=>{
    d.querySelector('.close').onclick=()=>d.close();
    d.addEventListener('click',e=>{
      const b=d.getBoundingClientRect();
      if(e.target===d&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))d.close();
    });
  });
  reflectFocus();
  narrow.addEventListener('change',()=>{
    if(focusChosen)return;
    focused=narrow.matches;
    reflectFocus();
    drawGallery();
  });
  $('focus').onclick=()=>{
    focusChosen=true;
    focused=!focused;
    reflectFocus();
    drawGallery();
  };
  $('step').onchange=demo;
  $('galleryShuffle').onclick=()=>{pattern=(pattern+1)%3;demo()};
  for(const select of [$('filter'),$('caseKind')]){
    select.replaceChildren(...Object.entries(kinds).map(([id,name])=>new Option(name,id)));
    select.onchange=()=>{
      const sync=select===$('caseKind')||location.hash.startsWith('#case-');
      if(!sync)history.replaceState({scene:select.value},'');
      return results(select.value,$('pick').value,sync);
    };
  }
  for(const btn of $('caseType').children)btn.onclick=()=>{
    caseType=btn.dataset.name;
    groupQuestions();
  };
  $('pick').onchange=()=>question(true);
  $('prev').onclick=()=>move(-1);
  $('next').onclick=()=>move(1);
  if(data.scores)results('all');
  else{
    $('exportScores').disabled=$('filter').disabled=true;
    $('scoreStatus').hidden=false;
    statusMessage($('scoreStatus'),'Loading results…','正在加载盲测结果…');
    panelObserver.observe($('benchmark'));
  }
  document.addEventListener('omosaic-language',()=>{
    labels();
    // Translate live feedback without restarting downloads or losing a retry action.
    for(const el of document.querySelectorAll('[data-en-message]')){
      el.firstChild.data=t(el.dataset.enMessage,el.dataset.zhMessage);
      const retry=el.querySelector('button');
      if(retry)retry.textContent=t('Retry','重试');
    }
    reflectFocus();
    for(const el of $('scenes').children)el.lastChild.data=names[el.dataset.name];
    $('observation').textContent=observations[mode];
    for(const [i,el] of [...$('switch').children].entries())el.textContent=algos[i][1];
    for(const [i,card] of [...$('examples').querySelectorAll('.card')].entries()){
      card.querySelector('.bar').firstChild.data=algos[i][1];
      card.querySelector('.caption').textContent=algos[i][2];
    }
    for(const el of [$('filter'),$('caseKind')]){
      for(const opt of el.options)opt.textContent=kinds[opt.value];
    }
    if(!data.questions&&$('trial').querySelector('.card'))grid('trial',null);
    if(data.scores)results($('filter').value);
  });
  // Install lazy observers after the full layout and initial anchor are in place.
  // Otherwise a cold deep link can intersect the previous section during reflow.
  const anchor=location.hash.slice(1);
  if(['summary','gallery','benchmark','scores','inspect','docs'].includes(anchor))$(anchor).scrollIntoView();
  navigate();
  initProof();
  if(!galleryStarted)panelObserver.observe($('examples'));
  if(!questionNavigation)panelObserver.observe($('trial'));
  window.addEventListener('hashchange',navigate);
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href^="#case-"]');
    if(link&&location.hash===link.hash&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
      e.preventDefault();navigate();
    }
  });
}
const style=$('comparisonStyle');
if(style.sheet)init();
else{
  style.addEventListener('load',init,{once:true});
  style.addEventListener('error',init,{once:true});
}
})();
