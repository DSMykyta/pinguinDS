// Batch deactivation of the native article-item oneZeroToggle column.
// UI lives in the existing V6 selection toolbar; each write is delegated to Etalon.
(() => {
 'use strict';
 if (window !== window.top) return;
 const root = document.documentElement;
 const toggleSelector = 'button[data-state][data-href]:is(.la-toggle-on,.la-toggle-off)';
 const requestEvent = 'pget-bulk-disable-request';
 const resultEvent = 'pget-bulk-disable-result';
 const positiveId = value => /^[1-9]\d*$/.test(value || '');
 const rowId = row => row.getAttribute('data-id') || '';
 const make = (tag, text, cls) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (cls) element.className = cls;
  if (tag === 'button') element.type = 'button';
  return element;
 };
 function isProductTable(table) {
  if (!table?.isConnected || !root.hasAttribute('data-pget-shell') ||
      !table.hasAttribute('data-pget-main-table') ||
      root.hasAttribute('data-pget-text-cleanup')) return false;
  const route = new URLSearchParams(location.pathname.split('/p/run/')[1] || location.search);
  const name = table.getAttribute('data-name');
  const config = table.getAttribute('data-config');
  if (name && name !== 'article' || config && config !== 'article-item' ||
      route.has('a[name]') && route.get('a[name]') !== 'article' ||
      route.has('a[config]') && route.get('a[config]') !== 'article-item') return false;
  return name === 'article' && config === 'article-item' ||
    route.get('h') === 'table' && route.get('a[name]') === 'article' && route.get('a[config]') === 'article-item';
 }
 function nativeToggle(button, row) {
  if (button.closest('tr') !== row || !positiveId(rowId(row))) return null;
  let url;
  try { url = new URL(button.getAttribute('data-href'), location.origin); } catch { return null; }
  if (url.origin !== location.origin || !url.pathname.startsWith('/p/run/') || url.search || url.hash) return null;
  const args = new URLSearchParams(url.pathname.slice('/p/run/'.length));
  const field = args.get('a[field]');
  const id = args.get('a[ID]');
  const state = button.getAttribute('data-state');
  if (args.get('h') !== 'exec' || args.get('a[name]') !== 'oneZeroToggle' ||
      args.get('a[table]') !== 'article' || id !== rowId(row) ||
      !/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(field || '') || !['0','1'].includes(state)) return null;
  return {button, row, id, field, state};
 }
 function isCartHeader(header) {
  if (!header) return false;
  const metadata = [header, ...header.querySelectorAll('*')].map(element =>
   ['title','aria-label','data-pg-tooltip','data-pget-native-hint','data-field','data-name','class']
    .map(key => element.getAttribute(key) || '').join(' ')).join(' ');
  // Only consult this when there is more than one native article toggle column.
  return /(?:shopping[-_ ]?cart|cart[-_ ]?(?:plus|arrow|shopping)|\bla-cart\b|кошик|корзин|\bactive\b|активн|активний|активен)/i.test(metadata + ' ' + header.textContent);
 }
 function resolveColumn(headers, rows) {
  const columns = new Map();
  for (const row of rows) {
   for (const button of row.querySelectorAll(toggleSelector)) {
    const target = nativeToggle(button,row);
    const cell = button.closest('td');
    if (!target || !cell || cell.parentElement !== row || cell.cellIndex === 0) continue;
    const key=cell.cellIndex+':'+target.field;
    if (!columns.has(key)) columns.set(key,{index:cell.cellIndex,field:target.field});
   }
  }
  const candidates = [...columns.values()];
  if (candidates.length === 1) return candidates[0];
  const cart = candidates.filter(candidate => isCartHeader(headers[candidate.index]));
  return cart.length === 1 ? cart[0] : null;
 }
 const available = target => !!target && target.button.isConnected &&
   !target.button.matches(':disabled,[aria-disabled=true],.disabled,.displayNone,[hidden]') &&
   !target.button.closest('[inert],[hidden],.displayNone') && target.button.getClientRects().length > 0;
 function targetFor(row, field, index) {
  const list = [...row.querySelectorAll(toggleSelector)]
   .map(button => nativeToggle(button, row)).filter(target => target?.field === field &&
    (index === undefined || target.button.closest('td')?.cellIndex === index));
  return list.length === 1 ? list[0] : null;
 }
 function planFor(table, headers, rows, selected) {
  if (!isProductTable(table) || selected.length < 2) return null;
  const column = resolveColumn(headers, rows);
  if (!column) return null;
  const entries = selected.map(({row,box}) => {
   const target = targetFor(row, column.field, column.index);
   const status = !target || !positiveId(rowId(row)) ? 'unavailable' :
    target.state === '0' ? 'off' : available(target) ? 'pending' : 'unavailable';
   return {id:rowId(row), row, box, status, message:status==='unavailable'?'Штатний тумблер недоступний.':''};
  });
  const ids = entries.map(entry=>entry.id).filter(positiveId);
  if (new Set(ids).size !== ids.length) return null;
  return {table, url:location.href, field:column.field, entries};
 }
 function askNative(target) {
  return new Promise(resolve => {
   let done = false;
   const finish = (status, message = '') => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    target.button.removeEventListener(resultEvent, receive);
    resolve({status,message});
   };
   function receive(event) {
    try {
     const result = JSON.parse(event.detail);
     if (result.id !== target.id || result.field !== target.field ||
         !['done','failed','unknown'].includes(result.status)) return;
     finish(result.status, typeof result.message === 'string' ? result.message : '');
    } catch {}
   }
   const timer = setTimeout(() => finish('unknown','Час очікування вичерпано. Оновіть список.'), 20000);
   target.button.addEventListener(resultEvent, receive);
   const sent = target.button.dispatchEvent(new CustomEvent(requestEvent, {
    bubbles:true, cancelable:true, detail:JSON.stringify({id:target.id,field:target.field})
   }));
   if (sent) finish('unknown','Штатний механізм Еталону недоступний.');
  });
 }
 const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
 const dialogStyle = `
 :host{all:initial;color:var(--pget-ink,#242428);font:13px/1.45 var(--pget-font,system-ui,sans-serif)}
 *{box-sizing:border-box}
 dialog{position:fixed;z-index:2147483647;color:inherit;font:inherit;background:var(--pget-surface,#fff);border:1px solid var(--pget-border,#e9e9ec);border-radius:18px;box-shadow:0 18px 60px #0002;width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 32px);padding:24px;margin:auto;overflow:auto}
 dialog::backdrop{background:rgb(0 0 0 / .28)}
 h2{font-size:20px;font-weight:600;letter-spacing:-.02em;line-height:1.25;margin:0 0 10px}
 p{margin:0 0 10px;color:var(--pget-muted,#62626c);line-height:1.5}
 .counts{margin:16px 0;display:grid;gap:7px;padding:12px 14px;border:1px solid var(--pget-border,#e9e9ec);border-radius:12px}
 .metric{display:flex;justify-content:space-between;gap:12px;align-items:center}
 .number{font-variant-numeric:tabular-nums;font-weight:600}
 .progress{display:grid;gap:6px;margin:16px 0}
 progress{width:100%;height:8px;border:0;border-radius:999px;overflow:hidden;appearance:none;accent-color:var(--pget-accent,#17465d)}
 progress::-webkit-progress-bar{background:var(--pget-hover,#eee)}
 progress::-webkit-progress-value{background:var(--pget-accent,#17465d);border-radius:999px;transition:width .15s}
 .progress-caption{font-variant-numeric:tabular-nums;color:var(--pget-muted,#62626c);font-size:12px}
 .errors{max-height:120px;overflow:auto;margin:10px 0 0;padding:0 0 0 18px;color:var(--pget-muted,#62626c);overflow-wrap:anywhere}
 .errors li+li{margin-top:4px}
 .actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:20px}
 /* V6 shared button.css: 40px base, 10px radius, secondary + primary tones.
    Primary hover preserves its filled surface and contrasting label. */
 button.pg-button{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;font:600 13px/1.25 var(--pget-font,system-ui,sans-serif);min-height:40px;padding:9px 16px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--pget-ink,#242428);white-space:nowrap;transition:background-color 150ms ease,border-color 150ms ease,color 150ms ease,filter 150ms ease}
 button.pg-button--secondary{background:var(--pget-selected,#f4f4f5);border-color:var(--pget-border,#e9e9ec);color:var(--pget-ink,#242428)}
 button.pg-button--secondary:hover:not(:disabled){background:var(--pget-hover,#f1f1f2)}
 button.pg-button--primary,button.pg-button--primary:hover:not(:disabled){background:var(--pget-accent,#113855);border-color:transparent;color:var(--pget-on-accent,#fff)}
 button.pg-button--primary:hover:not(:disabled){filter:brightness(1.1)}
 button:disabled{opacity:.5;cursor:not-allowed}
 button:focus-visible{outline:2px solid var(--pget-focus,#245677);outline-offset:2px}
 [hidden]{display:none!important}
 @media(prefers-reduced-motion:reduce){*{transition:none!important}}
 `;
 function create() {
  const button = make('button','Вимкнути','bulk-disable');
  button.hidden = true;
  button.setAttribute('aria-haspopup','dialog');
  let current = null, latest = null, operation = null, running = false, stopping = false;
  const overlay = make('div');
  overlay.id = 'pget-bulk-disable-dialog';
  const shadow = overlay.attachShadow({mode:'open'});
  const css = make('style',dialogStyle);
  const dialog = make('dialog');
  dialog.setAttribute('aria-labelledby','pget-bulk-title');
  dialog.setAttribute('aria-describedby','pget-bulk-detail');
  const title = make('h2'); title.id='pget-bulk-title';
  const detail = make('p'); detail.id='pget-bulk-detail';
  const counts = make('div','','counts');
  const progressBox = make('div','','progress');
  const progress = make('progress');
  const progressCaption = make('div','','progress-caption'); progressCaption.setAttribute('role','status');
  progressBox.append(progress,progressCaption);
  const errors = make('ul','','errors');
  const actions = make('div','','actions');
  const cancel = make('button','Скасувати','pg-button pg-button--secondary'), confirm = make('button','Вимкнути','pg-button pg-button--primary');
  actions.append(cancel,confirm);
  dialog.append(title,detail,counts,progressBox,errors,actions);
  shadow.append(css,dialog);
  root.append(overlay);
  const metric = (label, value) => {
   const row = make('div','','metric');
   row.append(make('span',label),make('span',String(value),'number'));
   return row;
  };
  function countsOf() {
   const entries = operation.entries;
   return Object.fromEntries(['pending','off','done','failed','unknown','unavailable','skipped'].map(status =>
    [status, entries.filter(entry => entry.status === status).length]));
  }
  function render(stage) {
   const total = operation.entries.length;
   const n = countsOf();
   const pending = n.pending;
   const completed = operation.totalActive - pending;
   const inProgress = stage === 'running';
   title.textContent = stage === 'confirm' ? 'Вимкнути вибрані товари?' : inProgress ? 'Вимкнення товарів' : 'Результат вимкнення';
   detail.textContent = stage === 'confirm' ? 'Буде вимкнено активність вибраних товарів у Еталоні. Уже вимкнені товари залишаться без змін.' :
    inProgress ? 'Еталон обробляє товари по черзі. Можна зупинити решту запитів.' :
    n.unknown ? 'Стан частини товарів не підтверджено. Оновіть список перед повторною дією.' :
    stopping ? 'Операцію зупинено. Уже виконані зміни збережено.' :
    (n.failed || n.unavailable || n.skipped) ? 'Частину товарів не вимкнено. Перевірте результати нижче.' : 'Вибрані товари вимкнено.';
   const values = [['Вибрано',total],stage==='confirm'?['Буде вимкнено',pending]:['Вимкнено',n.done],['Уже вимкнено',n.off]];
   if (n.unavailable) values.push(['Недоступні',n.unavailable]);
   if (n.failed) values.push(['Помилки',n.failed]);
   if (n.unknown) values.push(['Не підтверджено',n.unknown]);
   if (n.skipped) values.push(['Не оброблено',n.skipped]);
   counts.replaceChildren(...values.map(([label,value])=>metric(label,value)));
   progressBox.hidden = stage !== 'running';
   button.setAttribute('aria-busy',String(inProgress));
   if (inProgress) {
    progress.max = Math.max(1, operation.totalActive); progress.value = completed;
    progressCaption.textContent = stopping ? 'Зупинка після поточного запиту…' : `Оброблено ${completed} з ${operation.totalActive}`;
   }
   const problems = operation.entries.filter(entry=>['failed','unknown','unavailable','skipped'].includes(entry.status) && entry.message);
   errors.hidden = problems.length === 0;
   errors.replaceChildren(...problems.map(entry=>make('li',(entry.id?'ID '+entry.id+': ':'')+entry.message)));
   cancel.textContent = stage === 'confirm' ? 'Скасувати' : inProgress ? 'Зупинити' : 'Закрити';
   cancel.disabled = inProgress && stopping;
   confirm.hidden = stage !== 'confirm';
   confirm.textContent = `Вимкнути (${pending})`;
   confirm.disabled = pending === 0;
   button.textContent = inProgress ? `Вимкнення ${completed}/${operation.totalActive}` : 'Вимкнути';
  }
  function stillCurrent() {
   return operation && isProductTable(operation.table) && location.href === operation.url &&
    document.querySelector('[data-pget-main-table]') === operation.table;
  }
  function revalidate(entry) {
   if (!stillCurrent()) return null;
   const matching = [...operation.table.tBodies].flatMap(body=>[...body.rows]).filter(row=>rowId(row)===entry.id);
   if (matching.length !== 1) return null;
   const row = matching[0];
   // Re-resolve by ID, never by row number or stale DOM position.
   const boxes = [...(row.cells[0]?.querySelectorAll('input[type=checkbox]') || [])]
    .filter(box=>box.closest('tr')===row && !box.disabled);
   if (boxes.length !== 1 || !boxes[0].checked) return null;
   return targetFor(row, operation.field);
  }
  async function start() {
   if (running || !operation || !stillCurrent()) return;
   running = true; stopping = false;
   operation.totalActive = operation.entries.filter(entry=>entry.status==='pending').length;
   render('running');
   cancel.focus();
   try {
    for (const entry of operation.entries) {
     if (entry.status !== 'pending') continue;
     if (stopping || !stillCurrent()) {
      entry.status='skipped'; continue;
     }
     const target = revalidate(entry);
     if (target?.state === '0') {
      entry.status='off';
     } else if (!available(target)) {
      entry.status='unavailable'; entry.message='Тумблер або вибраний рядок більше недоступний.';
     } else {
      const result = await askNative(target);
      entry.status=result.status;
      entry.message=result.message.slice(0,250);
      if (result.status==='unknown') stopping=true;
     }
     render('running');
     if (!stopping) await wait(80);
    }
   } catch {
    stopping=true;
   } finally {
    for (const entry of operation.entries) if (entry.status==='pending') entry.status='skipped';
    running=false;
    render('result');
    cancel.focus();
    updateButton();
   }
  }
  function updateButton() {
   button.hidden = !current && !running;
   button.disabled = running || !current?.entries.some(entry=>entry.status==='pending');
   if (!running) button.textContent='Вимкнути';
   button.title = current && !current.entries.some(entry=>entry.status==='pending') ?
    'Серед вибраних немає доступних активних товарів' : 'Вимкнути активні вибрані товари';
  }
  button.addEventListener('click',()=>{
   if (dialog.open || running || !current || button.disabled || !latest) return;
   // Read selection again, even if a native selection change has not yet
   // reached the toolbar's next animation frame.
   const selectedNow=latest.rows.flatMap(row=>{
    const boxes=[...(row.cells[0]?.querySelectorAll('input[type=checkbox]')||[])]
      .filter(box=>box.closest('tr')===row&&box.isConnected&&!box.disabled);
    return boxes.length===1&&boxes[0].checked?[{row,box:boxes[0]}]:[];
   });
   const live=planFor(latest.table,latest.headers,latest.rows,selectedNow);
   if (!live?.entries.some(entry=>entry.status==='pending')) return;
   operation={...live,entries:live.entries.map(entry=>({...entry})),totalActive:0};
   stopping=false;
   render('confirm');
   dialog.showModal();
   cancel.focus();
  });
  confirm.addEventListener('click',start);
  cancel.addEventListener('click',()=>{
   if (running) { stopping=true;render('running'); }
   else dialog.close();
  });
  dialog.addEventListener('cancel',event=>{
   if (running) { event.preventDefault(); stopping=true;render('running'); }
  });
  dialog.addEventListener('close',()=>{ if (!running) { operation=null; if (!button.hidden && !button.disabled) button.focus(); } });
  function sync(table,headers,rows,selected) {
   latest={table,headers,rows};
   current=planFor(table,headers,rows,selected);
   if (operation && !stillCurrent()) {
    if (running) stopping=true;
    else if (dialog.open) dialog.close();
   }
   updateButton();
   return !button.hidden;
  }
  function reset() {
   current=latest=null;
   if (running) stopping=true;
   else if (dialog.open) dialog.close();
   updateButton();
  }
  return {button,sync,reset,get running(){return running;}};
 }
 globalThis.PGETBulkDisable=Object.freeze({create});
})();
