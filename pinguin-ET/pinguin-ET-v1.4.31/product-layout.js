// Product collection layout. Native rows/actions are preserved and restored on disable.
(()=>{
'use strict';if(window!==window.top)return;
const root=document.documentElement,clean=s=>(s||'').replace(/\s+/g,' ').trim(),mark=(e,k,v='')=>{if(e&&e.getAttribute(k)!==v)e.setAttribute(k,v);};
const origins=new WeakMap();let lastTable=null,lastHeader=null,order=null,kindByOriginal=null;
const make=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e;};
const paths={"links":"M280-280q-83 0-141.5-58.5T80-480q0-83 58.5-141.5T280-680h120q17 0 28.5 11.5T440-640q0 17-11.5 28.5T400-600H280q-50 0-85 35t-35 85q0 50 35 85t85 35h120q17 0 28.5 11.5T440-320q0 17-11.5 28.5T400-280H280Zm80-160q-17 0-28.5-11.5T320-480q0-17 11.5-28.5T360-520h240q17 0 28.5 11.5T640-480q0 17-11.5 28.5T600-440H360Zm200 160q-17 0-28.5-11.5T520-320q0-17 11.5-28.5T560-360h120q50 0 85-35t35-85q0-50-35-85t-85-35H560q-17 0-28.5-11.5T520-640q0-17 11.5-28.5T560-680h120q83 0 141.5 58.5T880-480q0 83-58.5 141.5T680-280H560Z","photo":"M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm0-80h560v-560H200v560Zm0 0v-560 560Zm80-80h400q12 0 18-11t-2-21L586-459q-6-8-16-8t-16 8L450-320l-74-99q-6-8-16-8t-16 8l-80 107q-8 10-2 21t18 11Z","stock":"M200-80q-33 0-56.5-23.5T120-160v-451q-18-11-29-28.5T80-680v-120q0-33 23.5-56.5T160-880h640q33 0 56.5 23.5T880-800v120q0 23-11 40.5T840-611v451q0 33-23.5 56.5T760-80H200Zm0-520v440h560v-440H200Zm-40-80h640v-120H160v120Zm240 280h160q17 0 28.5-11.5T600-440q0-17-11.5-28.5T560-480H400q-17 0-28.5 11.5T360-440q0 17 11.5 28.5T400-400Zm80 20Z","variants":"M856-390 570-104q-12 12-27 18t-30 6q-15 0-30-6t-27-18L103-457q-11-11-17-25.5T80-513v-287q0-33 23.5-56.5T160-880h287q16 0 31 6.5t26 17.5l352 353q12 12 17.5 27t5.5 29.5q0 15-5.5 29.5T856-390ZM513-160l286-286-353-354H160v286l353 354ZM260-640q25 0 42.5-17.5T320-700q0-25-17.5-42.5T260-760q-25 0-42.5 17.5T200-700q0 25 17.5 42.5T260-640Zm220 160Z","active":"M280-80q-33 0-56.5-23.5T200-160q0-33 23.5-56.5T280-240q33 0 56.5 23.5T360-160q0 33-23.5 56.5T280-80Zm400 0q-33 0-56.5-23.5T600-160q0-33 23.5-56.5T680-240q33 0 56.5 23.5T760-160q0 33-23.5 56.5T680-80ZM246-720l96 200h280l110-200H246Zm-38-80h590q23 0 35 20.5t1 41.5L692-482q-11 20-29.5 31T622-440H324l-44 80h440q17 0 28.5 11.5T760-320q0 17-11.5 28.5T720-280H280q-45 0-68-39.5t-2-78.5l54-98-144-304H80q-17 0-28.5-11.5T40-840q0-17 11.5-28.5T80-880h65q11 0 21 6t15 17l27 57Zm134 280h280-280Z"};
const iconSVG=kind=>`<svg class="pg-icon" viewBox="0 -960 960 960" aria-hidden="true"><path fill="currentColor" d="${paths[kind]}"/></svg>`;
const linkSVG=iconSVG("links");
globalThis.PGETCollectionIcons=Object.freeze({svg:iconSVG});
const headerAttributes=new Map();
function rememberHeader(h){if(!headerAttributes.has(h))headerAttributes.set(h,{title:h.getAttribute('title'),'aria-label':h.getAttribute('aria-label'),'data-pg-tooltip':h.getAttribute('data-pg-tooltip'),'data-pg-tooltip-always':h.getAttribute('data-pg-tooltip-always')});}
function restoreHeader(h){const saved=headerAttributes.get(h);if(!saved)return;for(const [k,v] of Object.entries(saved)){if(v===null)h.removeAttribute(k);else h.setAttribute(k,v);}headerAttributes.delete(h);}
function linkHeading(h,marker){rememberHeader(h);const walker=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);const raw=[];while(walker.nextNode()){const n=walker.currentNode;if(/^(вітрин[аи]?|посилання|target)$/i.test(clean(n.textContent))&&!n.parentElement.closest('[data-pget-sort-button],[data-pget-generic-media-label],[data-pget-native-sort-label]'))raw.push(n);}for(const n of raw){const w=make('span');mark(w,'data-pget-generic-media-label');n.before(w);w.append(n);}mark(h,'data-pg-tooltip','Посилання');mark(h,'data-pg-tooltip-always');const parent=h.querySelector('[data-pget-sort-button]')||h;let icon=h.querySelector('['+marker+']');if(!icon){icon=make('span',marker==='data-pget-generic-media-icon'?'pget-generic-link-icon':'');mark(icon,marker);icon.innerHTML=linkSVG;}if(icon.parentElement!==parent)parent.prepend(icon);}
const popup=make('div');popup.id='pget-product-links';popup.hidden=true;popup.setAttribute('role','dialog');popup.setAttribute('aria-label','Посилання запису');root.append(popup);
const linkHoverDelay = 350;
let anchor = null, hoverRow = null, closeTimer, openTimer, pendingAnchor = null;

