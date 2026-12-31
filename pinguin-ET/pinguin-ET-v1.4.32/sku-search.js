// MYKYTA — Native SKU list search in quick search and Aside, independent of V6.
(() => {
  'use strict';
  const scopes = '[data-id="eHeaderAfter"],[data-id="eASide"]';
  const header = '[data-id="eHeaderAfter"]';
  const inputs = 'input:not([type]),input[type=text],input[type=search]';
  const selects = 'select:not([multiple])';
  const has = (s,v) => Array.from(s.options).some(o => o.value === v);
  const label = s => /^(?:(?:пошук|поиск|search)\s*(?:(?:по|за|by)\s+)?)?(?:артикул[а-яіїєґ]*|sku|code)[\s:]*$/iu.test((s||'').trim());
  const field = s => /^(?:code|(?:a\[)?filter\]?\[code\])$/i.test(s||'');
  const names = e => [e.getAttribute('name'),e.getAttribute('data-name')].filter(Boolean);
  const touched = new WeakSet(), restored = new WeakSet();
  const normalizeList = value => value.split(',').map(v=>v.trim()).filter(Boolean).join(',');
  function operatorOf(input,scope) {
    const exact = Array.from(scope.querySelectorAll(selects)).find(s =>
      names(input).some(n => names(s).includes('spec-'+n)) ||
      names(input).some(field) && names(s).some(n=>n==='spec-code'));
    if(exact) return exact;
    for(let node=input;node&&node!==scope;node=node.parentElement){
      const prev=node.previousElementSibling;
      if(prev?.matches(selects))return prev;
      if(prev?.matches('label,span,div')&&!prev.querySelector('input,button,a')&&prev.querySelectorAll(selects).length===1)return prev.querySelector(selects);
      if(node.parentElement?.querySelectorAll(inputs).length!==1)break;
    }
    return null;
  }
  function isSku(input,scope) {
    if(input.disabled||input.readOnly)return false;
    if(names(input).some(field)||label(input.placeholder)||label(input.getAttribute('aria-label')))return true;
    if(scope.matches(header))return false;
    // The Aside input may have no placeholder. Inspect only its own field block.
    for(let row=input.parentElement;row&&row!==scope;row=row.parentElement){
      if(row.querySelectorAll(inputs).length!==1)break;
      if(Array.from(row.querySelectorAll('label,.header,legend')).some(e=>label(e.textContent)))return true;
      const text=Array.from(row.childNodes).filter(n=>n.nodeType===3||n.nodeType===1&&!n.matches('input,select,button')&&!n.querySelector('input,select,button')).map(n=>n.textContent).join(' ');
      if(label(text))return true;
    }
    return false;
  }
  function pairs(scope){
    return Array.from(scope.querySelectorAll(inputs)).filter(i=>isSku(i,scope)).map(input=>({input,op:operatorOf(input,scope)})).filter(({op})=>op&&!op.disabled&&has(op,'*-*|')&&has(op,'=|'));
  }
  function activeList(input,scope){
    // Use the live applied-filter chip first, because Etalon can reload via AJAX.
    const bar=document.querySelector(header);
    const source=bar?.querySelector('.applyFilter,[data-action="apply-filter"]')||bar?.closest('header')?.querySelector('.applyFilter,[data-action="apply-filter"]');
    if(source){
      for(const node of source.children){
        const name=(node.querySelector('.name')?.textContent||'').trim();
        const value=(node.querySelector('.value')?.textContent||'').trim();
        const raw=(node.textContent||'').trim();
        const match=raw.match(/^Артикул\s*:?\s+IN\s*[:|]?\s+(.+)$/iu);
        if((label(name)&&/^IN(?:\s|\|)/i.test(value))||match){
          const list=match?.[1]||value.replace(/^IN[\s|:]+/i,'');
          return scope.matches(header)||input.value&&normalizeList(input.value)===normalizeList(list);
        }
      }
      if(source.children.length)return false;
    }
    try{
      const path=location.pathname.split('/p/run/')[1]||'';
      const filter=new URLSearchParams(path||location.search).get('a[filter][code]')||'';
      return filter.startsWith('IN|')&&!!input.value&&normalizeList(input.value)===normalizeList(filter.slice(3));
    }catch{return false;}
  }
  function enhance(){
    for(const scope of document.querySelectorAll(scopes)){
      const donor=Array.from(scope.querySelectorAll(selects)).find(s=>has(s,'=|')&&has(s,'IN|')&&has(s,'>|')&&has(s,'<|'));
      for(const {input,op} of pairs(scope)){
        if(!has(op,'IN|')){
          const old=op.value;
          const original=donor&&Array.from(donor.options).find(o=>o.value==='IN|');
          const option=original?original.cloneNode(true):document.createElement('option');
          option.removeAttribute('id');option.removeAttribute('selected');
          option.value='IN|';option.textContent='IN';option.title='Список через кому';
          option.defaultSelected=false;option.selected=false;op.append(option);op.value=old;
        }
        if(!restored.has(op)&&!touched.has(op)&&activeList(input,scope)){
          op.value='IN|';restored.add(op);
          globalThis.PGETListbox?.refresh(op);
        }
      }
    }
  }
  function onChange(event){
    const t=event.target;
    if(t instanceof HTMLSelectElement){
      if(event.isTrusted||t.value!=='IN|')touched.add(t);
      return;
    }
    if(!(t instanceof HTMLInputElement))return;
    const scope=t.closest(scopes);
    if(!scope||!isSku(t,scope))return;
    if(event.type==='keydown'&&(event.key!=='Enter'||event.isComposing))return;
    if(operatorOf(t,scope)?.value==='IN|')t.value=normalizeList(t.value);
  }
  function beforeApply(event){
    const target=event.target;
    if(!(target instanceof Element))return;
    const scope=target.closest('[data-id="eASide"]');
    if(!scope||!target.closest('button,input[type=submit],[data-action]'))return;
    for(const {input,op} of pairs(scope))if(op.value==='IN|')input.value=normalizeList(input.value);
  }
  function start(){
    if(!document.documentElement){document.addEventListener('DOMContentLoaded',start,{once:true});return;}
    let pending=false;
    new MutationObserver(records=>{
      if(pending||!records.some(r=>r.target instanceof Element&&(r.target.closest(scopes)||Array.from(r.addedNodes).some(n=>n instanceof Element&&(n.matches(scopes)||n.querySelector(scopes))))))return;
      pending=true;requestAnimationFrame(()=>{pending=false;enhance();});
    }).observe(document.documentElement,{childList:true,subtree:true});
    document.addEventListener('change',onChange,true);
    document.addEventListener('keydown',onChange,true);
    document.addEventListener('click',beforeApply,true);
    document.addEventListener('submit',beforeApply,true);
    window.addEventListener('popstate',enhance);
    enhance();
  }
  start();
})();
