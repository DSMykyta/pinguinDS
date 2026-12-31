// V6 table/header refinements. Keep original actions and inputs in their native context.
(()=>{
'use strict';if(window!==window.top)return;
const root=document.documentElement,clean=s=>(s||'').replace(/\s+/g,' ').trim();
const set=(e,k,v='')=>{if(e&&e.getAttribute(k)!==v)e.setAttribute(k,v);};
const make=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e;};
const title=make('div');title.id='pget-v6-title';const titleText=make('span','pget-title-text'),counts=make('span','pget-title-counts');const sectionTabs=make('nav','pget-collection-tabs pg-tabs__nav');sectionTabs.hidden=true;title.append(titleText,counts);title.hidden=true;root.append(title,sectionTabs);
const fab=make('button');fab.id='pget-create-fab';fab.type='button';fab.hidden=true;fab.title='Створити [Insert]';fab.setAttribute('aria-label','Створити запис');fab.innerHTML='<svg viewBox="0 -960 960 960" aria-hidden="true" width="20" height="20"><path d="M440-440H240q-17 0-28.5-11.5T200-480q0-17 11.5-28.5T240-520h200v-200q0-17 11.5-28.5T480-760q17 0 28.5 11.5T520-720v200h200q17 0 28.5 11.5T760-480q0 17-11.5 28.5T720-440H520v200q0 17-11.5 28.5T480-200q-17 0-28.5-11.5T440-240v-200Z"/></svg>';root.append(fab);let addSource=null;fab.addEventListener('click',()=>{if(addSource?.isConnected&&!addSource.disabled)addSource.click();});
let aside=null,applySource=null,applyProxy=null,asideHead=null,clearSource=null,clearBtn=null,pinBtn=null,oldHeading=null,oldHeadingRow=null;
const asideIcons={pin:'M640-760v280l68 68q6 6 9 13.5t3 15.5v23q0 17-11.5 28.5T680-320H520v223q0 8-3 15.5T508-68l-14 14q-6 6-14 6t-14-6l-14-14q-6-6-9-13.5T440-97v-223H280q-17 0-28.5-11.5T240-360v-23q0-8 3-15.5t9-13.5l68-68v-280q-17 0-28.5-11.5T280-800q0-17 11.5-28.5T320-840h320q17 0 28.5 11.5T680-800q0 17-11.5 28.5T640-760ZM354-400h252l-46-46v-314H400v314l-46 46Zm126 0Z',clear:'M480-424 284-228q-11 11-28 11t-28-11q-11-11-11-28t11-28l196-196-196-196q-11-11-11-28t11-28q11-11 28-11t28 11l196 196 196-196q11-11 28-11t28 11q11 11 11 28t-11 28L536-480l196 196q11 11 11 28t-11 28q-11 11-28 11t-28-11L480-424Z'};
function asideMini(label,key){const b=make('button','pg-icon-button pg-mini-button');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML='<svg class="pg-icon" viewBox="0 -960 960 960" aria-hidden="true"><path d="'+asideIcons[key]+'"/></svg>';return b;}
function syncAsideHeader(a){
 const heading=[...a.querySelectorAll('.header,h1,h2,h3,.title')].find(e=>!e.closest('.pget-aside-header')&&/^(фільтри|фильтры|filters)$/i.test(clean(e.textContent)));
 const native=[...a.querySelectorAll('button,a,[role=button]')].find(e=>!e.closest('.pget-aside-header')&&/clear[\s_.-]*filters?|filters?[\s_.-]*clear|reset[\s_.-]*filters?|cancelAllValues|скинути фільтри|очистити фільтри/i.test([e.title,e.getAttribute('aria-label'),e.getAttribute('data-action'),e.getAttribute('onclick')].join(' ')));
 if(oldHeading!==heading){oldHeading?.removeAttribute('data-pget-native-aside-heading');oldHeading=heading;if(heading)set(heading,'data-pget-native-aside-heading');}
 const headerRow=heading?.closest('.line');const safeRow=headerRow&&(!native||headerRow.contains(native))&&!headerRow.querySelector('input,select,textarea,.controls,.block')?headerRow:null;if(oldHeadingRow!==safeRow){oldHeadingRow?.removeAttribute('data-pget-native-aside-heading');oldHeadingRow=safeRow;if(safeRow)set(safeRow,'data-pget-native-aside-heading');}
 if(clearSource!==native){clearSource?.removeAttribute('data-pget-native-aside-clear');clearSource=native;if(native)set(native,'data-pget-native-aside-clear');}
 if(!asideHead||asideHead.parentElement!==a){asideHead?.remove();asideHead=make('div','pget-aside-header');const h=make('h2','pget-aside-title');h.textContent='Фільтри';const controls=make('div','pget-aside-header-actions');clearBtn=asideMini('Скинути фільтри','clear');pinBtn=asideMini('Закріпити панель','pin');clearBtn.addEventListener('click',()=>{if(clearSource?.isConnected&&!clearSource.disabled)clearSource.click();});pinBtn.addEventListener('click',()=>{globalThis.PGETShell?.toggleAsidePin();queue();});controls.append(clearBtn,pinBtn);asideHead.append(h,controls);a.prepend(asideHead);}
 clearBtn.hidden=!native;clearBtn.disabled=!!native?.disabled;const pinned=!!globalThis.PGETShell?.asidePinned;pinBtn.hidden=matchMedia('(max-width:1080px)').matches;set(pinBtn,'aria-pressed',String(pinned));const label=pinned?'Відкріпити панель':'Закріпити панель';set(pinBtn,'aria-label',label);set(pinBtn,'title',label);
}
function clearAside(){asideHead?.remove();asideHead=clearBtn=pinBtn=null;clearSource?.removeAttribute('data-pget-native-aside-clear');oldHeading?.removeAttribute('data-pget-native-aside-heading');oldHeadingRow?.removeAttribute('data-pget-native-aside-heading');clearSource=oldHeading=oldHeadingRow=null;applyProxy?.remove();applyProxy=null;applySource?.removeAttribute('data-pget-native-apply');aside?.removeAttribute('data-pget-filter-pinned');applySource=aside=null;}
function filter(){const a=document.querySelector('[data-pget-filter-aside]:has([data-id=eASide] form,[data-id=eASide] input:not([type=hidden]),[data-id=eASide] select)');if(a){for(const e of a.querySelectorAll('button,label,a,[role=button]')){const k=[e.title,e.getAttribute('aria-label'),e.getAttribute('data-action'),e.className].join(' ');if(/(?:filter.toggle|filter.close|close.filter|la-times|la-close|\bclose\b|закрити|закрыть)/i.test(k+' '+[...e.querySelectorAll('i,svg,span')].map(n=>n.getAttribute('class')||'').join(' '))&&(!e.closest('form')||e.matches('[data-action=filter-toggle],label[for=filter-panel],[title=Close]')||/la-times|la-close|закрити/i.test(k+' '+e.innerHTML.slice(0,250))))set(e,'data-pget-aside-close');}}if(a){const heading=[...a.querySelectorAll('.header,h1,h2,h3,.title')].find(e=>/^(фільтри|фильтры|filters)$/i.test(clean(e.textContent)));if(heading){set(heading,'data-pget-filter-heading');for(let n=heading.parentElement;n&&n!==a;n=n.parentElement){if(n.matches('form,[data-id=eASide]'))break;set(n,'data-pget-filter-heading-wrap');}}}const source=a&&[...a.querySelectorAll('button,input[type=submit]')].find(e=>!e.matches('.pget-apply-pinned')&&(e.matches('button[type=submit],input[type=submit]')||/^(apply|застосувати|применить)$/i.test(clean(e.textContent||e.value))||/apply.filter|filter.apply|set.filter/i.test(e.getAttribute('data-action')||'')));if(a!==aside||source!==applySource||applyProxy&&!applyProxy.isConnected){clearAside();aside=a;if(a&&source){applySource=source;applyProxy=make('button','pget-apply-pinned');applyProxy.type='button';applyProxy.textContent='Застосувати';applyProxy.addEventListener('click',()=>{if(applySource?.isConnected&&!applySource.disabled)applySource.click();});a.append(applyProxy);set(a,'data-pget-filter-pinned');set(source,'data-pget-native-apply');}}if(applyProxy)applyProxy.disabled=!!applySource?.disabled;if(a)syncAsideHeader(a);}
let lastTitle='',lastTabs='',sourceBar=null,searchInputs=[],activeIndex=0,oldActions=[],searchClear=null;
const rail=make('div');rail.id='pget-v6-rail';rail.hidden=true;root.append(rail);
const sh=rail.attachShadow({mode:'open'}),css=make('style');globalThis.PGETMiniButton?.mount(sh);css.textContent=`:host{all:initial;position:fixed;top:10px;right:58px;height:40px;z-index:116;font:13px/1.4 var(--pget-font,system-ui);color:var(--pget-ink,#242428)}:host([hidden]){display:none!important}*{box-sizing:border-box}[hidden]{display:none!important}.rail{display:flex;align-items:center;justify-content:flex-end;gap:6px;height:40px}.actions{display:flex;align-items:center;gap:4px}.actions:empty{display:none}button,select,input{font:inherit;color:inherit}button{cursor:pointer}.action svg.material{fill:currentColor;stroke:none}.field{display:flex;align-items:center;gap:0;width:clamp(260px,29vw,410px);height:36px;border:1px solid var(--pget-strong);border-radius:10px;background:var(--pget-page);overflow:hidden}.field:focus-within{border-color:var(--pget-focus);box-shadow:0 0 0 2px var(--pget-accent-soft)}select{appearance:none;background:transparent url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2362626c' stroke-width='1.7'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") right 4px center/14px no-repeat;border:0;border-right:1px solid var(--pget-border);height:30px;padding:0 20px 0 8px;cursor:pointer;font-size:12px;min-width:0;max-width:98px;flex:none;border-radius:0}.operator{width:64px}input{min-width:0;flex:1 1 0;border:0;outline:0;background:transparent;padding:0 9px;height:34px;font-size:13px}input::placeholder{color:var(--pget-text-muted)}select:focus-visible,button:focus-visible{outline:2px solid var(--pget-focus);outline-offset:-2px}.search-button{flex:0 0 32px;width:32px;height:32px;border:0;border-radius:8px;background:transparent;color:var(--pget-icon);display:grid;place-items:center;padding:0}.search-button:hover{background:var(--pget-hover)}.search-button svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.7}select[data-pget-listbox-source]{display:none!important}.pget-listbox-trigger{display:inline-flex;align-items:center;justify-content:space-between;gap:4px;flex:0 0 auto;min-width:0;max-width:108px;height:32px;border:0;background:transparent;padding:5px 3px;margin:0 2px;border-radius:8px;font:620 13px/1.25 var(--pget-font);color:var(--pget-ink);cursor:pointer}.pget-listbox-trigger:hover{background:var(--pget-hover)}.pget-listbox-trigger svg{width:20px;height:20px;flex:0 0 20px;fill:currentColor;transition:transform 210ms ease}.pget-listbox-trigger[aria-expanded=true] svg{transform:rotate(180deg)}.pget-listbox-value{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.field{padding-inline:6px;gap:3px}.field input{text-align:left;padding-inline:6px}.pget-listbox-trigger[hidden]{display:none!important}select{background-image:none!important;padding-inline:8px!important}.pget-listbox-trigger{gap:0;min-width:32px;padding-inline:8px}.pget-listbox-trigger[aria-expanded=true]{background:var(--pget-hover)}.pget-listbox-trigger svg{display:none!important}@media(max-width:900px){.field{width:260px}.action{width:32px;flex-basis:32px}}`;
const rr=make('div','rail'),actionWrap=make('div','actions'),field=make('div','field'),mode=make('select'),op=make('select','operator'),input=make('input'),go=make('button','search-button pg-icon-button pg-mini-button');mode.setAttribute('aria-label','Що шукати');op.setAttribute('aria-label','Як шукати');input.type='search';input.setAttribute('aria-label','Пошук');go.type='button';go.title='Шукати';go.setAttribute('aria-label','Шукати');go.innerHTML='<svg class="pg-icon" viewBox="0 -960 960 960" aria-hidden="true"><path d="M380-320q-109 0-184.5-75.5T120-580q0-109 75.5-184.5T380-840q109 0 184.5 75.5T640-580q0 44-14 83t-38 69l224 224q11 11 11 28t-11 28q-11 11-28 11t-28-11L532-372q-30 24-69 38t-83 14Zm0-80q75 0 127.5-52.5T560-580q0-75-52.5-127.5T380-760q-75 0-127.5 52.5T200-580q0 75 52.5 127.5T380-400Z"/></svg>';field.append(mode,op,input,go);const filtersWrap=make('div','active-filters');filtersWrap.setAttribute('aria-label','Активні фільтри');rr.append(filtersWrap,field,actionWrap);sh.append(css,rr);const embeddedSkin=make('style');embeddedSkin.textContent=`.field{height:40px;padding-inline:6px;gap:4px;overflow:visible}.field .pget-listbox-trigger[data-pget-embedded-value]{display:inline-grid!important;place-items:center!important;flex:0 0 auto!important;width:auto!important;min-width:32px!important;max-width:112px!important;height:32px!important;margin:0!important;padding:0 6px!important;border-radius:9999px!important;justify-content:center!important;align-content:center!important;justify-items:center!important;align-items:center!important;grid-template-columns:minmax(0,1fr)!important;text-align:center!important}.field .pget-listbox-trigger[data-pget-embedded-value]>.pget-listbox-value{display:block!important;position:static!important;float:none!important;margin:0!important;padding:0!important;transform:none!important;text-align:center!important;line-height:1!important;justify-self:center!important;align-self:center!important;color:inherit!important;white-space:nowrap!important}.field .pget-listbox-trigger[hidden]{display:none!important}.field input{height:38px;padding-inline:8px;font-size:14px}`;sh.append(embeddedSkin);const filterSkin=make('style');filterSkin.textContent=`.active-filters{display:flex;align-items:center;gap:4px;max-width:min(330px,24vw);min-width:0;overflow:auto;scrollbar-width:none;height:40px;border:0;background:transparent}.active-filters:empty{display:none}.pg-listbox__chip{display:inline-flex;align-items:center;flex:0 0 auto;gap:3px;max-inline-size:100%;min-inline-size:0;padding:2px 3px 2px 8px;border:0;border-radius:6px;background:var(--pget-accent-soft);color:var(--pget-accent);font:600 12px/1.4 var(--pget-font);white-space:nowrap}.pg-listbox__chip-text{display:inline-block;max-inline-size:112px;min-inline-size:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pg-button--chip-remove{display:grid;place-items:center;flex:0 0 20px;inline-size:20px;min-inline-size:20px;block-size:22px;min-block-size:22px;padding:0;border:0;border-radius:9999px;background:transparent;color:currentColor;font:inherit;cursor:pointer}.pg-button--chip-remove:hover:not(:disabled){background:var(--pget-selected)}.pg-button--chip-remove:focus-visible{outline:2px solid var(--pget-focus);outline-offset:1px}.pg-button--chip-remove:disabled{opacity:.45}.pg-button--chip-remove>.pg-icon{display:block;inline-size:16px;block-size:16px;fill:currentColor}.search-button.pg-mini-button>svg{fill:currentColor!important;stroke:none!important;width:16px!important;height:16px!important}.field{padding-inline-start:10px;padding-inline-end:6px}.field input{padding-inline:10px}.field .pget-listbox-trigger[data-pget-embedded-value]:not(:disabled):is(:hover,:focus-visible,[aria-expanded=true]){background:color-mix(in srgb,var(--pget-accent) 20%,transparent)!important;color:var(--pget-accent)!important;box-shadow:0 2px 8px var(--pget-shadow)!important}`;sh.append(filterSkin);
const overflowButton=make('button','pg-listbox__chip pg-button--chip-more');overflowButton.type='button';overflowButton.hidden=true;overflowButton.setAttribute('aria-haspopup','dialog');overflowButton.setAttribute('aria-expanded','false');overflowButton.setAttribute('aria-label','Показати всі активні фільтри');const filterTray=make('div','filter-tray');filterTray.hidden=true;filterTray.setAttribute('role','dialog');filterTray.setAttribute('aria-label','Активні фільтри');filterTray.id='pget-filter-tray';overflowButton.setAttribute('aria-controls',filterTray.id);sh.append(filterTray);let chips=[],trayOpen=false;
const overflowStyle=make('style');overflowStyle.textContent=`.active-filters{flex:0 0 auto;max-width:none;overflow:visible;min-width:0}.field{flex:0 1 auto;min-width:210px}.actions{flex:0 0 auto}.pg-button--chip-more{flex:0 0 auto;min-height:26px;padding:4px 8px;cursor:pointer;justify-content:center}.pg-button--chip-more:hover{background:var(--pget-hover)}.filter-tray .pg-listbox__chip-text{max-inline-size:unset;white-space:normal;overflow-wrap:anywhere}.filter-tray{position:fixed;z-index:1;display:flex;flex-wrap:wrap;align-content:flex-start;gap:6px;width:min(360px,calc(100vw - 16px));max-height:min(300px,calc(100vh - 80px));overflow:auto;padding:8px;background:var(--pget-page);border:1px solid var(--pget-strong);border-radius:12px;box-shadow:0 10px 24px var(--pget-shadow)}.filter-tray .pg-listbox__chip{max-inline-size:100%}.filter-tray .pg-listbox__chip-text{max-inline-size:280px}`;sh.append(overflowStyle);
function positionTray() {
 if (!trayOpen) return;
 const anchor = overflowButton.getBoundingClientRect();
 filterTray.style.left = Math.max(8, Math.min(anchor.left, innerWidth - filterTray.offsetWidth - 8)) + 'px';
 filterTray.style.top = anchor.bottom + 6 + 'px';
}
function layoutFilters() {
 if (!chips.length) return;
 overflowButton.textContent = '+' + chips.length;
 overflowButton.hidden = false;
 for (const chip of chips) chip.hidden = false;
 const workspaceLeft = document.querySelector('[data-pget-workspace]')?.getBoundingClientRect().left || 0;
 const searchWidth = field.hidden ? 0 : field.getBoundingClientRect().width;
 const available = Math.max(0, Math.min(330, innerWidth - workspaceLeft - 58 - 120 - searchWidth - actionWrap.getBoundingClientRect().width - 24));
 const overflowWidth = overflowButton.getBoundingClientRect().width + 4;
 let visible = 0;
 let used = 0;
 for (const chip of chips.slice(0, 3)) {
  const width = chip.getBoundingClientRect().width + 4;
  const reserve = visible + 1 < chips.length ? overflowWidth : 0;
  if (used + width + reserve > available) break;
  used += width;
  visible++;
 }
 chips.forEach((chip, index) => { chip.hidden = index >= visible; });
 const remaining = chips.length - visible;
 overflowButton.textContent = '+' + remaining;
 overflowButton.hidden = remaining === 0;
 if (overflowButton.hidden) closeTray();
 else positionTray();
}
function closeTray(restoreFocus = false) {
 if (!trayOpen) return;
 trayOpen = false;
 filterTray.hidden = true;
 overflowButton.setAttribute('aria-expanded', 'false');
 if (restoreFocus && !overflowButton.hidden) overflowButton.focus({preventScroll:true});
}
overflowButton.addEventListener('click', () => {
 if (trayOpen) {
  closeTray(true);
  return;
 }
 trayOpen = true;
 filterTray.hidden = false;
 overflowButton.setAttribute('aria-expanded', 'true');
 positionTray();
 filterTray.querySelector('button')?.focus({preventScroll:true});
});
document.addEventListener('pointerdown', e => {
 if (trayOpen && !e.composedPath().includes(filterTray) && !e.composedPath().includes(overflowButton)) closeTray();
}, true);
document.addEventListener('keydown', e => {
 if (globalThis.PGETTextCleanup?.active && e.key === 'Insert') { e.preventDefault(); return; }
 if (trayOpen && e.key === 'Escape') {
  e.stopPropagation();
  closeTray(true);
 }
}, true);

let oldFilterItems = [];
function renderActiveFilters(bar) {
 const source = bar.querySelector('.applyFilter,[data-action="apply-filter"]')
  || bar.closest('header')?.querySelector('.applyFilter,[data-action="apply-filter"]');
 const items = source && !source.matches('.displayNone,[hidden]') ? [...source.children].map(node => {
  const name = clean(node.querySelector('.name')?.textContent).replace(/[:\s]+$/u, '');
  const value = clean(node.querySelector('.value')?.textContent).replace(/^[:\s]+/u, '');
  return {
   button: node.querySelector('button[data-name],button[onclick*="cancelValue"],button'),
   label: [name, value].filter(Boolean).join(': ') || clean([...node.childNodes].filter(child => child.nodeType !== Node.ELEMENT_NODE || !child.matches('button')).map(child => child.textContent).join(' '))
  };
 }).filter(item => item.button && !item.button.disabled) : [];
 if (items.length === oldFilterItems.length && items.every((item, i) =>
  item.button === oldFilterItems[i].button && item.label === oldFilterItems[i].label)) return;
 oldFilterItems = items;
 const previouslyFocused = [...filterTray.querySelectorAll('button')].indexOf(sh.activeElement);
 chips = items.map(item => filterChip(item, false));
 filtersWrap.replaceChildren(...chips, ...(chips.length ? [overflowButton] : []));
 filterTray.replaceChildren(...items.map(item => filterChip(item, true)));
 if (!chips.length) closeTray();
 if (trayOpen && previouslyFocused >= 0) {
  const buttons = filterTray.querySelectorAll('button');
  buttons[Math.min(previouslyFocused, buttons.length - 1)]?.focus({preventScroll:true});
 }
}
function filterChip(item, inTray) {
 const chip = make('span', 'pg-listbox__chip');
 const label = make('span', 'pg-listbox__chip-text');
 const button = make('button', 'pg-listbox__chip-remove pg-button pg-button--chip-remove');
 label.textContent = item.label;
 button.type = 'button';
 button.setAttribute('aria-label', 'Скинути фільтр: ' + item.label);
 button.innerHTML = '<svg class="pg-icon" viewBox="0 -960 960 960" aria-hidden="true"><path d="M480-424 284-228q-11 11-28 11t-28-11q-11-11-11-28t11-28l196-196-196-196q-11-11-11-28t11-28q11-11 28-11t28 11l196 196 196-196q11-11 28-11t28 11q11 11 11 28t-11 28L536-480l196 196q11 11 11 28t-11 28q-11 11-28 11t-28-11L480-424Z"/></svg>';
 button.addEventListener('click', () => {
  if (item.button.isConnected && !item.button.disabled) item.button.click();
 });
 if (!inTray) label.addEventListener('pointerenter', () => {
  if (label.scrollWidth > label.clientWidth) label.setAttribute('data-pg-tooltip', item.label);
  else label.removeAttribute('data-pg-tooltip');
 });
 chip.append(label, button);
 return chip;
}

function optionList(el,items){el.replaceChildren(...items.map(([v,label,disabled])=>{const o=make('option');o.value=v;o.textContent=label;o.disabled=!!disabled;return o;}));}
function operatorOf(x,bar){const name=x.getAttribute('name')||x.getAttribute('data-name');return [...bar.querySelectorAll('select:not([multiple])')].find(q=>name&&[q.name,q.getAttribute('data-name')].includes('spec-'+name))||(()=>{for(let n=x;n&&n!==bar;n=n.parentElement){const prev=n.previousElementSibling;if(prev?.matches('select:not([multiple])'))return prev;if(prev?.querySelectorAll('select').length===1&&!prev.querySelector('input,button'))return prev.querySelector('select');if(n.parentElement?.querySelectorAll('input:not([type=hidden])').length>1)break;}const preceding=[...bar.querySelectorAll('select:not([multiple])')].filter(q=>!q.closest('[data-pget-quick-mode]')&&(q.compareDocumentPosition(x)&Node.DOCUMENT_POSITION_FOLLOWING));return preceding.at(-1)||null;})();}
function modeLabel(x){const t=x.placeholder||x.name||'Пошук';return /extid/i.test(t)?'extID':/артикул|sku|code/i.test(t)?'Артикул':/\bID\b/i.test(t)?'ID':/name|назв/i.test(t)?'Назва':t.replace(/^Пошук\s*(по|за)?\s*/i,'');}
function active(){return searchInputs[activeIndex];}
function refreshMode(){const e=active();if(!e)return;mode.value=String(activeIndex);input.value=e.input.value;searchClear?.sync();input.placeholder=e.input.placeholder||'Пошук';const native=e.op;op.hidden=!native;if(native){optionList(op,[...native.options].map(o=>[o.value,o.textContent,o.disabled]));op.value=native.value;op.disabled=native.disabled;}mode.hidden=searchInputs.length<2;globalThis.PGETListbox?.refresh(mode);globalThis.PGETListbox?.refresh(op);}
function forward(){const e=active();if(!e)return;if(e.input.value!==input.value){e.input.value=input.value;e.input.dispatchEvent(new Event('input',{bubbles:true}));}if(e.op&&!op.hidden&&e.op.value!==op.value){e.op.value=op.value;e.op.dispatchEvent(new Event('change',{bubbles:true}));}}
mode.addEventListener('change',()=>{activeIndex=Number(mode.value);refreshMode();input.focus();});op.addEventListener('change',forward);input.addEventListener('input',forward);input.addEventListener('change',()=>{forward();active()?.input.dispatchEvent(new Event('change',{bubbles:true}));});
function submit(){const e=active();if(!e||!e.input.isConnected)return;forward();const n=e.input;const ev=type=>new KeyboardEvent(type,{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true});if(!n.dispatchEvent(ev('keydown'))||!n.dispatchEvent(ev('keypress')))return;const form=n.form||n.closest('form');const submitter=(form||n.closest('[data-type=form]'))?.querySelector('button[type=submit],input[type=submit],button:not([type]),button[onclick*=submitDataForm]');if(submitter&&!submitter.disabled)submitter.click();else if(form)form.requestSubmit();else n.dispatchEvent(ev('keyup'));}
go.addEventListener('click',submit);input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();submit();}});
const headerActionIcons = {
 reload: 'M480-120q-150 0-255-105T120-480q0-150 105-255t255-105q93 0 177.5 45T792-672v-128h80v280H592v-80h160q-37-72-109-116t-163-44q-117 0-198.5 81.5T200-480q0 117 81.5 198.5T480-200q95 0 173.5-54T760-392h84q-30 120-130.5 196T480-120Z',
 help: 'M480-280q17 0 28.5-11.5T520-320v-160q0-17-11.5-28.5T480-520q-17 0-28.5 11.5T440-480v160q0 17 11.5 28.5T480-280Zm0-320q17 0 28.5-11.5T520-640q0-17-11.5-28.5T480-680q-17 0-28.5 11.5T440-640q0 17 11.5 28.5T480-600Zm0 520q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z',
 syncPages: 'M120-310v-80h566l-125-125 57-57 222 222-222 222-57-57 125-125H120Zm222-78L120-610l222-222 57 57-125 125h566v80H274l125 125-57 57Z',
 save: 'M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h462l178 178v462q0 33-23.5 56.5T760-120H200Zm0-80h560v-428L628-760H200v560Zm280-40q50 0 85-35t35-85q0-50-35-85t-85-35q-50 0-85 35t-35 85q0 50 35 85t85 35ZM240-520h360v-200H240v200Z',
};
function headerAction(source) {
 const action = source.getAttribute('data-action');
 const nativeLabel = clean(source.getAttribute('aria-label') || source.title || source.getAttribute('data-pget-native-hint') || source.textContent);
 let kind = '';
 let label = nativeLabel;
 if (/\bsyncSite\.page\s*\(/.test(source.getAttribute('onclick') || '')) {
  kind = 'syncPages';
  label = 'Синхронізувати сторінки із сайтом';
 } else if (action === 'table-help' || source.matches('.la-info') || /help|інформац/i.test(nativeLabel)) {
  kind = 'help';
  label = 'Довідка таблиці';
 } else if (action === 'table-reload' || /reload|оновити/i.test(nativeLabel)) {
  kind = 'reload';
  label = 'Оновити таблицю';
  const shortcut = nativeLabel.match(/\[[^\]]+\]$/)?.[0];
  if (shortcut) label += ' ' + shortcut;
 } else if (action === 'table-sort' || /sort/i.test(nativeLabel)) {
  const saving = source.matches('.la-save') || /^(?:save|зберегти)/i.test(nativeLabel);
  kind = saving ? 'save' : 'sort';
  label = saving ? 'Зберегти порядок рядків' : 'Змінити порядок рядків';
 }
 return {source, kind, label: label || 'Дія Etalon'};
}
function createHeaderAction({source, kind, label}) {
 const button = make('button', 'action pg-icon-button pg-mini-button');
 button.type = 'button';
 button.setAttribute('aria-label', label);
 button.setAttribute('data-pg-tooltip', label);
 button.setAttribute('data-pg-tooltip-always', '');
 if (kind === 'sort') {
  const icon = globalThis.PGETTableSortIcon();
  icon.classList.add('material', 'pg-icon');
  button.append(icon);
 } else if (headerActionIcons[kind]) {
  button.innerHTML = '<svg class="material pg-icon" viewBox="0 -960 960 960" aria-hidden="true"><path d="' + headerActionIcons[kind] + '"/></svg>';
 } else {
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="6" cy="12" r="1"/><circle cx="18" cy="12" r="1"/></svg>';
 }
 button.addEventListener('click', () => {
  if (source.isConnected && !source.disabled && source.getAttribute('aria-disabled') !== 'true') source.click();
 });
 return button;
}
function syncHeaderActions(sources) {
 const actions = sources.map(headerAction);
 if (actions.length !== oldActions.length || actions.some((action, i) =>
  action.source !== oldActions[i].source || action.kind !== oldActions[i].kind || action.label !== oldActions[i].label)) {
  oldActions = actions;
  actionWrap.replaceChildren(...actions.map(createHeaderAction));
 }
 actions.forEach(({source}, i) => {
  actionWrap.children[i].disabled = !!source.disabled || source.getAttribute('aria-disabled') === 'true';
 });
}
function renderCollectionTabs(section) {
 const items = section?.tabs || [];
 const signature = JSON.stringify(items);
 if (signature === lastTabs) return;
 lastTabs = signature;
 sectionTabs.hidden = items.length < 2;
 root.toggleAttribute('data-pget-section-tabs', !sectionTabs.hidden);
 if (section) set(sectionTabs, 'aria-label', section.name);
 sectionTabs.replaceChildren(...items.map(item => {
  const tab = make('a', 'pg-tabs__tab');
  tab.textContent = item.name;
  tab.href = item.href;
  if (item.current) {
   set(tab, 'aria-current', 'page');
   tab.addEventListener('click', event => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) event.preventDefault();
   });
  }
  return tab;
 }));

}
function header(){const bar=document.querySelector('[data-pget-header] [data-id=eHeaderAfter]');if(!bar){title.hidden=rail.hidden=true;renderCollectionTabs(null);return;}
 const native=bar.querySelector('[data-pget-page-heading]')||bar.querySelector('h1,h2');let name=clean(document.title.split('|')[0]);if(native){const c=native.cloneNode(true);c.querySelectorAll('.count,button,input,select,svg,[data-pget-header-counter]').forEach(x=>x.remove());const t=clean(c.textContent).replace(/(?:^|\s)\d[\d., ]*\s*з\s*\d[\d., ]*\s*$/i,'').trim();if(t&&!/^[\d\s.,]+$/.test(t))name=t.replace(/\s*\d+\s*(?:з|of)\s*\d+\s*$/i,'');}
 const plain=bar.cloneNode(true);plain.querySelectorAll('button,input,select,svg,style,.applyFilter,[data-pget-quick-mode]').forEach(x=>x.remove());const allText=clean(plain.textContent);const pair=allText.match(/(\d[\d.,\u00a0 ]*)\s*з\s*(\d[\d.,\u00a0 ]*)/i);const counters=[...bar.querySelectorAll('.count,[data-pget-header-counter]')].filter(x=>!x.closest('.applyFilter,button,form')&&!x.parentElement?.closest('.count'));const counterText=pair?pair[1].trim()+' з '+pair[2].trim():clean(counters.map(x=>x.textContent).join(' з '));
 const section=globalThis.PGETShell?.collectionTabs();renderCollectionTabs(section);if(section)name=section.name;
 const sig=name+'|'+counterText;if(sig!==lastTitle){lastTitle=sig;titleText.textContent=name;counts.replaceChildren();const nums=counterText.match(/\d[\d.,\u00a0 ]*/g)||[];nums.forEach((n,i)=>{if(i)counts.append(document.createTextNode('з'));const b=make('span','pget-title-badge');b.textContent=n.trim();counts.append(b);});}title.hidden=!name;
 const found=[...bar.querySelectorAll('input:not([type]),input[type=text],input[type=search]')].filter(x=>!x.disabled&&!x.readOnly&&(x.hasAttribute('data-pget-header-search')||/пошук|search|поиск/i.test(x.placeholder||'')));if(sourceBar!==bar||found.length!==searchInputs.length||found.some((x,i)=>x!==searchInputs[i]?.input)){const old=active()?.input.placeholder;searchInputs=found.map(x=>({input:x,op:operatorOf(x,bar)}));activeIndex=Math.max(0,searchInputs.findIndex(x=>x.input.placeholder===old));optionList(mode,searchInputs.map((e,i)=>[String(i),modeLabel(e.input)]));refreshMode();}
 if(!searchClear&&globalThis.PGETSearchClear){searchClear=globalThis.PGETSearchClear.attach(input,go);const st=make('style');st.textContent=globalThis.PGETSearchClear.css;sh.append(st);}searchClear?.sync();if(globalThis.PGETListbox){globalThis.PGETListbox.project(mode,true);globalThis.PGETListbox.project(op,true);globalThis.PGETListbox.refresh(mode);globalThis.PGETListbox.refresh(op);}field.hidden=!searchInputs.length;sourceBar=bar;renderActiveFilters(bar);const actions=[...bar.querySelectorAll('button,a[role=button]')].filter(e=>!e.closest('.applyFilter,[data-action="apply-filter"],[data-mode=hidden],.displayNone,[data-pget-quick-hidden]')&&!e.matches('[data-action=row-add],[title*="[Insert]"],[data-pget-native-apply],button[type=submit]')&&!e.hidden&&getComputedStyle(e).display!=='none');
 syncHeaderActions(actions);
 rail.hidden=field.hidden&&!actions.length&&!chips.length;layoutFilters();set(bar,'data-pget-independent-source');const rightEdge=rail.hidden?58:innerWidth-rail.getBoundingClientRect().left+8;title.style.setProperty('--pget-title-right',rightEdge+'px');
}