function cancelLinkHover() {
 clearTimeout(openTimer);
 pendingAnchor = null;
}
function close() {
 clearTimeout(closeTimer);
 popup.hidden = true;
 anchor?.setAttribute('aria-expanded','false');
 hoverRow?.removeAttribute('data-pget-links-open');
 hoverRow = anchor = null;
}
function dismissLinks() {
 cancelLinkHover();
 close();
}
function later() {
 clearTimeout(closeTimer);
 closeTimer = setTimeout(() => {
  if (!anchor?.matches(':hover') && !popup.matches(':hover') && !popup.contains(document.activeElement)) close();
 }, 220);
}
function onLinkEnter(button, event) {
 if (event.pointerType === 'touch' || !button._links?.length) return;
 cancelLinkHover();
 if (anchor === button) {
  clearTimeout(closeTimer);
  return;
 }
 pendingAnchor = button;
 openTimer = setTimeout(() => {
  pendingAnchor = null;
  if (root.hasAttribute('data-pget-shell') && button.isConnected && !button.disabled && button.matches(':hover')) open(button);
 }, linkHoverDelay);
}
function onLinkLeave(button) {
 if (pendingAnchor === button) cancelLinkHover();
 if (anchor === button) later();
}
function open(button){cancelLinkHover();clearTimeout(closeTimer);if(!button._links?.length)return;if(anchor===button&&!popup.hidden)return;close();anchor=button;hoverRow=button.closest('tr');if(hoverRow)mark(hoverRow,'data-pget-links-open');button.setAttribute('aria-expanded','true');popup.replaceChildren();for(const group of ['укр','рос','Інші']){const entries=button._links.filter(x=>x.group===group);if(!entries.length)continue;const head=make('div','pget-link-language');head.textContent=group;popup.append(head);for(const x of entries){const a=make('a','pg-link pg-link--row pget-popup-link');a.href=x.href;a.target=x.target||'_blank';a.rel='noopener noreferrer';const label=make('span','pg-link__label');const site=make('span','pget-link-site');site.textContent=x.label;const address=make('span','pget-link-address');address.textContent=x.href;label.append(site,address);const arrow=make('span','pg-link__indicator');arrow.innerHTML='<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="M440-647 244-451q-12 12-28 11.5T188-452q-11-12-11.5-28t11.5-28l264-264q6-6 13-8.5t15-2.5q8 0 15 2.5t13 8.5l264 264q11 11 11 27.5T772-452q-12 12-28.5 12T715-452L520-647v447q0 17-11.5 28.5T480-160q-17 0-28.5-11.5T440-200v-447Z"/></svg>';a.append(label,arrow);a.setAttribute('aria-label',x.label+' — '+x.href);popup.append(a);}}
popup.hidden=false;const r=button.getBoundingClientRect(),p=popup.getBoundingClientRect();popup.style.left=Math.max(8,Math.min(r.right-p.width,innerWidth-p.width-8))+'px';popup.style.top=(r.bottom+p.height+8<=innerHeight?r.bottom+4:Math.max(8,r.top-p.height-4))+'px';}
popup.addEventListener('pointerenter', () => clearTimeout(closeTimer));
popup.addEventListener('pointerleave', later);
popup.addEventListener('focusout', later);
document.addEventListener('pointerdown', e => {
 if (!popup.contains(e.target) && !anchor?.contains(e.target)) dismissLinks();
}, true);
document.addEventListener('keydown', e => {
 if (e.key !== 'Escape') return;
 const button = anchor;
 dismissLinks();
 button?.focus();
});
document.addEventListener('scroll', e => {
 if (!popup.contains(e.target)) dismissLinks();
}, true);
window.addEventListener('resize', dismissLinks);
function label(h){const c=h.cloneNode(true);c.querySelectorAll('.sort,[data-pget-sort-button],a[data-action*=sort],a.la-sort-up,a.la-sort-down,[data-pget-header-caption]').forEach(e=>e.remove());return clean(c.textContent)||clean(h.querySelector('.pget-sort-label')?.textContent);}
function isCategoryMediaHeader(header) {
 return header.closest('table')?.getAttribute('data-name') === 'category' && /^media$/i.test(label(header));
}
function sortKey(h){for(const a of h.querySelectorAll('a[href]')){try{const u=decodeURIComponent(a.getAttribute('href'));const m=u.match(/a\[sort\]\[([^\]]+)\]/i);if(m)return m[1];}catch{}}return '';}
function kinds(headers,rows){return headers.map((h,i)=>{const l=label(h),k=sortKey(h),c=rows.map(r=>r.cells[i]).filter(Boolean);if(i===0)return 'selection';if(/^extid$/i.test(l)||/^extID$/i.test(k))return 'extid';if(/^ID$/i.test(l)||k==='ID')return 'id';if(/^(name\s*short|назва(?: товару)?|name|название|title|заголовок)$/i.test(l))return 'name';if(/категор|category/i.test(l)||k==='category')return 'category';if(/вітрин|посилання|target/i.test(l)||k==='target')return 'links';if(h.querySelector('[title="Images Show"],.la-image,.la-images,.la-picture-o')||/^(фото|зображення|images?)$/i.test(l)||c.some(e=>e.querySelector('.image[data-image],.image[onclick*="viewImageInModal"],img[data-image]')))return 'photo';if(/fakeFieldInStockVariants/i.test(k)||/наявн|in.stock/i.test(l))return 'stock';if(c.some(e=>e.querySelector('button[title*="Варіанти"],button[title*="Ціни"],[data-href*="name%5D=price"],[data-href*="name%5d=price"]'))||/варіант|ціни/i.test(l))return 'variants';return 'other';});}
function original(row){let arr=origins.get(row);const now=[...row.cells];if(!arr||arr.length!==now.length||now.some(x=>!arr.includes(x))){arr=now;origins.set(row,arr);}return arr;}
function restore(t){for(const h of t.querySelectorAll('th'))restoreHeader(h);for(const row of [...t.rows]){const a=origins.get(row);if(a&&a.every(x=>x.parentElement===row)&&a.length===row.cells.length&&a.some((x,i)=>row.cells[i]!==x))row.append(...a);origins.delete(row);}for(const cg of t.querySelectorAll(':scope > colgroup')){const a=origins.get(cg);if(a&&a.every(x=>x.parentElement===cg)&&a.some((x,i)=>cg.children[i]!==x))cg.append(...a);origins.delete(cg);}for(const e of t.querySelectorAll('[data-pget-product-kind],[data-pget-badge-native],[data-pget-header-caption],[data-pget-product-badge],[data-pget-original-name-label],[data-pget-count-icon],[data-pget-links-heading],[data-pget-generic-media-label]')){if(e.hasAttribute('data-pget-header-caption')||e.hasAttribute('data-pget-product-badge')||e.hasAttribute('data-pget-count-icon')||e.hasAttribute('data-pget-links-heading'))e.remove();else{e.removeAttribute('data-pget-product-kind');e.removeAttribute('data-pget-badge-native');if(e.hasAttribute('data-pget-text-wrapper')||e.hasAttribute('data-pget-original-name-label')||e.hasAttribute('data-pget-generic-media-label')){e.before(...e.childNodes);e.remove();}}}dismissLinks();}
function badge(cell,text,tone,source=null,links=null){let b=cell.querySelector(':scope > [data-pget-product-badge]');if(!b){const passiveId=cell.dataset.pgetProductKind==='id';b=make(passiveId?'span':'button','pget-product-badge');if(passiveId)b.setAttribute('data-pget-copyable-id','');else b.type='button';b.setAttribute('data-pget-product-badge','');b.addEventListener('pointerenter',e=>onLinkEnter(b,e));b.addEventListener('pointerleave',()=>onLinkLeave(b));b.addEventListener('pointercancel',()=>onLinkLeave(b));b.addEventListener('click',()=>{if(b._links?.length){if(anchor===b&&!popup.hidden)dismissLinks();else open(b);}else if(b._source?.isConnected)b._source.click();});cell.append(b);}const isMini=['links','variants'].includes(cell.dataset.pgetProductKind);if(isMini){b.classList.add('pg-icon-button','pg-mini-button');if(cell.dataset.pgetProductKind==='links')mark(b,'data-pg-contextual','true');else b.removeAttribute('data-pg-contextual');const colored=cell.dataset.pgetProductKind==='links'&&!!links?.length;if(colored){mark(b,'data-pg-tone','secondary');mark(b,'data-pg-appearance','soft');}else{b.removeAttribute('data-pg-tone');b.removeAttribute('data-pg-appearance');}}if(cell.dataset.pgetProductKind==='links'){if(!b.querySelector('svg'))b.innerHTML=linkSVG;mark(b,'aria-label',links?.length?'Посилання запису':'Посилань немає');}else if(cell.dataset.pgetProductKind==='variants'){let v=b.querySelector('.pg-mini-value');if(!v){v=make('span','pg-mini-value');b.replaceChildren(v);}if(v.textContent!==text)v.textContent=text;mark(b,'aria-label','Ціни / Варіанти: '+text);}else if(b.textContent!==text)b.textContent=text;mark(b,'data-tone',tone);b._source=source;b._links=links;const disabled=!source&&!links?.length;if(b instanceof HTMLButtonElement&&b.disabled!==disabled)b.disabled=disabled;if(cell.dataset.pgetProductKind==='links')b.removeAttribute('title');else mark(b,'data-pg-tooltip',source?.title||text);mark(b,'data-pg-tooltip-always');if(links?.length){mark(b,'aria-haspopup','dialog');if(!b.hasAttribute('aria-expanded'))mark(b,'aria-expanded','false');}else{b.removeAttribute('aria-haspopup');b.removeAttribute('aria-expanded');}
// Hide only native siblings, and leave them connected so their original handlers still work.
for(const node of [...cell.childNodes]){if(node===b)continue;if(node.nodeType===Node.TEXT_NODE){if(!node.textContent.trim())continue;const span=make('span');span.setAttribute('data-pget-badge-native','');span.setAttribute('data-pget-text-wrapper','');node.before(span);span.append(node);}else if(node instanceof Element)mark(node,'data-pget-badge-native');}return b;}
function nativeText(c){const copy=c.cloneNode(true);copy.querySelectorAll('[data-pget-product-badge]').forEach(e=>e.remove());return clean(copy.textContent);}
function storefronts(c){const found=[];const seen=new Set();for(const a of c.querySelectorAll('a[href]')){let u;try{u=new URL(a.getAttribute('href'),document.baseURI);}catch{continue;}if(!/^https?:$/.test(u.protocol)||u.hostname==='etalon.sport-atlet.ua'||seen.has(u.href)||!clean(a.textContent))continue;seen.add(u.href);const group=/^\/ru(?:\/|$)/i.test(u.pathname)?'рос':'укр';found.push({href:u.href,target:a.target,label:clean(a.textContent),group});}return found;}
function applyCell(c,kind){mark(c,'data-pget-product-kind',kind);if(kind==='links'){const list=storefronts(c);badge(c,'Посилання',list.length?'info':'neutral',null,list);return;}
 if(kind==='id'||kind==='stock'||kind==='variants'||kind==='other'){if(kind==='other'&&c.querySelector('input,select,textarea,.la-toggle-on,.la-toggle-off,[data-pget-switch]'))return;const text=nativeText(c);if(!(kind==='id'?/^-?\d+$/ : /^\d+$/).test(text))return;const source=kind==='variants'?[...c.querySelectorAll('button,[data-href],[onclick]')].find(x=>!x.hasAttribute('data-pget-product-badge')&&/варіант|ціни|price/i.test([x.title,x.getAttribute('data-href')].join(' '))):null;if(kind==='other'&&c.querySelector('button,a[href],[onclick]'))return;badge(c,text,kind==='stock'?(Number(text)>0?'warning':'neutral'):'info',source||null);}}
