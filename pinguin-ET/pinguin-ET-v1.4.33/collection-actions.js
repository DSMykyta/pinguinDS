// Collection selection actions and compact image cell. All native actions remain in their original context.
(()=>{
'use strict';if(window!==window.top)return;
const root=document.documentElement, clean=s=>(s||'').replace(/\s+/g,' ').trim();
const actionSel='button,a[href],[data-href],[role=button],[data-action],[onclick]';
const info=e=>[e.title,e.getAttribute('aria-label'),e.getAttribute('data-action'),e.getAttribute('data-href'),e.getAttribute('href'),e.getAttribute('onclick')].filter(Boolean).join(' ');
const copyMatch=e=>/row[\s_-]*copy|rowCopy|копіювати рядок|дублювати рядок/i.test(info(e));
const deleteMatch=e=>/rows[\s_-]*delete|rowsDelete|table[\s_-]*delete|delete[\s_-]*rows|видалити (вибрані|рядки)/i.test(info(e));
const editMatch=e=>/row[\s_-]*edit|rowEdit/i.test(info(e))||e.matches('button.la-edit');
const imageMatch=e=>{let s=info(e);try{s=decodeURIComponent(s);}catch{}return /(?:a\[name\]|name|table)\s*=\s*image(?:[&\s'";]|$)|images?\s*(?:list|edit|manage|show)|(?:зображення|фото)/i.test(s)||e.matches('.la-image,.la-images,.la-picture-o')||!!e.querySelector('.la-image,.la-images,.la-picture-o');};
const marks=['data-pget-hide-row-action','data-pget-hide-photo-action','data-pget-photo-cell','data-pget-photo-thumb','data-pget-photo-empty','data-pget-photo-heading','data-pget-media-cell','data-pget-media-group','data-pget-media-part','data-pget-media-tooltip','data-pget-media-photo-source','data-pget-selection-cell','data-pget-selection-input','data-pget-selected-count'];
const mark=(e,k,v='')=>{if(e&&e.getAttribute(k)!==v)e.setAttribute(k,v);};
const host=document.createElement('div');host.id='pget-selection-actions';host.hidden=true;const sh=host.attachShadow({mode:'open'});const style=document.createElement('style');style.textContent=`:host{all:initial;position:fixed;top:10px;height:40px;z-index:115;pointer-events:none;font:13px/1.4 var(--pget-font,system-ui,sans-serif);color:var(--pget-ink,#242428)}:host([hidden]){display:none!important}*{box-sizing:border-box}.group{display:flex;justify-content:flex-end;align-items:center;gap:5px;height:40px;white-space:nowrap;pointer-events:none;transition:opacity 150ms ease,transform 150ms cubic-bezier(.22,1,.36,1)}.group[aria-hidden=true]{opacity:0;transform:translateY(-8px);visibility:hidden}.group[aria-hidden=false]{animation:enter 150ms cubic-bezier(.2,.7,.2,1) both}@keyframes enter{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}button{pointer-events:auto;cursor:pointer;font:400 13px/1.25 var(--pget-font,system-ui);height:32px;min-width:0;padding:0 12px;border:1px solid var(--pget-border,#e9e9ec);border-radius:9999px;color:var(--pget-ink,#242428);background:var(--pget-surface,#fff);white-space:nowrap;flex:none;transition:background-color 150ms ease}button:hover{background:var(--pget-hover,#f1f1f2)}button:focus-visible{outline:2px solid var(--pget-focus,#245677);outline-offset:2px}button:disabled{opacity:.5;cursor:not-allowed}button:disabled:hover{background:var(--pget-surface,#fff)}button.bulk-disable:not(:disabled){color:var(--pget-accent,#17465d)}button.bulk-disable:hover:not(:disabled){background:var(--pget-accent-soft,#e9f0f5)}.group.floating{background:var(--pget-surface,#fff);border:1px solid var(--pget-border,#e9e9ec);border-radius:9999px;padding:3px 5px;box-shadow:0 4px 18px var(--pget-shadow,#0002);justify-content:center}.count{flex:none}button.danger{color:#b1343b}button.danger:hover{background:#fcecee}button[hidden],span[hidden]{display:none!important}.count{padding-inline:6px;color:var(--pget-muted,#62626c);font-size:12px;font-variant-numeric:tabular-nums}@media(prefers-reduced-motion:reduce){.group{transition:none;animation:none!important}}`;
const group=document.createElement('div');group.className='group';group.setAttribute('role','group');group.setAttribute('aria-label','Дії з вибраними записами');group.setAttribute('aria-hidden','true');const count=document.createElement('span');count.className='count';count.setAttribute('role','status');const duplicate=document.createElement('button'),remove=document.createElement('button');duplicate.type=remove.type='button';duplicate.textContent='Дублювати';remove.textContent='Видалити';remove.className='danger';const bulk=globalThis.PGETBulkDisable.create();group.append(bulk.button,count,duplicate,remove);sh.append(style,group);root.append(host);
let selected=[],nativeDelete=null,currentTable=null,scheduled=false,lastMode='';
function rowCheckbox(row){return [...(row.cells[0]?.querySelectorAll('input[type=checkbox]')||[])].find(e=>e.closest('tr')===row&&!e.disabled);}
function nativeAction(container,predicate){return [...(container?.querySelectorAll(actionSel)||[])].find(e=>predicate(e)&&!e.disabled&&!e.matches('[data-pget-sort-button]'));}
function eligibleRows(table,headers){return [...table.tBodies].flatMap(b=>[...b.rows]).filter(row=>row.cells.length===headers.length&&[...row.cells].every(c=>c.colSpan===1));}
function selection(table,headers,rows){nativeDelete=nativeAction(headers[0],deleteMatch);const checked=rows.map(row=>({row,box:rowCheckbox(row),copy:nativeAction(row.cells[0],copyMatch)})).filter(o=>o.box);for(const o of checked){mark(o.row.cells[0],'data-pget-selection-cell');mark(o.box,'data-pget-selection-input');if(o.copy)mark(o.copy,'data-pget-hide-row-action');const del=nativeAction(o.row.cells[0],deleteMatch);if(del&&nativeDelete)mark(del,'data-pget-hide-row-action');}
const all=headers[0]?.querySelector('input[type=checkbox]');if(all){mark(headers[0],'data-pget-selection-cell');mark(all,'data-pget-selection-input');}
nativeDelete=nativeAction(headers[0],deleteMatch);if(nativeDelete)mark(nativeDelete,'data-pget-hide-row-action');selected=checked.filter(o=>o.box.checked);mark(table,'data-pget-selected-count',String(selected.length));
// Duplicate one record using native row-copy, never silently duplicate multiple records.
const canCopy=selected.length===1&&selected[0].copy?.isConnected;const canDelete=selected.length>0&&nativeDelete?.isConnected;duplicate.hidden=!canCopy;remove.hidden=!canDelete;count.hidden=selected.length<2;if(selected.length>1&&count.textContent!==`${selected.length} вибрано`)count.textContent=`${selected.length} вибрано`;
const canBulk=bulk.sync(table,headers,rows,selected);duplicate.disabled=remove.disabled=bulk.running;
const mode=canCopy||canDelete||canBulk?'open':'none';if(mode!==lastMode){lastMode=mode;group.setAttribute('aria-hidden',String(mode==='none'));host.hidden=mode==='none';}if(mode==='open')position();}
function position(){
 if(host.hidden)return;
 const rail=document.querySelector('#pget-v6-rail'),heading=document.querySelector('#pget-v6-title');
 const right=(rail&&!rail.hidden?rail.getBoundingClientRect().left:innerWidth-58)-8;
 const left=(heading?.querySelector('.pget-title-counts')?.getBoundingClientRect().right||heading?.getBoundingClientRect().left||0)+8;
 const width=Math.max(0,Math.min(430,right-left));
 const visible=[...group.children].filter(e=>!e.hidden);
 const required=Math.ceil(visible.reduce((n,e)=>n+e.getBoundingClientRect().width,0)+Math.max(0,visible.length-1)*5);
 // Preserve the inline toolbar on normal desktop; move only when search/header
 // leave insufficient space. Keep all actions usable on narrow windows.
 const floating=!bulk.button.hidden&&width<required+8;
 group.classList.toggle('floating',floating);
 host.style.top=floating?'auto':'10px';
 host.style.bottom=floating?'58px':'auto';
 host.style.right=floating?'12px':`${innerWidth-right}px`;
 host.style.width=floating?`${Math.min(innerWidth-24,required+16)}px`:`${width}px`;
 group.style.visibility=!floating&&width<(duplicate.hidden?75:100)?'hidden':'';
}

duplicate.addEventListener('click',()=>{if(currentTable?.isConnected&&selected.length===1&&selected[0].box.checked&&selected[0].copy?.isConnected)selected[0].copy.click();});remove.addEventListener('click',()=>{if(currentTable?.isConnected&&selected.some(o=>o.box.isConnected&&o.box.checked)&&nativeDelete?.isConnected)nativeDelete.click();});
const photoThumbSelector = '.image[data-image],.image[onclick*="viewImageInModal"],img[data-image]';
const photoSlot = 'data-pget-category-photo-slot';
const mediaPhotoSource = 'data-pget-media-photo-source';
const expandedCells = new Map();

function enabledMediaAction(element) {
 return element && !element.matches('.disabled,.displayNone,[hidden],:disabled,[aria-disabled=true]');
}
function categoryPhotoButton(cell, type, title, source) {
 let button = cell.querySelector('[data-pget-category-photo-action="' + type + '"]');
 if (!source) {
  button?.remove();
  return null;
 }
 if (!button) {
  button = document.createElement('button');
  button.type = 'button';
  mark(button, 'data-pget-category-photo-action', type);
  button.addEventListener('click', () => {
   if (button._source?.isConnected && enabledMediaAction(button._source)) button._source.click();
  });
  cell.append(button);
 }
 button._source = source;
 button.disabled = !enabledMediaAction(source);
 mark(button, 'aria-label', title);
 mark(button, 'data-pg-tooltip', title);
 mark(button, 'data-pg-tooltip-always');
 return button;
}
function readPhotoPreview(thumb) {
 if (!thumb) return {};
 const image = thumb.matches('img') ? thumb : thumb.querySelector('img');
 const src = image?.currentSrc || image?.getAttribute('src');
 if (src) return {src};
 const background = getComputedStyle(thumb).backgroundImage;
 if (background && background !== 'none') return {background};
 const srcFromData = thumb.getAttribute('data-image');
 if (srcFromData && /^(?:https?:\/\/|\/(?!\/))/i.test(srcFromData)) return {src:srcFromData};
 return {};
}
function decorateMediaBadge(element, part, label) {
 if (!element) return;
 const count = clean(element.querySelector('.count')?.textContent || element.getAttribute('data-count') || element.textContent);
 mark(element, 'data-pget-media-part', part);
 mark(element, 'data-pget-media-tooltip', /^\d+$/.test(count) ? label + ': ' + count : label);
}
function collectionMediaBadges(table, headers, rows) {
 const name = table.getAttribute('data-name');
 if (name !== 'optionSet' && name !== 'propertySet') return;
 const column = name === 'optionSet' ? 'Media' : 'Панель';
 const index = headers.findIndex(header => clean(header.querySelector('.pget-sort-label')?.textContent || header.textContent) === column);
 if (index < 0) return;
 for (const row of rows) {
  const cell = row.cells[index];
  const toolbar = cell.querySelector(':scope > .toolbar');
  if (!toolbar) continue;
  const categories = toolbar.querySelector(':scope > .la-thumbtack');
  const entries = toolbar.querySelector(':scope > .la-tags');
  if (!categories && !entries) continue;
  mark(cell, 'data-pget-media-cell');
  mark(toolbar, 'data-pget-media-group', categories && entries ? 'split' : '');
  decorateMediaBadge(categories, 'categories', 'Категорії');
  decorateMediaBadge(entries, 'entries', name === 'optionSet' ? 'Опції' : 'Властивості');
 }
}
function categoryPhotoContent(cell, media) {
 const toolbar = media.querySelector(':scope > .toolbar');
 const manager = toolbar?.querySelector(':scope > .la-image');
 const thumb = media.querySelector(photoThumbSelector);
 const options = toolbar?.querySelector(':scope > .la-thumbtack');
 const files = toolbar?.querySelector(':scope > .la-file');
 mark(media, 'data-pget-media-cell');
 mark(toolbar, 'data-pget-media-group');
 decorateMediaBadge(options, 'options', 'Властивості категорії');
 decorateMediaBadge(files, 'files', 'Файли категорії');

 const rawCount = clean(manager?.querySelector('.count')?.textContent || manager?.getAttribute('data-count'));
 const count = /^\d+$/.test(rawCount) ? Number(rawCount) : 0;
 const source = thumb || (enabledMediaAction(manager) || count ? manager : null);
 const button = categoryPhotoButton(cell, 'preview', 'Фото категорії', source);
 mark(manager, mediaPhotoSource);
 mark(thumb, mediaPhotoSource);
 if (button) {
  const {src, background} = readPhotoPreview(thumb);
  if (src) {
   let image = button.querySelector('img');
   if (!image) {
    image = document.createElement('img');
    image.alt = '';
    button.replaceChildren(image);
   }
   mark(image, 'src', src);
  } else if (background) {
   if (button.children.length) button.replaceChildren();
  } else if (!button.querySelector('svg')) {
   button.innerHTML = globalThis.PGETCollectionIcons.svg('photo');
  }
  if (button.style.backgroundImage !== (background || '')) button.style.backgroundImage = background || '';
  if (src || background) mark(button, 'data-pget-photo-thumb');
  else button.removeAttribute('data-pget-photo-thumb');
 }
 const counter = categoryPhotoButton(cell, 'count', 'Фото категорії: ' + count,
  count > 1 ? (enabledMediaAction(manager) ? manager : source) : null);
 if (counter && counter.textContent !== String(count)) counter.textContent = String(count);
}

function categoryPhotoColumn(table, head) {
 const nativeHeaders = [...(head?.cells || [])].filter(cell => !cell.hasAttribute(photoSlot));
 const mediaIndex = nativeHeaders.findIndex(globalThis.PGETProductLayout.isCategoryMediaHeader);
 const nameIndex = nativeHeaders.findIndex(cell =>
  /^(?:назва|name)$/i.test(clean(cell.querySelector('.pget-sort-label')?.textContent || cell.textContent)));
 if (mediaIndex < 0 || nameIndex < 0) return;
 const count = nativeHeaders.length;
 for (const cell of expandedCells.keys()) if (!cell.isConnected) expandedCells.delete(cell);
 for (const row of table.rows) {
  const cells = [...row.cells].filter(cell => !cell.hasAttribute(photoSlot));
  if (cells.length === 1 && cells[0].colSpan === count) {
   expandedCells.set(cells[0], count);
   cells[0].colSpan = count + 1;
   continue;
  }
  if (cells.length !== count || cells.some(cell => cell.colSpan !== 1)) continue;
  let slot = row.querySelector(':scope > [' + photoSlot + ']');
  if (!slot) {
   slot = document.createElement(row.parentElement.tagName === 'TBODY' ? 'td' : 'th');
   mark(slot, photoSlot);
   if (slot.tagName === 'TH') {
    slot.scope = 'col';
    const icon = document.createElement('span');
    icon.innerHTML = globalThis.PGETCollectionIcons.svg('photo');
    mark(icon, 'data-pget-header-caption');
    slot.append(icon);
    mark(slot, 'aria-label', 'Фото');
    mark(slot, 'data-pg-tooltip', 'Фото');
    mark(slot, 'data-pg-tooltip-always');
   } else {
    mark(slot, 'data-pget-photo-cell');
   }
  }
  if (slot.nextElementSibling !== cells[nameIndex]) row.insertBefore(slot, cells[nameIndex]);
  if (slot.tagName === 'TD') categoryPhotoContent(slot, cells[mediaIndex]);
 }
}
function restoreCategoryPhoto(table) {
 table?.querySelectorAll('[' + photoSlot + ']').forEach(slot => slot.remove());
 for (const [cell, original] of expandedCells) {
  if (cell.colSpan === original + 1) cell.colSpan = original;
 }
 expandedCells.clear();
}
// Read image quantity only from the native image manager, never video/variant counts.
function photoCells(headers,rows,categoryMediaIndex){
 const thumbSelector=photoThumbSelector;
 // A native thumbnail is the canonical image-column identifier, even when its
 // manager, video actions and thumbnail are emitted in separate toolbars.
 const isSeparatePhoto = i => i !== categoryMediaIndex && !headers[i]?.hasAttribute(photoSlot);
 const votes=new Map();for(const row of rows)for(const cell of row.cells)if(isSeparatePhoto(cell.cellIndex)&&cell.querySelector(thumbSelector))votes.set(cell.cellIndex,(votes.get(cell.cellIndex)||0)+1);
 const managerVotes=new Map();for(const row of rows)for(const cell of row.cells)if(isSeparatePhoto(cell.cellIndex)&&[...cell.querySelectorAll(actionSel)].some(e=>!e.hasAttribute('data-pget-photo-badge')&&imageMatch(e)))managerVotes.set(cell.cellIndex,(managerVotes.get(cell.cellIndex)||0)+1);
 const fallback=headers.findIndex((h,index)=>isSeparatePhoto(index)&&(h.querySelector('button[title="Images Show"],.la-image,.la-images,.la-picture-o')||/^(фото|зображення|images?)$/i.test(clean(h.textContent))));
 let index=[...votes].sort((a,b)=>b[1]-a[1])[0]?.[0]??(fallback>=0?fallback:[...managerVotes].sort((a,b)=>b[1]-a[1])[0]?.[0]??-1);
 if(index<0)return;mark(headers[index],'data-pget-photo-heading');
 if(!headers[index].hasAttribute('data-pget-product-kind')&&!headers[index].querySelector('[data-pget-generic-photo-icon]')){const h=headers[index];const icon=document.createElement('span');mark(icon,'data-pget-generic-photo-icon');icon.innerHTML=globalThis.PGETCollectionIcons.svg('photo');h.append(icon);}
 for(const row of rows){const cell=row.cells[index];if(!cell)continue;
  const thumb=cell.querySelector(thumbSelector);
  const native=[...cell.querySelectorAll(actionSel)].filter(e=>e.closest('td')===cell&&!e.hasAttribute('data-pget-photo-badge')&&e!==thumb&&!e.contains(thumb));
  const before=e=>!thumb||Boolean(e.compareDocumentPosition(thumb)&Node.DOCUMENT_POSITION_FOLLOWING);
  const countOf=e=>{const raw=e?.querySelector('.count')?.textContent??e?.getAttribute('data-count')??(e&&/^\d+$/.test(clean(e.textContent))?clean(e.textContent):null);return raw!=null&&/^\d+$/.test(clean(raw))?Number(clean(raw)):null;};
  // The image manager precedes the native preview; don't read video counts.
  const manager=native.find(e=>imageMatch(e)&&countOf(e)!==null)||native.find(e=>imageMatch(e))||native.find(e=>before(e)&&countOf(e)!==null);
  const counted=[...cell.querySelectorAll('.count,[data-count]')].filter(e=>!e.closest('[data-pget-photo-badge]'));const exactCount=counted.find(e=>{const owner=e.closest(actionSel);return owner&&imageMatch(owner);})||counted[0];const n=countOf(manager)??(exactCount&&/^\d+$/.test(clean(exactCount.textContent))?Number(clean(exactCount.textContent)):null);let badge=cell.querySelector(':scope > [data-pget-photo-badge]');
  mark(cell,'data-pget-photo-cell');
  if(thumb){mark(thumb,'data-pget-photo-thumb');
   // Preserve every native node and event handler. Hide whole sibling branches
   // along the thumbnail path, including non-button div/span/a controls.
   for(let node=thumb;node&&node!==cell;node=node.parentElement){node.removeAttribute('data-pget-hide-photo-action');for(const sibling of node.parentElement.children)if(sibling!==node&&!sibling.hasAttribute('data-pget-photo-badge'))mark(sibling,'data-pget-hide-photo-action');}
   if(n!==null&&n>1){if(!badge){badge=document.createElement('span');badge.setAttribute('role','button');badge.tabIndex=0;badge.setAttribute('data-pget-photo-badge','');badge.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();badge.click();}});cell.append(badge);badge.addEventListener('click',()=>{const target=badge._native;if(target?.isConnected)target.click();else badge._thumb?.click();});}badge._native=manager;badge._thumb=thumb;if(badge.textContent!==String(n))badge.textContent=String(n);mark(badge,'aria-label',`Зображень: ${n}. Відкрити список`);}else badge?.remove();
  }else{for(const child of cell.children)if(!child.hasAttribute('data-pget-photo-badge'))mark(child,'data-pget-hide-photo-action');if(n>1&&manager){if(!badge){badge=document.createElement('span');badge.setAttribute('role','button');badge.tabIndex=0;badge.setAttribute('data-pget-photo-badge','');badge.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();badge.click();}});cell.append(badge);badge.addEventListener('click',()=>badge._native?.click());}badge._native=manager;if(badge.textContent!==String(n))badge.textContent=String(n);mark(badge,'aria-label',`Зображень: ${n}`);}else badge?.remove();}
 }
}
function clear(){bulk.reset();restoreCategoryPhoto(currentTable);for(const k of marks)for(const e of document.querySelectorAll(`[${k}]`))e.removeAttribute(k);document.querySelectorAll('[data-pget-photo-badge],[data-pget-generic-photo-icon]').forEach(e=>e.remove());host.hidden=true;group.setAttribute('aria-hidden','true');lastMode='';currentTable=null;selected=[];nativeDelete=null;}
function sync() {
 scheduled = false;
 const table = root.hasAttribute('data-pget-shell') ? document.querySelector('[data-pget-main-table]') : null;
 if (currentTable && currentTable !== table) clear();
 if (!table) return;
 currentTable = table;
 const head = [...(table.tHead?.rows || [])].findLast(row => row.querySelector(':scope > th'));
 if (!head) {
  bulk.reset();
  host.hidden = true;
  lastMode = '';
  return;
 }
 categoryPhotoColumn(table, head);
 globalThis.PGETProductLayout.sync(table);
 const headers = [...head.cells];
 const rows = eligibleRows(table, headers);
 selection(table, headers, rows);
 collectionMediaBadges(table, headers, rows);
 const mediaIndex = headers.findIndex(globalThis.PGETProductLayout.isCategoryMediaHeader);
 const photoRows = [...table.tBodies].flatMap(body => [...body.rows]).filter(row =>
  row.cells.length >= headers.length && [...row.cells].every(cell => cell.colSpan === 1));
 photoCells(headers, photoRows, mediaIndex);
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(sync);}}
new MutationObserver(records=>{if(records.some(r=>!globalThis.PGETRowEditor?.owns(r.target)))schedule();}).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-pget-product-table','data-pget-shell','class','checked','title','data-count','data-state','disabled','data-href','data-pget-main-table','data-pget-text-cleanup'],characterData:true});document.addEventListener('change',e=>{if(!globalThis.PGETRowEditor?.owns(e.target))schedule();},true);document.addEventListener('click',e=>{if(!globalThis.PGETRowEditor?.owns(e.target))schedule();},true);window.addEventListener('resize',schedule);schedule();
})();
