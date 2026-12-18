'use strict';
const uiLanguage = (() => {
  const key='omosaic.language';
  const supported=['en','zh-Hans'];
  const preferred=()=>/^zh(?:-|$)/i.test(navigator.languages?.[0]||navigator.language)?'zh-Hans':'en';
  let manual;
  try{manual=localStorage.getItem(key)}catch{}
  let language=supported.includes(manual)?manual:preferred();
  const t=(en,zh)=>language==='en'?en:zh;
  const toggle=document.getElementById('language');
  // Capture direct text nodes once. Nested links, icons and form state stay intact.
  const bindings=[];
  for(const el of document.querySelectorAll('[data-zh]')){
    const parts=el.dataset.zh.split('|');
    const nodes=[...el.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE&&/[a-z0-9]/i.test(n.data));
    nodes.forEach((node,i)=>{
      const en=node.data;
      const zh=parts[i];
      if(zh!==undefined)bindings.push(()=>{node.data=t(en,zh)});
    });
  }
  for(const attr of ['title','alt','aria-label','content']){
    for(const el of document.querySelectorAll('[data-zh-'+attr+']')){
      const en=el.getAttribute(attr),zh=el.getAttribute('data-zh-'+attr);
      bindings.push(()=>el.setAttribute(attr,t(en,zh)));
    }
  }
  function apply(){
    document.documentElement.lang=language;
    for(const update of bindings)update();
    const label=toggle.querySelector('span');
    label.lang=t('zh-Hans','en');
    label.textContent=t('中文','EN');
    toggle.title=t('切换至简体中文','Switch to English');
    toggle.setAttribute('aria-label',t('Switch to Simplified Chinese','切换至英文'));
    document.getElementById('agentDocs').href=t('llms.txt','llms.zh-hans.txt');
  }
  function switchTo(next){
    if(language===next)return;
    language=next;
    apply();
    document.dispatchEvent(new Event('omosaic-language'));
  }
  toggle.onclick=()=>{
    manual=t('zh-Hans','en');
    try{localStorage.setItem(key,manual)}catch{}
    switchTo(manual);
  };
  window.addEventListener('languagechange',()=>{if(!supported.includes(manual))switchTo(preferred())});
  apply();
  return {t,get current(){return language}};
})();