function rename(h,kind){if(['stock','variants','photo','links'].includes(kind))rememberHeader(h);if(kind==='stock'||kind==='variants'){const text=kind==='stock'?'В наявності':'Кількість варіантів';mark(h,'data-pg-tooltip',text);mark(h,'data-pg-tooltip-always');mark(h,'aria-label',text);const b=h.querySelector('[data-pget-sort-button]');if(b)mark(b,'data-pg-tooltip',text);mark(b,'data-pg-tooltip-always');let icon=h.querySelector('[data-pget-count-icon]');if(!icon){icon=make('span','pget-count-icon');mark(icon,'data-pget-count-icon');icon.setAttribute('aria-hidden','true');icon.innerHTML=iconSVG(kind);h.append(icon);}if(icon.parentElement!==h)h.append(icon);return;}if(kind!=='photo'&&kind!=='links'&&kind!=='name')return;const text=kind==='photo'?'Фото':kind==='links'?'Посилання':'Назва';const sort=h.querySelector('.pget-sort-label');if(kind==='links'){linkHeading(h,'data-pget-links-heading');return;}if(kind==='name'&&!sort&&!h.querySelector('[data-pget-header-caption]')){const walker=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())if(/^(name\s*short|name|назва)$/i.test(clean(walker.currentNode.textContent)))nodes.push(walker.currentNode);for(const node of nodes){const wrap=make('span');mark(wrap,'data-pget-original-name-label');node.before(wrap);wrap.append(node);}if(nodes.length){const cap=make('span');mark(cap,'data-pget-header-caption');cap.textContent=text;h.append(cap);}}if(kind==='photo'){let c=h.querySelector('[data-pget-header-caption]');if(!c){c=make('span');mark(c,'data-pget-header-caption');c.innerHTML=iconSVG('photo');h.append(c);}mark(h,'data-pg-tooltip','Фото');mark(h,'data-pg-tooltip-always');}}
// All collection tables share the ID badge, independent of product-specific reordering.
const genericIds=new Map();
function clearGeneric(keep=new Set()){
 for(const [cell,wrapper] of genericIds){if(keep.has(cell)&&wrapper.parentElement===cell)continue;
  if(wrapper.parentElement===cell){wrapper.before(...wrapper.childNodes);wrapper.remove();}
  cell.removeAttribute('data-pget-generic-id-cell');genericIds.delete(cell);
 }
}
function syncGenericIds(t,skipProduct=false){
 const keep=new Set();
 for(const table of t?[t,...t.querySelectorAll('table')]:[]){
 if(skipProduct&&table===t)continue;
 const hr=[...(table.tHead?.rows||[])].findLast(r=>r.querySelector('th'))||[...table.rows].find(r=>r.cells.length>0&&[...r.cells].every(c=>c.tagName==='TH'));
 if(!hr)continue;
 const headers=[...hr.cells],ids=headers.map((h,i)=>/^(?:ID|ext\s*ID|RZTK\s*ID|category\s*ID|variant\s*ID|brand\s*ID)$/i.test(label(h))||/^(?:ID|extID|categoryID|variantID|brandID)$/i.test(sortKey(h))?i:-1).filter(i=>i>=0);
 for(const body of table.tBodies)for(const row of body.rows){if(row===hr||row.cells.length!==headers.length||[...row.cells].some(c=>c.colSpan!==1||c.tagName!=='TD'))continue;
 for(const i of ids){const c=row.cells[i];if(!/^-?\d+$/.test(clean(c.textContent))||c.querySelector('input,textarea,select,button,[contenteditable=true]'))continue;
 let b=genericIds.get(c);if(!b||b.parentElement!==c){b=make('span','pget-product-badge');mark(b,'data-pget-copyable-id');mark(b,'data-pget-generic-id');mark(b,'data-tone','info');while(c.firstChild)b.append(c.firstChild);c.append(b);genericIds.set(c,b);}
 mark(c,'data-pget-generic-id-cell');keep.add(c);
 }
 }
 }
 clearGeneric(keep);
}
const genericMedia=new Set();
function clearGenericMedia(keep=new Set()){
 for(const e of genericMedia){if(keep.has(e))continue;restoreHeader(e);
  for(const b of e.querySelectorAll(':scope > [data-pget-product-badge], [data-pget-generic-media-icon], [data-pget-count-icon]'))b.remove();
  for(const n of e.querySelectorAll('[data-pget-badge-native]')){n.removeAttribute('data-pget-badge-native');if(n.hasAttribute('data-pget-text-wrapper')){n.before(...n.childNodes);n.remove();}}
  for(const n of e.querySelectorAll('[data-pget-generic-media-label]')){n.before(...n.childNodes);n.remove();}e.removeAttribute('data-pget-generic-media');e.removeAttribute('data-pget-product-kind');genericMedia.delete(e);
 }
 if(pendingAnchor&&!pendingAnchor.isConnected)cancelLinkHover();
 if(anchor&&!anchor.isConnected)close();
}
function syncGenericMedia(t){const keep=new Set();const hr=t&&[...(t.tHead?.rows||[])].findLast(r=>r.querySelector('th'));if(hr){const hs=[...hr.cells];const rows=[...t.tBodies].flatMap(b=>[...b.rows]).filter(r=>r.cells.length===hs.length&&[...r.cells].every(c=>c.colSpan===1));
 for(let i=0;i<hs.length;i++){const h=hs[i],name=label(h),key=sortKey(h);const kind=h.dataset.pgetGenericMedia||(/^(вітрин[аи]?|посилання|target)$/i.test(name)||key==='target'?'links':/категор|category/i.test(name)||key==='category'?'category':/fakeFieldInStockVariants/i.test(key)||/^(в наявності|наявність|in.stock)$/i.test(name)?'stock':rows.some(r=>r.cells[i]?.querySelector('button[title*="Варіанти"],button[title*="Ціни"]'))?'variants':null);
 if(!kind)continue;
 if(kind!=='links'){mark(h,'data-pget-generic-media',kind);mark(h,'data-pget-product-kind',kind);genericMedia.add(h);keep.add(h);if(kind!=='category')rename(h,kind);for(const row of rows){const c=row.cells[i];mark(c,'data-pget-generic-media',kind);applyCell(c,kind);genericMedia.add(c);keep.add(c);}continue;}
  mark(h,'data-pget-generic-media','links');mark(h,'data-pget-product-kind','links');genericMedia.add(h);keep.add(h);
  const walker=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);const raw=[];while(walker.nextNode()){const n=walker.currentNode;if(/^(вітрин[аи]?|посилання|target)$/i.test(clean(n.textContent))&&!n.parentElement.closest('[data-pget-sort-button],[data-pget-generic-media-label]'))raw.push(n);}for(const n of raw){const wrap=make('span');mark(wrap,'data-pget-generic-media-label');n.before(wrap);wrap.append(n);}
  linkHeading(h,'data-pget-generic-media-icon');for(const row of rows){const c=row.cells[i];mark(c,'data-pget-generic-media','links');applyCell(c,'links');genericMedia.add(c);keep.add(c);}
 }
 }clearGenericMedia(keep);
}
let genericOrderTable=null;
function restoreGenericOrder(){if(!genericOrderTable)return;for(const r of [...genericOrderTable.rows,...genericOrderTable.querySelectorAll(':scope > colgroup')]){const a=origins.get(r);if(a&&a.length===r.children.length&&a.every(x=>x.parentElement===r)&&a.some((x,i)=>r.children[i]!==x))r.append(...a);origins.delete(r);}genericOrderTable=null;}
function arrangeGeneric(t){if(genericOrderTable&&genericOrderTable!==t)restoreGenericOrder();const hr=[...(t.tHead?.rows||[])].findLast(r=>r.querySelector('th'));if(!hr)return;const hs=original(hr);const rows=[...t.tBodies].flatMap(b=>[...b.rows]).filter(r=>r.cells.length===hs.length&&[...r.cells].every(c=>c.colSpan===1&&c.rowSpan===1));const name=hs.findIndex(h=>/^(name\s*short|назва(?:\s+(?:товару|укр|рос))?|название|name|title|заголовок)$/i.test(label(h)));const photo=hs.findIndex((h,i)=>!isCategoryMediaHeader(h)&&!h.hasAttribute('data-pget-category-photo-slot')&&(h.hasAttribute('data-pget-photo-heading')||h.querySelector('button[title="Images Show"],.la-image,.la-images,.la-picture-o')||/^(фото|зображення|images?)$/i.test(label(h))||rows.some(r=>original(r)[i]?.querySelector('.image[data-image],.image[onclick*="viewImageInModal"],img[data-image]'))));if(name<0||photo<0||name===photo)return;genericOrderTable=t;const order=hs.map((_,i)=>i).filter(i=>i!==photo);order.splice(order.indexOf(name),0,photo);for(const r of [...t.tHead.rows,...rows,...(t.tFoot?.rows||[])]){if(r.cells.length!==hs.length||[...r.cells].some(c=>c.colSpan!==1||c.rowSpan!==1))continue;const a=original(r),desired=order.map(i=>a[i]);if(desired.some((x,i)=>r.cells[i]!==x))r.append(...desired);}for(const cg of t.querySelectorAll(':scope > colgroup')){if(cg.children.length!==hs.length||[...cg.children].some(c=>c.span!==1))continue;let a=origins.get(cg);if(!a||a.some(x=>x.parentElement!==cg)){a=[...cg.children];origins.set(cg,a);}const d=order.map(i=>a[i]);if(d.some((x,i)=>cg.children[i]!==x))cg.append(...d);}}
const countBadges = new Set();
function syncCountBadges(table) {
 const next = new Set();
 const header = [...(table?.tHead?.rows || [])].findLast(row => row.querySelector('th'));
 const column = header && [...header.cells].findIndex(cell =>
  /^(?:лінійки бренду|линейки бренда|brand lines)$/iu.test(label(cell)));
 if (header && column >= 0) {
  for (const body of table.tBodies) for (const row of body.rows) {
   if (row.cells.length !== header.cells.length || [...row.cells].some(cell => cell.colSpan !== 1)) continue;
   const cell = row.cells[column];
   const control = cell.querySelector('button, a[href], [role="button"], .toolbar > span.btn');
   if (!control) continue;
   const value = clean(control.querySelector('.count')?.textContent || control.textContent);
   const empty = !value && control.matches('span.btn.disabled');
   if (!empty && !/^\d+$/.test(value)) continue;
   mark(control, 'data-pget-count-badge', empty ? 'empty' : '');
   next.add(control);
  }
 }
 for (const control of countBadges) if (!next.has(control)) control.removeAttribute('data-pget-count-badge');
 countBadges.clear();
 for (const control of next) countBadges.add(control);
}
function sync(t){if(!root.hasAttribute('data-pget-shell')||!t||!t.tHead){dismissLinks();syncCountBadges(null);clearGeneric();clearGenericMedia();restoreGenericOrder();if(lastTable)restore(lastTable);lastTable=lastHeader=order=kindByOriginal=null;return;}
const hr=[...t.tHead.rows].findLast(r=>r.querySelector('th'));if(!hr)return;const first=original(hr);const rows=[...t.tBodies].flatMap(b=>[...b.rows]).filter(r=>r.cells.length===first.length&&[...r.cells].every(c=>c.colSpan===1));const product=t.hasAttribute('data-pget-product-table')||/article-item/i.test(location.href)||/^Товари(?:\s|:|$)/u.test(document.title)||/^Товари(?:\s|:|$)/u.test(document.querySelector('[data-pget-page-heading]')?.textContent||'');if(!product){if(lastTable)restore(lastTable);lastTable=lastHeader=order=kindByOriginal=null;arrangeGeneric(t);syncGenericIds(t);syncGenericMedia(t);syncCountBadges(t);return;}
restoreGenericOrder();clearGenericMedia();if(lastTable&&lastTable!==t)restore(lastTable);if(lastHeader!==hr||lastTable!==t||!order){lastTable=t;lastHeader=hr;kindByOriginal=kinds(first,rows);const priorities=['selection','id','photo','name','category','links'];if(!priorities.slice(1).every(k=>kindByOriginal.includes(k))){order=null;syncGenericIds(t);syncGenericMedia(t);return;}order=[...priorities.flatMap(k=>kindByOriginal.map((x,i)=>x===k?i:-1).filter(i=>i>=0)),...kindByOriginal.map((x,i)=>!priorities.includes(x)?i:-1).filter(i=>i>=0)];}
for(const row of [...t.tHead.rows,...rows,...(t.tFoot?.rows||[])]){if(row.cells.length!==first.length||[...row.cells].some(c=>c.colSpan!==1))continue;const a=original(row),desired=order.map(i=>a[i]);if(desired.some((x,i)=>row.cells[i]!==x))row.append(...desired);if(row===hr){for(let i=0;i<a.length;i++){mark(a[i],'data-pget-product-kind',kindByOriginal[i]);rename(a[i],kindByOriginal[i]);}}else if(row.parentElement.tagName==='TBODY'){for(let i=0;i<a.length;i++)applyCell(a[i],kindByOriginal[i]);}}
for(const cg of t.querySelectorAll(':scope > colgroup')){if(cg.children.length!==first.length)continue;let a=origins.get(cg);if(!a||a.some(x=>x.parentElement!==cg)){a=[...cg.children];origins.set(cg,a);}const d=order.map(i=>a[i]);if(d.some((x,i)=>cg.children[i]!==x))cg.append(...d);}
syncGenericIds(t,true);
}
globalThis.PGETProductLayout=Object.freeze({sync,isCategoryMediaHeader});
})();
