// Capture network evidence without intercepting requests or disabling the cache.
module.exports=function networkDiagnostics(page){
  const pending=new Map(),failures=[],responses=[];
  const path=r=>new URL(r.url()).pathname;
  const elapsed=r=>Date.now()-pending.get(r);
  page.on('request',r=>{
    if(/^https?:/.test(r.url()))pending.set(r,Date.now());
  });
  page.on('response',response=>{
    const status=response.status();
    if(status>=400)failures.push([status===429?'Rate limited':'HTTP error',status,path(response)]);
  });
  page.on('requestfailed',r=>{
    if(!pending.delete(r))return;
    failures.push(['Network failure or cancellation',r.failure()?.errorText,path(r)]);
  });
  page.on('requestfinished',r=>{
    if(!pending.has(r))return;
    responses.push([path(r),elapsed(r)]);
    pending.delete(r);
  });
  return async error=>{
    const state=await page.evaluate(()=>({
      ready:document.readyState,selected:document.querySelector('#pick')?.value,
      rendered:document.querySelector('#trial')?.dataset.question,
      loading:[...document.querySelectorAll('.loading')].map(el=>el.textContent)
    })).catch(()=>null);
    console.error(error.name==='TimeoutError'?'Browser wait timed out':'Browser check failed',{
      state,failures:failures.slice(-8),pendingMs:[...pending.keys()].map(r=>[path(r),elapsed(r)]).slice(-10),
      recentResponsesMs:responses.slice(-6)
    });
  };
};