function create(){const table=document.querySelector('[data-pget-main-table]');const bar=document.querySelector('[data-pget-header] [data-id=eHeaderAfter]');const sel='[data-action="row-add"],button[title*="[Insert]"],button[title="Row Add"]';const a=table?.tHead?.querySelector(sel)||bar?.querySelector(sel);if(addSource!==a){addSource?.removeAttribute('data-pget-native-add');addSource=a||null;}if(addSource)set(addSource,'data-pget-native-add');fab.hidden=!addSource;fab.disabled=!!addSource?.disabled;}
// Apply the link skin to the native content links; never change target or href.
function links(){for(const a of document.querySelectorAll('[data-pget-main-table] tbody a[href]'))if(clean(a.textContent)&&!a.matches('[data-action],[role=button]')&&!a.closest('[data-pget-photo-cell]'))set(a,'data-pget-v6-link');}
// Interactive clipped-text hint: same V6 palette, but selectable and fixed to its owner.
const tip=make('div');tip.id='pget-name-tooltip';tip.className='pg-tooltip';tip.hidden=true;tip.setAttribute('role','tooltip');root.append(tip);let target=null,hideTimer,showTimer;
function dismiss(){clearTimeout(showTimer);clearTimeout(hideTimer);tip.hidden=true;tip.classList.remove('pg-tooltip--visible');target=null;}
function hideSoon(){clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(!tip.matches(':hover')&&!target?.matches(':hover')&&!tip.contains(document.activeElement))dismiss();},250);}
const cellSelector='[data-pget-main-table] :is(td,th)';
function clipped(el){return el.clientWidth>0&&el.scrollWidth>el.clientWidth+1||el.clientHeight>0&&el.scrollHeight>el.clientHeight+1;}
function textForCell(cell){if(cell.colSpan>1||cell.querySelector('form,[data-type=form],input:not([type=hidden]),textarea,select,[contenteditable=true]')||cell.closest('[data-pget-media-cell],[data-pget-generic-id-cell],[data-pget-product-kind=id],[data-pget-repeated-header]'))return '';const content=cell.querySelector('[data-pget-name-text],.pget-sort-label')||cell;if(!clipped(content)&&!clipped(cell)&&![...cell.querySelectorAll('span,div,a')].some(e=>e.textContent.trim()&&clipped(e)))return '';const copy=content.cloneNode(true);copy.querySelectorAll('svg,button:not([data-pget-sort-button]),input,select,textarea,[data-pget-original-link-content],[data-pget-sort-source]').forEach(e=>e.remove());return clean(copy.textContent);}
function show(cell){dismiss();if(!root.hasAttribute('data-pget-shell'))return;const text=textForCell(cell);if(!text)return;target=cell;showTimer=setTimeout(()=>{if(target!==cell||!cell.isConnected)return;document.dispatchEvent(new Event('pget-clipped-tooltip'));tip.textContent=text;tip.hidden=false;const r=cell.getBoundingClientRect(),t=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(r.left,innerWidth-t.width-8))+'px';tip.style.top=(r.bottom+t.height+8<=innerHeight?r.bottom+4:Math.max(8,r.top-t.height-4))+'px';requestAnimationFrame(()=>{if(target===cell)tip.classList.add('pg-tooltip--visible');});},140);}
tip.addEventListener('pointerenter',()=>clearTimeout(hideTimer));tip.addEventListener('pointerleave',hideSoon);function onCellPointer(e){const cell=e.target.closest?.(cellSelector);if(cell&&cell!==target&&!e.target.closest('button:not([data-pget-sort-button]),input,select,textarea,[data-pget-photo-cell],[data-pget-product-kind=links],[data-pget-count-icon],[data-pget-generic-media-icon],[data-pget-header-caption],[data-pg-tooltip-always]'))show(cell);}
document.addEventListener('pointerover',onCellPointer,true);document.addEventListener('pointermove',onCellPointer,true);document.addEventListener('pointerout',e=>{if(target&&e.target.closest?.(cellSelector)===target&&!target.contains(e.relatedTarget)&&!tip.contains(e.relatedTarget))hideSoon();},true);document.addEventListener('scroll',e=>{if(!tip.contains(e.target))dismiss();},true);document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();});
function repeatedFooter(t){const head=t.tHead&&[...t.tHead.rows].findLast(r=>r.querySelector('th'));const label=e=>clean(e.querySelector('.pget-sort-label')?.textContent||e.textContent).toLowerCase();const tail=[...(t.tFoot?.rows||[]),...Array.from(t.tBodies,b=>b.rows[b.rows.length-1]).filter(Boolean)];for(const row of tail){const repeat=!!head&&row!==head&&row.cells.length===head.cells.length&&[...row.cells].every((c,i)=>c.colSpan===1&&label(c)===label(head.cells[i]))&&[...row.cells].some(c=>c.tagName==='TH'||clean(c.textContent));if(repeat)set(row,'data-pget-repeated-header');else row.removeAttribute('data-pget-repeated-header');}}
function table(){const t=document.querySelector('[data-pget-main-table]');if(!t||!t.tHead)return;repeatedFooter(t);const hs=[...t.tHead.rows].findLast(r=>r.querySelector('th'))?.cells;if(!hs?.length)return;const headers=[...hs];const idx=headers.findIndex(h=>h.getAttribute('data-pget-product-kind')==='name'||/^(name\s*short|назва(?:\s+(?:товару|укр|рос))?|название|name|title|заголовок)$/i.test(clean(h.querySelector('.pget-sort-label')?.textContent||h.textContent)));if(idx<0)return;set(t,'data-pget-fit-table');for(const row of [...t.tHead.rows,...[...t.tBodies].flatMap(b=>[...b.rows])]){if(row.cells.length!==headers.length||[...row.cells].some(c=>c.colSpan!==1))continue;const cell=row.cells[idx];set(cell,'data-pget-name-cell');if(row.parentElement.tagName==='TBODY'&&!cell.querySelector('input,textarea,select,button,[contenteditable=true]')){let wrap=cell.querySelector(':scope > [data-pget-name-text]');if(!wrap){wrap=make('span');set(wrap,'data-pget-name-text');while(cell.firstChild)wrap.append(cell.firstChild);cell.append(wrap);}}}
 const rows = [...t.tBodies].flatMap(body => [...body.rows]).filter(row =>
  row.cells.length === headers.length && [...row.cells].every(cell => cell.colSpan === 1));
 layoutTableColumns(t, headers, idx, rows);
}
function columnTitle(header) {
 return clean(header.querySelector('.pget-sort-label')?.textContent || header.textContent);
}
function priceColumnRole(label) {
 if (/^(?:ext\s*id|bar\s*code|штрихкод)$/i.test(label)) return 'hidden';
 if (/^(?:артикул|sku)$/i.test(label)) return 'sku';
 if (/^(?:властивості|properties)$/i.test(label)) return 'properties';
 return '';
}
function setPriceColumns(table, labels, rows) {
 const roles = labels.map(priceColumnRole);
 const apply = cells => {
  if (cells.length !== roles.length) return;
  roles.forEach((role, i) => {
   if (role) set(cells[i], 'data-pget-price-column', role);
   else cells[i].removeAttribute('data-pget-price-column');
  });
 };
 for (const row of [...table.tHead.rows, ...rows, ...(table.tFoot?.rows || [])]) {
  if ([...row.cells].every(cell => cell.colSpan === 1)) apply(row.cells);
 }
 for (const group of table.querySelectorAll(':scope > colgroup')) {
  if ([...group.children].every(col => col.span === 1)) apply(group.children);
 }
}
function measuredColumnWidth(rows, index, minimum) {
 let width = minimum;
 for (const row of rows) {
  const cell = row.cells[index];
  const value = clean(cell.querySelector('[data-pget-copyable-id]')?.textContent || cell.textContent);
  width = Math.max(width, value.length * 8 + 28);
 }
 return width;
}
function layoutTableColumns(table, headers, nameIndex, rows) {
 const labels = headers.map(columnTitle);
 const tableName = table.getAttribute('data-name');
 const price = tableName === 'price';
 if (price) setPriceColumns(table, labels, rows);
 const visible = headers.filter(h => !h.hasAttribute('data-pget-hide-extid') && h.getAttribute('data-pget-price-column') !== 'hidden');
 const columns = visible.map(header => {
  const index = header.cellIndex;
  const label = labels[index];
  const role = header.getAttribute('data-pget-price-column');
  const kind = header.dataset.pgetProductKind;
  if (index === nameIndex) return {width: 0};
  if (role === 'sku') return {width: measuredColumnWidth(rows, index, 116), fixed: true};
  if (role === 'properties') return {width: 250, fixed: true};
  if (/^(?:id(?: товару)?|rztk\s*id|ext\s*id)$/i.test(label)) {
   return {width: measuredColumnWidth(rows, index, /^ID$/i.test(label) && !price ? 66 : 80), fixed: true};
  }
  if (globalThis.PGETProductLayout.isCategoryMediaHeader(header)) return {width: 104, fixed: true};
  if ((tableName === 'optionSet' && label === 'Media') || (tableName === 'propertySet' && label === 'Панель')) {
   return {width: 124, fixed: true};
  }
  if (header.hasAttribute('data-pget-category-photo-slot')) return {width: 72};
  if (['stock','variants','links'].includes(kind)) return {width: 48};
  if (index === 0) return {width: 44};
  if (/категор|category/i.test(label)) return {width: 160};
  if (/вітрин|посилання|target/i.test(label)) return {width: 44};
  if (/сорт|sort/i.test(label)) return {width: 62};
  if (/актив|active/i.test(label)) return {width: 76};
  if (header.querySelector('.la-image,.la-images,[title="Images Show"]') ||
      visible.length > 4 && [...table.tBodies].some(body => body.rows[0]?.cells[index]?.hasAttribute('data-pget-photo-cell'))) return {width: 66};
  return {width: label ? Math.min(116, Math.max(68, label.length * 7 + 22)) : 72};
 });
 const sum = columns.reduce((total, column) => total + column.width, 0);
 const width = table.parentElement.getBoundingClientRect().width || table.getBoundingClientRect().width || 1000;
 const cap = price ? 1 : Math.min(1, Math.max(.35, (width - 100) / Math.max(1, sum)));
 visible.forEach((header, index) => {
  const column = columns[index];
  const value = header.cellIndex === nameIndex ? 'auto' :
   Math.max(30, Math.floor(column.width * (column.fixed ? 1 : cap))) + 'px';
  if (header.style.getPropertyValue('--pget-column-width') !== value) header.style.setProperty('--pget-column-width', value);
 });
 if (price) {
  const minimum = sum + 180 + 'px';
  if (table.style.getPropertyValue('--pget-price-min-width') !== minimum) table.style.setProperty('--pget-price-min-width', minimum);
 }
}
// Keep native action nodes and their handlers in place.
const groupedActions = new Set();
const rowAction = e => /^(?:row|cell)[- ](?:edit[- ])?(?:reload|save(?:[- ](?:and[- ])?close)?|close)$/i.test(e.getAttribute('data-action') || '')
 || /^(?:Row|Cell) (?:Reload|Save(?: & Close)?|Close)$/i.test(e.title || e.getAttribute('data-pget-native-hint') || '');
