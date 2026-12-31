// Pinguin ET — product-only text cleanup workspace.
(() => {
  'use strict';
  if (window !== window.top) return;
  const root=document.documentElement, key='pget-text-cleanup', flag='data-pget-text-cleanup', hiddenColumn='data-pget-cleanup-column';
  const clean=value=>String(value??'').replace(/\s+/g,' ').trim();
  const allowed=new Set(['id','name','photo','category','stock']);
  function createProgress(location,send,onChange){
  const valid=id=>typeof id==='string'&&/^[1-9]\d*$/.test(id);
  let scope;
  function reset(){
    const record={url:location.href,ids:new Set()};
    scope=record;
    record.ready=Promise.resolve().then(()=>send({type:'pget-cleanup-progress-get',url:record.url})).then(result=>{
      if(result?.ok&&Array.isArray(result.ids)){
        for(const id of result.ids)if(valid(id))record.ids.add(id);
        if(scope===record)onChange();
      }
    }).catch(()=>{});
    return record;
  }
  function current(){return !scope||scope.url!==location.href?reset():scope;}
  async function confirm(record,id,edited,ok){
    if(record!==current()||!valid(id)||!edited||ok!==true)return false;
    record.ids.add(id);onChange();
    try{
      const result=await send({type:'pget-cleanup-progress-add',url:record.url,id});
      if(result?.ok&&Array.isArray(result.ids)){
        for(const saved of result.ids)if(valid(saved))record.ids.add(saved);
        if(scope===record)onChange();
        return true;
      }
    }catch{}
    return false;
  }
  return {reset,current,confirm};
}
  function createEditTracker(){
  let edited=false;
  return {input(trusted,ready){if(trusted&&ready)edited=true;},paste(text,ready){if(ready&&typeof text==='string'&&text.trim())edited=true;},get edited(){return edited;}};
}
  const progress=createProgress(location,message=>chrome.runtime.sendMessage(message),schedule);
  const doneAttr='data-pget-cleanup-done', ownInert='data-pget-cleanup-inert';
  function recordId(row){
    const id=row?.dataset.id;
    return typeof id==='string'&&/^[1-9]\d*$/.test(id)?id:null;
  }
  function setDone(row,on){
    if(on){
      if(!row.hasAttribute(doneAttr))row.setAttribute(doneAttr,'');
      if(!row.inert){row.setAttribute(ownInert,'');row.inert=true;}
    }else{
      row.removeAttribute(doneAttr);
      if(row.hasAttribute(ownInert)){row.inert=false;row.removeAttribute(ownInert);}
    }
  }
  function syncDone(table){
    const ids=progress.current().ids,done=new Set();
    if(table)for(const body of table.tBodies)for(const row of body.rows){
      // Never lock an open editor, and never treat a detail/form row as a product row.
      if(row.cells.length>1&&ids.has(recordId(row))&&!row.querySelector('dialog[open]'))done.add(row);
    }
    for(const row of document.querySelectorAll('tr['+doneAttr+'],tr['+ownInert+']'))if(!done.has(row))setDone(row,false);
    for(const row of done)setDone(row,true);
  }
  // Inert blocks real interaction and keyboard focus; this also stops any
  // deferred synthetic row-edit click from the native table adapter.
  window.addEventListener('click',event=>{
    if(root.hasAttribute(flag)&&event.composedPath().some(node=>node instanceof Element&&node.matches('tr['+doneAttr+']'))){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  let enabled=false,pending=false;
  // Persist across all Etalon tabs and browser restarts.
  try{
    const stored=localStorage.getItem(key);
    enabled=stored===null?sessionStorage.getItem(key)==='1':stored==='1';
    if(stored===null&&enabled)localStorage.setItem(key,'1');
  }catch{}
  if(enabled&&globalThis.PGETShell&&!globalThis.PGETShell.enabled)globalThis.PGETShell.toggle();
  window.addEventListener('storage',event=>{
    if(event.key!==key&&event.key!==null)return;
    try{enabled=localStorage.getItem(key)==='1';}catch{return;}
    if(enabled&&isProductPage()&&globalThis.PGETShell&&!globalThis.PGETShell.enabled)globalThis.PGETShell.toggle();
    schedule();
  });
  function isProductPage(){
    try{
      const url=new URL(location.href),q=new URLSearchParams(url.pathname.split('/p/run/')[1]||'');
      if(q.get('a[config]'))return q.get('h')==='table'&&q.get('a[name]')==='article'&&q.get('a[config]')==='article-item';
    }catch{}
    return Boolean(document.querySelector('[data-pget-main-table][data-name="article"][data-config="article-item"]'));
  }
  function active(){return enabled&&root.hasAttribute('data-pget-shell')&&isProductPage();}
  function mark(node,value){if(node.hasAttribute(hiddenColumn)!==value)node.toggleAttribute(hiddenColumn,value);}
  function sync(){
    pending=false;
    const on=active();if(root.hasAttribute(flag)!==on)root.toggleAttribute(flag,on);
    const table=on&&document.querySelector('[data-pget-main-table]');
    const header=table?.tHead&&[...table.tHead.rows].findLast(row=>row.querySelector('th'));
    const kinds=header&&[...header.cells].map(c=>c.dataset.pgetProductKind);
    const keep=new Set();
    // Only project columns after the existing V6 product adapter recognizes them.
    if(kinds&&[...allowed].every(k=>kinds.includes(k))){
      for(const row of [...table.rows]){
        if(row.closest('table')!==table||row.cells.length!==kinds.length||[...row.cells].some(c=>c.colSpan!==1))continue;
        for(let i=0;i<kinds.length;i++)if(!allowed.has(kinds[i]))keep.add(row.cells[i]);
      }
      for(const group of table.querySelectorAll(':scope > colgroup')){
        if(group.children.length===kinds.length)[...group.children].forEach((c,i)=>{if(!allowed.has(kinds[i]))keep.add(c);});
      }
    }
    for(const node of document.querySelectorAll('['+hiddenColumn+']'))if(!keep.has(node))mark(node,false);
    for(const node of keep)mark(node,true);
    syncDone(table||null);
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(sync);}}
  function toggle(){
    if(!enabled&&!isProductPage())return false;
    if(document.querySelector('.pget-row-editor[open]'))return enabled;
    enabled=!enabled;
    if(enabled&&globalThis.PGETShell&&!globalThis.PGETShell.enabled)globalThis.PGETShell.toggle();
    try{localStorage.setItem(key,enabled?'1':'0');}catch{}
    sync();return enabled;
  }
  new MutationObserver(records=>{
    if(records.some(r=>r.target===root||!globalThis.PGETRowEditor?.owns(r.target)))schedule();
  }).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-pget-shell','data-pget-main-table','data-pget-product-kind','data-config','data-id','open']});
  window.addEventListener('popstate',()=>{progress.reset();schedule();});document.addEventListener('pget-appearance-change',schedule);
  document.addEventListener('keydown',event=>{
    if(active()&&event.key==='Insert'&&!event.target?.matches?.('textarea,input,[contenteditable=true]')){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  function shouldOpen(form,mode){return mode==='update'&&active()&&form.closest('table')===document.querySelector('[data-pget-main-table]');}
  const description=/^(?:опис|описание|description)$/iu;
  const textLabel=/^(?:текст|text|опис|описание|description)$/iu;
  function paneOf(tab){
    const head=tab?.parentElement;
    const index=head?[...head.children].indexOf(tab):-1;
    return index>=0?head.parentElement?.querySelector(':scope > .body')?.children[index]||null:null;
  }
  function fieldsOf(pane){
    if(!pane)return null;
    function labelOf(block){
      const heading=block.querySelector(':scope > .header');
      if(!heading)return '';
      const copy=heading.cloneNode(true);copy.querySelectorAll('button,a,svg,i,[role="button"]').forEach(node=>node.remove());
      return clean(copy.textContent);
    }
    function pairOf(block){
      const fields=[...block.querySelectorAll('textarea[data-l]')];
      if(fields.length!==2)return null;
      const map=new Map();
      for(const input of fields){
        // Numeric language IDs verified from native Etalon controls.
        const id=input.dataset.l;
        const language=id==='1'?'uk':id==='2'?'ru':null;
        if(!language||map.has(language))return null;
        map.set(language,input);
      }
      return map.size===2?map:null;
    }
    const blocks=[...pane.querySelectorAll('.block')];
    const exact=blocks.filter(block=>textLabel.test(labelOf(block))).map(pairOf).filter(Boolean);
    if(exact.length===1)return exact[0];
    if(exact.length>1)return null;
    // Some article layouts omit the text caption. Accept only a unique pair
    // of native Pell source fields inside the description pane, never other tabs.
    const fallback=blocks.filter(block=>block.querySelector('textarea[data-addon="editor"],.pell-content')).map(pairOf).filter(Boolean);
    const unique=fallback.filter((pair,i)=>fallback.findIndex(other=>other.get('uk')===pair.get('uk')&&other.get('ru')===pair.get('ru'))===i);
    return unique.length===1?unique[0]:null;
  }
  function mount(editor,workspace,title,requestClose,createClose){
    const {dialog,form}=editor;
    const scope=progress.current();
    const row=editor.cell.closest('tr');
    const id=recordId(row)||recordId(editor.opener?.closest('tr'));
    const editTracker=createEditTracker();
    dialog.setAttribute('data-pget-cleanup-editor','');
    const {host,heading,right,fields,pastes,status,validation,save,setPasting,setFieldStats}=globalThis.PGETTextCleanupUI.create(dialog,title,createClose);
    let pair=null,selected=null,saving=false,stopped=false,available=false,reading=null;
    function validate(){
      const errors=[],substances=[];
      const policy=globalThis.PGETProductSubstances;
      for(const [lang,field] of fields){
        const letters=pair?globalThis.PGETTextCleanupUI.wrongLetters(field.value,lang):[];
        const hits=pair?policy.find(field.value,true):[];
        const label=lang==='uk'?'UA':'RU';
        field.setAttribute('aria-invalid',String(letters.length>0||hits.length>0));
        field.toggleAttribute('data-substance-error',hits.length>0);
        if(letters.length)errors.push(label+': '+letters.join(', '));
        if(hits.length)substances.push(label+': '+hits.join(', '));
        field.title=[letters.length?'Неправильна мова: '+letters.join(', '):'',hits.length?'Заборонена речовина: '+hits.join(', '):''].filter(Boolean).join(' · ');
        setFieldStats(lang,(hits.length?'Заборонена речовина: '+hits.join(', ')+' · ':'')+policy.stats(field.value));
        field.disabled=!pair||saving||reading===lang;
        pastes.get(lang).disabled=!pair||saving||Boolean(reading);
      }
      // Use the current cleanup drafts rather than the old hidden native values.
      if(pair){const overrides=new Map([...pair].map(([lang,input])=>[input,fields.get(lang).value]));
        const other=policy.violations(form,overrides).filter(v=>![...pair.values()].includes(v.input));
        if(other.length)substances.push('Інші поля: '+[...new Set(other.flatMap(v=>v.hits))].join(', ')+' (перейдіть до звичайного редактора)');
      }
      save.toggleAttribute('data-language-error',errors.length>0);
      save.toggleAttribute('data-substance-error',substances.length>0);
      save.textContent=saving?'Збереження…':substances.length?'Заборонена речовина':errors.length?'Неправильна мова':'Зберегти';
      const issue=substances.length?'Збереження заблоковано: '+substances.join(' · '):'';
      if(validation.textContent!==issue)validation.textContent=issue;
      save.title=[...substances,...errors].join(' · ');
      save.disabled=saving||Boolean(reading)||!available||errors.length>0||substances.length>0;
      return errors.length===0&&substances.length===0;
    }
    for(const [lang,field] of fields){
      field.addEventListener('input',event=>{
        editTracker.input(event.isTrusted,Boolean(pair&&!saving&&!stopped&&!field.disabled));
        if(!saving&&pair)status.textContent='';
        validate();
      });
      field.addEventListener('paste',event=>{
        if(!event.isTrusted||!pair||saving||stopped||field.disabled)return;
        const value=event.clipboardData?.getData('text/plain')||'';
        queueMicrotask(()=>{if(!event.defaultPrevented&&!stopped&&!saving)editTracker.paste(value,true);});
      });
      const paste=pastes.get(lang);
      paste.addEventListener('click',async()=>{
        if(stopped||saving||reading||!pair)return;
        reading=lang;setPasting(lang,true);validate();
        let inserted=false;
        const started=performance.now();
        try{
          // Read immediately under the user's click gesture.
          const value=await navigator.clipboard.readText();
          if(stopped)return;
          if(!value.trim()){status.textContent='Буфер обміну порожній.';return;}
          field.value=value;
          editTracker.paste(value,true);
          inserted=true;status.textContent='';
        }catch{
          if(!stopped)status.textContent='Не вдалося прочитати буфер обміну. Використайте Ctrl+V.';
        }finally{
          // Keep the existing visual loader visible even for very fast reads.
          if(!stopped){
            const remaining=Math.max(0,320-(performance.now()-started));
            if(remaining)await new Promise(resolve=>setTimeout(resolve,remaining));
          }
          reading=null;
          if(!stopped){
            setPasting(lang,false);validate();
            if(inserted){field.focus();field.setSelectionRange(0,0);field.scrollTop=0;}
          }
        }
      });
    }
    // Scope the save to the same native data form as BOTH language textareas.
    function nativeSave(candidate){
      if(!candidate||!selected)return null;
      const pane=paneOf(selected),inputs=[...candidate.values()];
      const group=inputs[0].closest('[data-type="form"][data-href]');
      if(group&&group!==form&&pane?.contains(group)&&inputs.every(input=>input.closest('[data-type="form"][data-href]')===group)){
        const all=[...group.querySelectorAll('textarea[data-l]')];
        if(all.length!==2||!all.every(input=>inputs.includes(input)))return null;
        const candidates=[...group.querySelectorAll('button[onclick*="saveSection("],button[onclick*="saveCloseSection("],button[data-action$="-save"]')].filter(btn=>btn.closest('[data-type="form"][data-href]')===group);
        const exact=candidates.filter(btn=>/runTools\.(?:saveSection|saveCloseSection)\(/u.test(btn.getAttribute('onclick')||''));
        if(exact.length===1)return exact[0];
        if(candidates.length===1)return candidates[0];
        return null;
      }
      // Some native article forms store descriptions in the main row form.
      // Use the native main submit ONLY if these exact named fields belong to it.
      const args=new URLSearchParams((form.getAttribute('action')||form.getAttribute('data-href')||'').split('/p/run/').at(-1));
      if(args.get('a[name]')!=='rowSave'||args.get('a[action]')!=='update'||args.get('a[table]')!=='article')return null;
      if(!form.matches('form')||!inputs.every(input=>input.form===form&&input.name&&!input.closest('[data-type="form"]:not(form)')))return null;
      return form.querySelector(':scope > .toolbar button[data-action="row-edit-save"][type="submit"]');
    }
    function refresh(){
      if(stopped||!form.isConnected)return;
      const tabs=form.querySelector(':scope > .tabs > .header');
      const tab=[...(tabs?.children||[])].find(node=>description.test(clean(node.textContent)))||editor.sections.find(section=>description.test(clean(section.label)))?.tab;
      if(tab&&selected!==tab){selected=tab;tab.click();return queueMicrotask(refresh);}
      const next=tab&&fieldsOf(paneOf(tab)),source=nativeSave(next);
      if(!pair&&next){
        pair=next;for(const [lang,field] of fields){field.value=pair.get(lang).value;field.disabled=false;}status.textContent='';
      }
      available=Boolean(pair&&source&&[...pair.values()].every(input=>input.isConnected&&!input.disabled&&!input.readOnly)&&!source.disabled&&source.getAttribute('aria-disabled')!=='true');
      validate();
      if(!pair)status.textContent=tab?'Очікування штатних HTML-полів опису…':'Вкладку «Опис» не знайдено.';
      if(pair&&!available&&!saving)status.textContent='Не знайдено однозначну штатну кнопку збереження опису. Запис заблоковано.';
    }
    const watch=new MutationObserver(refresh);
    watch.observe(form,{childList:true,subtree:true,attributes:true,attributeFilter:['class','disabled','readonly','aria-disabled']});
    save.addEventListener('click',()=>{
      if(save.disabled||saving||!pair||!validate())return;
      const current=fieldsOf(paneOf(selected)),source=nativeSave(current);
      if(!source||source.disabled||source.getAttribute('aria-disabled')==='true'||!current||
         [...pair].some(([lang,input])=>current.get(lang)!==input||!input.isConnected||input.disabled||input.readOnly)){
        status.textContent='Форму оновлено. Збереження заблоковано.';save.disabled=true;return;
      }
      const edited=editTracker.edited;
      saving=true;right.disabled=true;status.textContent='Збереження…';validate();
      for(const [lang,input] of pair){input.value=fields.get(lang).value;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
      // MAIN-world bridge delegates to the native section save and observes its own response.
      // A positive server acknowledgement is required before closing.
      const event=new CustomEvent('pget-cleanup-save-request',{bubbles:true,cancelable:true});
      const complete=async(ok,message)=>{
        if(ok&&edited)await progress.confirm(scope,id,edited,ok);
        if(stopped)return;
        saving=false;right.disabled=false;
        if(ok){status.textContent='Збережено';requestClose();}
        else{status.textContent=message||'Еталон не підтвердив збереження.';refresh();}
      };
      const response=e=>{
        try{const data=JSON.parse(e.detail);complete(data.ok===true,data.message);}
        catch{complete(false,'Некоректна відповідь збереження.');}
      };
      source.addEventListener('pget-cleanup-save-result',response,{once:true});
      if(source.dispatchEvent(event)){
        source.removeEventListener('pget-cleanup-save-result',response);
        complete(false,'Міст збереження недоступний. Збереження не виконано.');
      }
    });
    refresh();heading.focus({preventScroll:true});
    return{get saving(){return saving;},destroy(){stopped=true;watch.disconnect();host.remove();dialog.removeAttribute('data-pget-cleanup-editor');schedule();}};
  }
  globalThis.PGETTextCleanup=Object.freeze({get enabled(){return enabled;},get active(){return active();},isProductPage,toggle,shouldOpen,mount});
  sync();
})();
