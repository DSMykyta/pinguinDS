// pinguin ET: hide exact price fields only, never remove or disable controls.
(() => {
  'use strict';
  const mark='data-pget-field', hide='data-pget-hidden';
  const controls='input[name],select[name],textarea[name],input[data-name],select[data-name],textarea[data-name]';
  const nameOf=e=>e.getAttribute('name')||e.getAttribute('data-name');
  const byName=n=>['input','select','textarea'].flatMap(t=>[`${t}[name="${CSS.escape(n)}"]`,`${t}[data-name="${CSS.escape(n)}"]`]).join(',');
  const known=new Map(PG_ET_FIELDS.map(f=>[f.id,f]));
  const applied=new WeakMap();
  function mainRoot(b){
    const root=b.parentElement;
    if(!root)return null;
    // Price-only signature: exact sibling field blocks, even if the browser repairs nested forms.
    return ['code','price','offerIDSA','barCode'].every(n=>Array.from(root.children).some(c=>c.matches('.block')&&c.querySelector(':scope > .header')&&Array.from(c.querySelectorAll(controls)).some(e=>nameOf(e)===n)))?root:null;
  }
  function propertyRoot(b){
    const parent=b.parentElement;
    return parent&&Array.from(parent.children).some(e=>e.matches('input[type="hidden"][data-name="table"][value="price"]'))?parent:null;
  }
  function formKey(root){
    const el=root.querySelector(':scope > .block > input[name="ID"]');
    const p=root.querySelector(':scope > input[data-name="parent"]');
    return el?.value||p?.value||root.querySelector(':scope > .toolbar [data-action="info"]')?.textContent||'';
  }
  function find(f,matched){
    if(f.id==='images'){
      for(const el of document.querySelectorAll('[data-action="image-toolbar-reload"]')){
        const b=el.closest('.block'); const root=b&&mainRoot(b);
        if(root&&b.querySelector(':scope > .uploadForm')&&!b.querySelector('.block'))matched.set(b,{f,root});
      }
      return;
    }
    for(const input of document.querySelectorAll(byName(f.names[0]))){
      const b=input.closest('.block');
      if(!b||!b.querySelector(':scope > .header'))continue;
      // State is the only intended parent field: its two clarification controls are known.
      if(f.id!=='pr--2'&&b.querySelector('.block'))continue;
      const names=Array.from(b.querySelectorAll(controls)).map(nameOf);
      if(!names.length||!names.every(n=>f.names.includes(n))||!f.names.every(n=>names.includes(n)))continue;
      const root=f.id==='pr--2|clarification-1'?(b.parentElement?.matches('.block')&&propertyRoot(b.parentElement)):f.id.startsWith('pr-')?propertyRoot(b):mainRoot(b);
      if(root)matched.set(b,{f,root});
    }
  }
  function scan(){
    const matched=new Map();
    for(const f of PG_ET_FIELDS)find(f,matched);
    for(const b of document.querySelectorAll(`[${mark}]`))if(!matched.has(b)){b.removeAttribute(mark);b.removeAttribute(hide);applied.delete(b);}
    for(const [b,{f,root}] of matched){
      const key=formKey(root), old=applied.get(b);
      if(!old||old.id!==f.id||old.root!==root||old.key!==key){
        b.setAttribute(mark,f.id);b.toggleAttribute(hide,f.hidden);applied.set(b,{id:f.id,root,key});
      }
    }
    return matched;
  }
  function start(){
    if(!document.documentElement){document.addEventListener('DOMContentLoaded',start,{once:true});return;}
    let pending = false;
    new MutationObserver(records => {
      const relevant = records.some(record => record.type === 'childList' ||
        (record.attributeName === 'class'
          ? record.target.matches('.block') || /(?:^|\s)block(?:\s|$)/.test(record.oldValue || '')
          : record.target.matches('input,select,textarea')));
      if (!relevant || pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        scan();
      });
    }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['name','data-name','class','value']});
    scan();
  }
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if(sender.id!==chrome.runtime.id||!['pget-status','pget-field'].includes(message?.type))return;
    const matched=scan();
    if(!matched.size)return;
    if(message.type==='pget-field'){
      if(!known.has(message.id)||typeof message.hidden!=='boolean')return;
      for(const [b,{f}] of matched)if(f.id===message.id)b.toggleAttribute(hide,message.hidden);
    }
    const fields=PG_ET_FIELDS.map(f=>{
      const blocks=Array.from(matched).filter(([,m])=>m.f.id===f.id).map(([b])=>b);
      return {id:f.id,found:!!blocks.length,hidden:blocks.length?blocks.every(b=>b.hasAttribute(hide)):f.hidden};
    });
    respond({fields});
  });
  start();
})();