const rteAction = e => /^(?:Code|Paragraph|Bold|Italic|Heading [123]|Unordered List|Ordered List|Link|Undo|Redo)$/i.test(e.title || e.getAttribute('data-pget-native-hint') || '');
const iconActionSelector = 'button, a[href], [role="button"]';
function inlineIconAction(element) {
 return element.matches(iconActionSelector) && !clean(element.textContent)
  && !!element.querySelector('svg, i, [class^="la-"], [class*=" la-"]');
}
function syncGroups(enabled) {
 const next = new Set();
 if (enabled) {
  const parents = new Set();
  for (const button of document.querySelectorAll('[data-pget-main-table] button,[data-type="form"] button')) {
   if (rowAction(button) || rteAction(button)) parents.add(button.parentElement);
  }
  for (const action of document.querySelectorAll('[data-pget-main-table] [data-pget-name-cell] :is(' + iconActionSelector + ')')) {
   if (inlineIconAction(action)) parents.add(action.parentElement);
  }
  for (const parent of parents) {
   const children = [...parent.children].filter(child => !child.matches('[hidden],.displayNone'));
   const first = children[0];
   if (first?.matches('button') && (rowAction(first) || rteAction(first))) {
    const test = rowAction(first) ? rowAction : rteAction;
    if (children.length > 1 && children.every(child => child.matches('button') && test(child))) {
     markGroup(children, 'editor', next);
     continue;
    }
   }
   if (!parent.closest('[data-pget-name-cell]')) continue;
   let run = [];
   for (const child of children) {
    if (inlineIconAction(child)) run.push(child);
    else {
     if (run.length > 1) markGroup(run, 'inline', next);
     run = [];
    }
   }
   if (run.length > 1) markGroup(run, 'inline', next);
  }
 }
 for (const action of groupedActions) if (!next.has(action)) {
  action.removeAttribute('data-pget-group-button');
  action.removeAttribute('data-pget-group-edge');
 }
 groupedActions.clear();
 for (const action of next) groupedActions.add(action);
}
function markGroup(actions, kind, next) {
 for (const [index, action] of actions.entries()) {
  const edge = index === 0 ? 'start' : index === actions.length - 1 ? 'end' : 'middle';
  set(action, 'data-pget-group-button', kind);
  set(action, 'data-pget-group-edge', edge);
  next.add(action);
 }
}
let queued=false;function sync(){queued=false;if(!root.hasAttribute('data-pget-shell')){title.hidden=fab.hidden=rail.hidden=true;renderCollectionTabs(null);syncGroups(false);closeTray();clearAside();dismiss();for(const row of document.querySelectorAll('[data-pget-repeated-header]'))row.removeAttribute('data-pget-repeated-header');for(const e of document.querySelectorAll('[data-pget-name-text]')){e.before(...e.childNodes);e.remove();}for(const e of document.querySelectorAll('[data-pget-name-cell],[data-pget-v6-link],[data-pget-fit-table]')){for(const k of ['data-pget-name-cell','data-pget-v6-link','data-pget-fit-table'])e.removeAttribute(k);}for(const e of document.querySelectorAll('th[style*="--pget-column-width"]')){e.style.removeProperty('--pget-column-width');if(!e.getAttribute('style'))e.removeAttribute('style');}return;}header();create();filter();links();table();syncGroups(true);}
function queue(){if(!queued){queued=true;requestAnimationFrame(sync);}}new MutationObserver(records=>{if(records.some(r=>!globalThis.PGETRowEditor?.owns(r.target)))queue();}).observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-pget-shell','data-pget-aside-mode','data-pget-aside','data-pget-main-table','data-pget-page-heading','data-pget-quick-hidden','data-pget-photo-cell','class','href','title','disabled','checked','aria-label','aria-disabled','data-action','onclick']});window.addEventListener('resize',()=>{closeTray();queue();});document.addEventListener('change',e=>{if(!globalThis.PGETRowEditor?.owns(e.target))queue();},true);queue();
})();
