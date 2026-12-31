// MAIN world: same Etalon forms, actual native save handlers, no replacement request.
(() => {
  'use strict';
  const policy=globalThis.PGETProductSubstances;
  // Without the policy nothing may be wrapped: native forms post a real request
  // (405) as soon as form.go throws inside their onsubmit handler.
  if(!policy){console.error('pinguin ET: product policy is not loaded, validation is off.');return;}
  const marker='data-pget-banned-invalid', summaryAttr='data-pget-banned-summary';
  const saveSelector='button[data-action$="-save"],button[data-action$="-save-all"],button[data-action$="-save-close"],button[data-action$="-save-close-all"],button[onclick*="saveAllRow"],button[onclick*="saveSection"],button[onclick*="saveClose"],[type="submit"],[data-pget-product-save]';
  const wrapped=new WeakSet();
  function setAttr(node,key,value){
    if(value===null){if(node.hasAttribute(key))node.removeAttribute(key);}
    else if(node.getAttribute(key)!==value)node.setAttribute(key,value);
  }
  function message(violations){
    return 'Збереження заблоковано. Заборонені речовини: '+[...new Set(violations.flatMap(v=>v.hits))].join(', ')+'.';
  }
  function check(root, reveal=false) {
    if(!root || !policy.isProductForm(root))return [];
    const violations=policy.violations(root), active=new Set(violations.map(v=>v.input));
    for(const input of root.querySelectorAll('input['+marker+'],textarea['+marker+']')){
      if(!active.has(input))setAttr(input,marker,null);
    }
    for(const {input,hits} of violations)setAttr(input,marker,hits.join(', '));
    // Mark native form tabs and the existing V6 projected nav entries.
    const header=root.querySelector(':scope > .tabs > .header');
    const body=root.querySelector(':scope > .tabs > .body');
    if(header&&body)[...header.children].forEach((tab,index)=>{
      const invalid=violations.some(v=>body.children[index]?.contains(v.input));
      setAttr(tab,'data-pget-banned-tab',invalid?'':null);
      const nav=root.closest('.pget-row-editor')?.querySelector('.pget-row-editor__nav')?.shadowRoot;
      const proxy=[...(nav?.querySelectorAll('.pg-workspace-layout__nav-item')||[])].find(item=>item.textContent.trim()===tab.textContent.trim());
      if(proxy) {
        setAttr(proxy,'data-pget-banned-tab',invalid?'':null);
        setAttr(proxy,'aria-description',invalid?'Містить заборонені речовини':null);
      }
    });
    const dialog=root.closest('.pget-row-editor');
    const scope=dialog||root;
    // A single visible, live summary; keep text and native fields untouched.
    // Workspace cleanup has its own shadow status; never overlay it.
    let summary=root.querySelector(':scope > ['+summaryAttr+']');
    if(violations.length){
      if(!summary){
        summary=document.createElement('div');summary.setAttribute(summaryAttr,'');
        summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');
        root.prepend(summary);
      }
      const text=message(violations);
      if(summary.textContent!==text)summary.textContent=text;
    }else summary?.remove();
    setAttr(root,'data-pget-product-blocked',violations.length?'':null);
    for(const button of scope.querySelectorAll(saveSelector)){
      if(button.matches('[data-pget-product-save]')||policy.productRoot(button)===root)
        setAttr(button,'data-pget-save-blocked',violations.length?'':null);
    }
    if(reveal&&violations.length){
      const first=violations[0].input;
      const pane=body&&[...body.children].findIndex(child=>child.contains(first));
      if(typeof pane==='number'&&pane>=0&&header?.children[pane]&&!header.children[pane].classList.contains('show')){
        const tab=header.children[pane];
        const nav=dialog?.querySelector('.pget-row-editor__nav')?.shadowRoot;
        const proxy=[...(nav?.querySelectorAll('.pg-workspace-layout__nav-item')||[])].find(item=>item.textContent.trim()===tab.textContent.trim());
        (proxy||tab).click();
      }
      const focus=first.getClientRects().length?first:first.previousElementSibling?.querySelector('.pell-content');
      focus?.focus?.({preventScroll:true});focus?.scrollIntoView?.({block:'nearest',behavior:'instant'});
      // In cleanup mode the shadow status explains the same reason.
      if(!dialog?.hasAttribute('data-pget-cleanup-editor'))globalThis.vNotify?.error?.({text:message(violations),visibleDuration:4500,showClose:true});
    }
    return violations;
  }
  function allow(node){
    // An internal failure must never escape into native search, filter or save code.
    try{
      const root=policy.productRoot(node);
      return !root || check(root,true).length===0;
    }catch(error){console.error('pinguin ET: product validation failed.',error);return true;}
  }
  function wrap(object,key){
    const original=object?.[key]; if(typeof original!=='function'||wrapped.has(original))return;
    const guarded=function(node,...args){if(!allow(node))return false;return original.call(this,node,...args);};
    wrapped.add(guarded);object[key]=guarded;
  }
  function installGuards(){
    // Native definitions verified in the Etalon source. Guard before any native
    // form mutation, loading indicator, request or save-and-close click.
    if(typeof form!=='undefined')wrap(form,'go');
    if(typeof runTools!=='undefined')for(const key of ['saveSection','saveCloseSection','saveSectionRowAddCopy','saveCloseSectionRowAddCopy','saveCloseRowEdit','saveCloseRowAddCopy'])wrap(runTools,key);
    if(typeof shopTools!=='undefined')for(const key of ['saveAllRow','saveAllRowClose'])wrap(shopTools,key);
  }
  let queued=false;
  function scan(){
    queued=false;installGuards();
    for(const node of document.querySelectorAll(policy.formSelector)){
      if(policy.isProductForm(node)&&policy.productRoot(node)===node)check(node);
    }
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(scan);}}
  // Immediate keystrokes + microtask after the native Pell onChange sync.
  function onEdit(event){
    const root=policy.productRoot(event.target);if(!root)return;
    check(root);queueMicrotask(()=>{if(root.isConnected)check(root);});
  }
  document.addEventListener('input',onEdit);
  document.addEventListener('change',onEdit);
  document.addEventListener('focusin',onEdit);
  window.addEventListener('click',event=>{
    const button=event.target?.closest?.(saveSelector);
    if(!button)return;
    const root=policy.productRoot(button)|| (button.hasAttribute('data-pget-product-save')?
      [...(button.closest('.pget-row-editor')?.querySelectorAll(policy.formSelector)||[])].find(policy.isProductForm):null);
    if(root&&check(root,true).length){event.preventDefault();event.stopImmediatePropagation();}
  },true);
  window.addEventListener('submit',event=>{if(!allow(event.target)){event.preventDefault();event.stopImmediatePropagation();}},true);
  new MutationObserver(schedule).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['action','data-href','class','value','disabled','data-name','name']});
  // Covers assignments to .value by Etalon translators and autofill without DOM events.
  setInterval(()=>{if(document.querySelector(policy.formSelector))schedule();},900);
  installGuards();schedule();
  globalThis.PGETProductValidation=Object.freeze({check,allow,message});
})();
