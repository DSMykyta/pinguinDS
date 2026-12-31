// MAIN world: invoke the real oneZeroToggle once and observe only that native request.
(() => {
 'use strict';
 if (window !== window.top) return;
 const root=document.documentElement;
 const request='pget-bulk-disable-request',result='pget-bulk-disable-result';
 let busy=false;
 const validId=value=>/^[1-9]\d*$/.test(value||'');
 const success=value=>value===true||value===1||value==='1'||value==='true';
 const failure=value=>value===false||value===0||value==='0'||value==='false';
 document.addEventListener(request,event=>{
  const source=event.target;
  if (!(source instanceof HTMLButtonElement) || !source.matches('button[data-state="1"][data-href].la-toggle-on') ||
      !source.isConnected || source.disabled || !root.hasAttribute('data-pget-shell') ||
      root.hasAttribute('data-pget-text-cleanup')) return;
  const table=source.closest('table');
  const row=source.closest('tr');
  if (!table?.hasAttribute('data-pget-main-table') || !row) return;
  const route=new URLSearchParams(location.pathname.split('/p/run/')[1]||location.search);
  const name=table.getAttribute('data-name'),config=table.getAttribute('data-config');
  if (name&&name!=='article'||config&&config!=='article-item'||
      route.has('a[name]')&&route.get('a[name]')!=='article'||
      route.has('a[config]')&&route.get('a[config]')!=='article-item'||
      !(name==='article'&&config==='article-item'||route.get('h')==='table'&&route.get('a[name]')==='article'&&route.get('a[config]')==='article-item')) return;
  let identity,url;
  try { identity=JSON.parse(event.detail); url=new URL(source.getAttribute('data-href'),location.origin); } catch { return; }
  if (!identity||!validId(identity.id)||identity.id!==row.getAttribute('data-id')||
      !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(identity.field||'')||
      url.origin!==location.origin||!url.pathname.startsWith('/p/run/')||url.search||url.hash) return;
  const p=new URLSearchParams(url.pathname.slice('/p/run/'.length));
  if (p.get('h')!=='exec'||p.get('a[name]')!=='oneZeroToggle'||p.get('a[table]')!=='article'||
      p.get('a[ID]')!==identity.id||p.get('a[field]')!==identity.field||
      ![...row.cells[0].querySelectorAll('input[type=checkbox]')].some(box=>box.closest('tr')===row&&box.checked&&!box.disabled)) return;
  event.preventDefault();
  let finished=false,started=0,timer;
  function reply(status,message='') {
   if (finished) return;
   finished=true;clearTimeout(timer);busy=false;
   source.dispatchEvent(new CustomEvent(result,{detail:JSON.stringify({id:identity.id,field:identity.field,status,message})}));
  }
  if (busy) { // Reject without releasing another request's lock.
   source.dispatchEvent(new CustomEvent(result,{detail:JSON.stringify({...identity,status:'unknown',message:'Попередній запит ще виконується.'})}));
   return;
  }
  if (typeof ajax==='undefined'||typeof ajax.start!=='function') { reply('unknown','Штатний механізм AJAX недоступний.');return; }
  busy=true;
  const original=ajax.start;
  const wrapped=function(args,owner,...rest) {
   if (owner!==source) return original.call(this,args,owner,...rest);
   const a=args?.a;
   if (started || args.h!=='exec'||a?.name!=='oneZeroToggle'||a.table!=='article'||
       String(a.ID)!==identity.id||a.field!==identity.field||String(a.state)!=='1') {
    reply('unknown','Невідповідна штатна дія. Запит заблоковано.');
    throw new Error('pget: unexpected batch toggle request');
   }
   started++;
   const pending=original.call(this,args,owner,...rest);
   Promise.resolve(pending).then(raw=>{
    // The native callback (attached during click) applies stateUpdate first.
    queueMicrotask(()=>{
     try {
      const response=typeof raw==='string'?JSON.parse(raw):raw;
      if (success(response?.info?.success)&&String(response.stateUpdate)==='0'&&source.getAttribute('data-state')==='0') {
       reply('done');
      } else if (failure(response?.info?.success)) {
       reply('failed','Еталон відхилив зміну.');
      } else {
       reply('unknown','Еталон не підтвердив вимкнення. Оновіть список.');
      }
     } catch { reply('unknown','Не вдалося перевірити відповідь Еталону.'); }
    });
   },()=>reply('unknown','Мережева помилка. Оновіть список перед повторною дією.'));
   return pending;
  };
  try {
   ajax.start=wrapped;
   if (ajax.start!==wrapped) { reply('unknown','Не вдалося підключити штатний механізм.');return; }
   source.click();
  } catch { reply('unknown','Не вдалося виконати штатну дію.'); }
  finally { if (ajax.start===wrapped) ajax.start=original; }
  if (!started) reply('unknown','Еталон не розпочав запит.');
  else if (!finished) timer=setTimeout(()=>reply('unknown','Час очікування відповіді Еталону вичерпано.'),18000);
 },true);
})();
