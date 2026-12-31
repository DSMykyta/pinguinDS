// Pinguin V6 shell adapter: original Etalon nodes remain mounted. Sidebar is
// rendered independently from the native nav tree to avoid its horizontal CSS.
(() => {
 'use strict'; if(window!==window.top)return;
 const html=document.documentElement; let enabled=true,compact=innerWidth<=1080,nodes=null,pending=false,signature='',sources=[],panels=[],timer;
 try{enabled=sessionStorage.getItem('pget-shell-off')!=='1';}catch{}
 const marks=['data-pget-shell-ancestor','data-pget-header-counter','data-pget-quick-hidden','data-pget-quick-layout','data-pget-quick-branch','data-pget-quick-operator','data-pget-quick-active','data-pget-header-title-group','data-pget-header-search-group','data-pget-header-search','data-pget-footer-version','data-pget-footer-copyright','data-pget-home-link','data-pget-pagination-source','data-pget-page-heading','data-pget-main-table','data-pget-table-path','data-pget-navigation','data-pget-header','data-pget-workspace','data-pget-footer','data-pget-filter-aside','data-pget-native-filter'];
 const host=document.createElement('div');host.id='pget-shell-tools';const shadow=host.attachShadow({mode:'open'});
 const style=document.createElement('style');style.textContent=`
 :host{all:initial;position:fixed;inset:0;z-index:120;pointer-events:none;font:14px/1.5 var(--pget-font,system-ui,sans-serif);color:var(--pget-ink,#242428)}*{box-sizing:border-box}[hidden]{display:none!important}button,a{font:inherit;color:inherit}button{cursor:pointer}a{text-decoration:none}button:focus-visible,a:focus-visible{outline:2px solid var(--pget-focus);outline-offset:-2px}svg{width:20px;height:20px;flex:0 0 20px;fill:currentColor;pointer-events:none}.sidebar{position:absolute;inset:0 auto 0 0;width:var(--pget-left);display:flex;flex-direction:column;padding:10px 8px 12px;gap:0;background:var(--pget-page);pointer-events:auto;transition:width 340ms cubic-bezier(.22,1,.36,1);overflow:hidden}.top{display:flex;align-items:center;gap:9px;padding-bottom:16px;min-width:0}.brand{font-size:15px;letter-spacing:-.03em;font-weight:620;white-space:nowrap;overflow:hidden;transition:opacity 150ms ease}.brand span{font-weight:400;letter-spacing:0}.nav{display:flex;flex-direction:column;gap:2px;flex:1;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--pget-strong) transparent}.bottom{display:flex;padding-top:8px}.icon-button{display:grid;place-items:center;flex:0 0 40px;width:40px;height:40px;padding:0;border:0;border-radius:10px;background:transparent;color:var(--pget-icon);transition:background-color 150ms ease,color 150ms ease,transform 110ms ease}.icon-button:hover{background:var(--pget-hover);color:var(--pget-ink)}.icon-button:active{transform:scale(.94)}.right{position:absolute;top:10px;right:8px;display:flex;gap:4px;pointer-events:auto}.item{display:flex;align-items:center;justify-content:flex-start;gap:12px;min-height:40px;flex:0 0 auto;width:100%;min-width:0;padding:0 11px;border:0;border-radius:10px;background:transparent;color:var(--pget-ink);text-align:left;line-height:1.4;white-space:nowrap;overflow:hidden;font-size:13px}.item .name{overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}.item:hover,.item[aria-expanded=true],.item:focus-visible{background:var(--pget-accent-soft);color:var(--pget-accent)}.item[aria-current=page]{background:var(--pget-accent-soft);color:var(--pget-accent);font-weight:600}.item svg{color:var(--pget-icon)}.item[aria-current=page] svg{color:var(--pget-accent)}.item .arrow{width:16px;height:16px;flex:0 0 16px}.compact .brand,.compact .nav>.item .name,.compact .nav>.item .arrow{display:none}.compact .nav>.item{width:40px;gap:0;padding:0 10px}.compact .top{gap:0}.panel{position:fixed;pointer-events:auto;display:grid;gap:2px;width:max-content;min-width:170px;max-width:min(360px,calc(100vw - 16px));max-height:min(320px,calc(100vh - 16px));overflow:auto;padding:5px;border:1px solid var(--pget-border);border-radius:12px;background:var(--pget-surface);box-shadow:0 8px 20px var(--pget-shadow);scrollbar-width:thin;scrollbar-color:var(--pget-strong) transparent;animation:enter 150ms cubic-bezier(.2,.7,.2,1) both}.panel .item{min-height:38px;padding:8px 12px;border-radius:8px;gap:8px}.panel .item .name{flex:1}.panel[data-side=left]{--dx:4px}.panel[data-side=right]{--dx:-4px}@keyframes enter{from{opacity:0;translate:var(--dx,-4px) 0}to{opacity:1;translate:0 0}}@media(max-width:1080px){.sidebar:not(.compact){width:228px;box-shadow:8px 0 20px var(--pget-shadow)}}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
 `;
 // Sidebar geometry shared with work/src/shell/sidebar/sidebar.css and button.css.
 const sidebarV6=document.createElement('style');sidebarV6.textContent=`
 .sidebar{background:var(--pget-page);padding:10px 8px 12px;gap:0;box-shadow:none}
 .sidebar .top{gap:9px;padding-bottom:16px;min-height:56px}.sidebar .brand{height:40px;display:flex;align-items:center;min-width:0;flex:1;transition:opacity 210ms ease,transform 340ms cubic-bezier(.22,1,.36,1)}
 .sidebar .nav{gap:2px}
 .sidebar .nav>.item[aria-expanded=true]{background:var(--pget-hover);color:var(--pget-ink)}
 .sidebar .nav>.item:is([aria-current=page],[data-current-group=true]){background:var(--pget-selected);color:var(--pget-ink);font-weight:450}
 .sidebar .nav>.item .name{opacity:1;transition:opacity 150ms ease}.sidebar.compact .top{gap:0}.sidebar.compact .brand{display:flex;flex:0 1 0;width:0;opacity:0;pointer-events:none;transform:translateX(-8px)}
 .sidebar.compact .nav>.item{width:40px;padding:0 11px;gap:0}.sidebar.compact .nav>.item .name{display:block;opacity:0;pointer-events:none}.sidebar.compact .nav>.item .arrow{display:none}
 .sidebar .bottom{padding-top:8px}.sidebar .brand a{font:inherit;color:inherit}.sidebar .brand-dot{font-weight:400}
 @media(prefers-reduced-motion:reduce){.sidebar,.sidebar .brand,.sidebar .nav>.item,.sidebar .nav>.item .name{transition:none!important}}
 `;
 // Panel/chevron paths from work material-symbols.js; other geometry local, Material-style.
 const paths={exit:'M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h320v80H200v560h320v80H200Zm440-160-56-56 104-104H360v-80h328L584-624l56-56 200 200-200 200Z',panel:'M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm440-80h120v-560H640v560Zm-80 0v-560H200v560h360Zm80 0h120-120Z',arrow:'M504-480 348-636q-11-11-11-28t11-28q11-11 28-11t28 11l184 184q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L404-268q-11 11-28 11t-28-11q-11-11-11-28t11-28l156-156Z',home:'M160-160v-440l320-240 320 240v440H560v-240H400v240H160Zm80-80h80v-240h320v240h80v-320L480-740 240-560v320Z',folder:'M160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h240l80 80h320q33 0 56.5 23.5T880-640v400q0 33-23.5 56.5T800-160H160Zm0-80h640v-400H447l-80-80H160v480Z',list:'M120-200v-80h720v80H120Zm0-240v-80h720v80H120Zm0-240v-80h720v80H120Z',filter:'M480-120q-17 0-28.5-11.5T440-160v-160q0-17 11.5-28.5T480-360q17 0 28.5 11.5T520-320v40h280q17 0 28.5 11.5T840-240q0 17-11.5 28.5T800-200H520v40q0 17-11.5 28.5T480-120Zm-320-80q-17 0-28.5-11.5T120-240q0-17 11.5-28.5T160-280h160q17 0 28.5 11.5T360-240q0 17-11.5 28.5T320-200H160Zm160-160q-17 0-28.5-11.5T280-400v-40H160q-17 0-28.5-11.5T120-480q0-17 11.5-28.5T160-520h120v-40q0-17 11.5-28.5T320-600q17 0 28.5 11.5T360-560v160q0 17-11.5 28.5T320-360Zm160-80q-17 0-28.5-11.5T440-480q0-17 11.5-28.5T480-520h320q17 0 28.5 11.5T840-480q0 17-11.5 28.5T800-440H480Zm160-160q-17 0-28.5-11.5T600-640v-160q0-17 11.5-28.5T640-840q17 0 28.5 11.5T680-800v40h120q17 0 28.5 11.5T840-720q0 17-11.5 28.5T800-680H680v40q0 17-11.5 28.5T640-600Zm-480-80q-17 0-28.5-11.5T120-720q0-17 11.5-28.5T160-760h320q17 0 28.5 11.5T520-720q0 17-11.5 28.5T480-680H160Z',sun:'M480-280a200 200 0 1 0 0-400 200 200 0 0 0 0 400ZM440-880h80v120h-80zm0 680h80v120h-80zM80-520h120v80H80zm680 0h120v80H760zM170-735l55-55 85 85-55 55zm480 480 55-55 85 85-55 55zM170-225l85-85 55 55-85 85zm480-480 85-85 55 55-85 85z',moon:'M480-120q-150 0-255-105T120-480q0-137 89-238.5T430-836q-45 85-35 179t77 161q67 67 161 77t179-35q-16 132-117.5 221T480-120Zm0-80q88 0 159-47.5T747-373q-128 18-230-84T415-687q-78 37-125.5 108T242-420q0 91 69.5 155.5T480-200Z'};
 paths.table='M760-120H200q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120ZM200-640h560v-120H200v120Zm100 80H200v360h100v-360Zm360 0v360h100v-360H660Zm-80 0H380v360h200v-360Z';paths.layers='M161-366q-16-12-15.5-31.5T162-429q11-8 24-8t24 8l270 209 270-209q11-8 24-8t24 8q16 12 16.5 31.5T799-366L529-156q-22 17-49 17t-49-17L161-366Zm270 8L201-537q-31-24-31-63t31-63l230-179q22-17 49-17t49 17l230 179q31 24 31 63t-31 63L529-358q-22 17-49 17t-49-17Zm49-64 230-178-230-178-230 178 230 178Zm0-178Z';paths.file='M360-240h240q17 0 28.5-11.5T640-280q0-17-11.5-28.5T600-320H360q-17 0-28.5 11.5T320-280q0 17 11.5 28.5T360-240Zm0-160h240q17 0 28.5-11.5T640-440q0-17-11.5-28.5T600-480H360q-17 0-28.5 11.5T320-440q0 17 11.5 28.5T360-400ZM240-80q-33 0-56.5-23.5T160-160v-640q0-33 23.5-56.5T240-880h287q16 0 30.5 6t25.5 17l194 194q11 11 17 25.5t6 30.5v447q0 33-23.5 56.5T720-80H240Zm280-560v-160H240v640h480v-440H560q-17 0-28.5-11.5T520-640ZM240-800v200-200 640-640Z';
 function icon(name,cls=''){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 -960 960 960');s.setAttribute('aria-hidden','true');s.setAttribute('class',cls);const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',paths[name]||paths.list);s.append(p);return s;}
 function el(tag,cls){const e=document.createElement(tag);if(cls)e.className=cls;return e;}
 function button(name,title){const b=el('button','icon-button');b.type='button';b.title=title;b.setAttribute('aria-label',title);b.append(icon(name));return b;}
 const sidebar=el('section','sidebar'), top=el('div','top'),navButton=button('panel','Згорнути / розгорнути меню'),brand=el('div','brand'),nav=el('nav','nav'),bottom=el('div','bottom'),right=el('div','right'),filterButton=button('filter','Фільтри');brand.innerHTML='pinguinV6 <span class=brand-dot>·</span> <a href="https://etalon.sport-atlet.ua/" title="Etalon SEMI — на головну">Etalon SEMI</a>';nav.setAttribute('aria-label','Навігація Etalon');top.append(navButton,brand);const homeCompact=el('a','compact-home icon-button');homeCompact.href='https://etalon.sport-atlet.ua/';homeCompact.title='Etalon SEMI — на головну';homeCompact.setAttribute('aria-label',homeCompact.title);homeCompact.append(icon('home'));const sys=el("div","system-info");bottom.append(homeCompact,sys);sidebar.append(top,nav,bottom);right.append(filterButton);shadow.append(style,sidebar,right);host.hidden=true;html.append(host);
 navButton.classList.add('corner');filterButton.classList.add('corner');const clean=s=>(s||'').replace(/\s+/g,' ').trim();
 function route(u){try{const url=new URL(u,location.href);if(url.origin!==location.origin)return '';const tail=url.pathname.split('/p/run/')[1];if(!tail)return url.hash||url.pathname;const q=new URLSearchParams(tail);return [q.get('h'),q.get('a[name]'),q.get('a[config]')].join('|');}catch{return '';}}
 const collectionSections = [
  { name: 'Товари', tabs: [
   { route: 'table|article|article-item', name: 'Товари' },
   { route: 'table|price|', name: 'Варіанти' },
  ] },
  { name: 'Характеристики', includeWithoutOptionReport: true, tabs: [
   { route: 'table|optionSet|', name: 'Характеристики' },
   { route: 'table|propertySet|', name: 'Property Set' },
   { route: 'report|getProductsListOption|', name: 'Пошук товарів за опціями' },
  ] },
 ];
 const collectionLinks = new Map();
 const collectionRoutes = new Set(collectionSections.flatMap(section => section.tabs.map(tab => tab.route)));
 function collectionTabs() {
  const current = route(location.href);
  const section = collectionSections.find(group => group.tabs.some(tab => tab.route === current));
  if (!section) return null;
  return {
   name: section.name,
   tabs: section.tabs.filter(tab => collectionLinks.has(tab.route)).map(tab => ({
    name: tab.name,
    href: collectionLinks.get(tab.route).href,
    current: tab.route === current,
   })),
  };
 }
 function collectionMenuItem(section, withoutOptionReport) {
  const children = section.tabs.filter(tab => collectionLinks.has(tab.route)).map(tab => ({
   ...collectionLinks.get(tab.route),
   name: tab.name,
  }));
  if (section.includeWithoutOptionReport && withoutOptionReport) children.push(withoutOptionReport);
  const primary = collectionLinks.get(section.tabs[0].route);
  return children.length ? {name: section.name, href: primary?.href, source: primary?.source, children} : null;
 }
 function labelText(e){return clean(e?.textContent)||clean(e?.getAttribute('aria-label'))||clean(e?.title);}
 function linkItem(a){let name=labelText(a);if(!name){try{const u=new URL(a.href,location.href);if(/\/p\/run\/?$/.test(u.pathname))name='Головна';else if(u.pathname==='/')name='Etalon';else return null;}catch{return null;}}return {name,source:a,href:a.getAttribute('href')};}
 const contentOrder = ['Сторінки', 'Категорії', 'Бренди', 'Блог', 'Банери'];
 function contentName(item, handler, name, config) {
  if (handler === 'table') {
   if (name === 'category') return 'Категорії';
   if (name === 'brand') return 'Бренди';
   if (name === 'banner') return 'Банери';
   if (name === 'article' && config === 'article-page') return 'Сторінки';
   if (name === 'article' && config === 'article-blog') return 'Блог';
  }
  return contentOrder.find(label => label.toLowerCase() === item.name.toLowerCase()) || item.name;
 }
 // Read routes from Etalon's native links even when its own menu is collapsed.
 function parse(root) {
  const groups = new Map(), seen = new Set();
  let exportItem = null, withoutOptionReport = null;
  collectionLinks.clear();

  for (const a of root.querySelectorAll('a[href]')) {
   const item = linkItem(a);
   if (!item) continue;
   let url;
   try { url = new URL(a.href, location.href); } catch { continue; }
   if (url.origin !== location.origin) continue;
   if (url.pathname === '/' && !url.search && !url.hash) continue;

   const tail = url.pathname.split('/p/run/')[1] || '';
   if (!tail && /\/p\/run\/?$/.test(url.pathname)) continue;
   const key = url.pathname + url.search + url.hash;
   if (seen.has(key)) continue;
   seen.add(key);

   const params = new URLSearchParams(tail);
   const handler = params.get('h'), name = params.get('a[name]'), config = params.get('a[config]');
   const collectionRoute = route(url.href);
   if (collectionRoutes.has(collectionRoute)) {
    if (!collectionLinks.has(collectionRoute)) collectionLinks.set(collectionRoute, item);
    continue;
   }
   if (handler === 'table' && name === 'export') {
    exportItem ??= {...item, name: 'Експорт'};
    continue;
   }
   if (handler === 'report' && [name, item.name].some(value =>
    /(?:get)?products?(?:list)?withoutoptions?$/i.test((value || '').replace(/[^a-z]/gi, '')))) {
    withoutOptionReport ??= item;
    continue;
   }

   let group;
   if (name === 'libraryValueMatrixGet' ||
       (handler === 'table' && ['library', 'optionSEO', 'redirectTarget'].includes(name)) ||
       /^(?:бібліотека (?:налаштувань|опці|опті|option)|seo\b|переадресаці)/i.test(item.name)) {
    group = 'Налаштування';
   } else if (handler === 'report' && /MappingReview$/i.test(name || '')) {
    group = 'Мапінг';
   } else if (handler === 'report' || name === 'showProductWithoutPriceProperty' ||
              (handler === 'table' && name === 'image')) {
    group = 'Звіти';
   } else {
    group = 'Контент';
    item.name = contentName(item, handler, name, config);
   }

   if (!groups.has(group)) groups.set(group, {name: group, children: []});
   groups.get(group).children.push(item);
  }

  const content = groups.get('Контент');
  const contentRank = item => {
   const index = contentOrder.indexOf(item.name);
   return index === -1 ? contentOrder.length : index;
  };
  content?.children.sort((a, b) => contentRank(a) - contentRank(b));
  return [
   ...collectionSections.map(section => collectionMenuItem(section, withoutOptionReport)),
   content, groups.get('Налаштування'), exportItem, groups.get('Звіти'), groups.get('Мапінг'),
  ].filter(Boolean);
 }
 function closeFrom(level=0,focus=false){clearTimeout(timer);for(let i=panels.length-1;i>=level;i--){const p=panels[i];p.anchor.setAttribute('aria-expanded','false');p.el.remove();if(focus&&i===level)p.anchor.focus();}panels.length=Math.min(panels.length,level);}
 function deferClose(level){clearTimeout(timer);timer=setTimeout(()=>{const p=panels[level];if(!p)return;if(p.anchor.matches(':hover')||panels.slice(level).some(x=>x.el.matches(':hover')||x.el.contains(shadow.activeElement)))return;closeFrom(level);},220);}
 function renderItem(item, level) {
  const {source, children, name} = item;
  const link = source ? el('a', 'item') : el('button', 'item');
  const currentRoute = route(location.href);
  if (source) {
   link.href = source.href;
   if (source.target) link.target = source.target;
   if (source.rel) link.rel = source.rel;
   if (route(source.href) === currentRoute) link.setAttribute('aria-current', 'page');
   link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    closeFrom();
    if (!source.isConnected) return;
    event.preventDefault();
    source.click();
    schedule();
   });
  } else {
   link.type = 'button';
  }
  if (level === 0) {
   link.classList.add(globalThis.PGETNavItem.className);
   link.append(icon({
    'Товари': 'table', 'Характеристики': 'table', 'Експорт': 'file',
    'Контент': 'layers', 'Налаштування': 'filter', 'Мапінг': 'table', 'Звіти': 'file',
   }[name] || (children ? 'folder' : 'home'), 'pg-icon'));
   link.setAttribute('data-pg-tooltip-collapsed', name);
  } else {
   link.setAttribute('role', 'menuitem');
  }
  const label = el('span', 'name');
  label.textContent = name;
  link.append(label);
  link.title = name;
  link.setAttribute('aria-label', name);

  if (!children) {
   link.addEventListener('pointerenter', () => {
    clearTimeout(timer);
    if (panels.length > level) deferClose(level);
   });
   return link;
  }

  link.append(icon('arrow', 'arrow'));
  if (!source) {
   link.addEventListener('click', () => openPanel(link, children, level, true));
  }
  if (children.some(child => child.source && route(child.source.href) === currentRoute)) {
   link.dataset.currentGroup = 'true';
  }
  link.setAttribute('aria-haspopup', 'menu');
  link.setAttribute('aria-expanded', 'false');
  link.addEventListener('pointerenter', event => {
   if (['mouse', 'pen'].includes(event.pointerType)) openPanel(link, children, level);
  });
  link.addEventListener('pointerleave', () => deferClose(level));
  link.addEventListener('keydown', event => {
   if (event.key !== 'ArrowRight') return;
   event.preventDefault();
   openPanel(link, children, level, true);
  });
  return link;
 }
 function openPanel(anchor,items,level,focus=false){clearTimeout(timer);if(panels[level]?.anchor===anchor){if(focus)panels[level].el.firstElementChild?.focus();return;}closeFrom(level);const p=el('div','panel');p.setAttribute('role','menu');p.setAttribute('aria-label',anchor.title);for(const x of items)p.append(renderItem(x,level+1));shadow.append(p);const r=anchor.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight,edge=8,gap=4;const left=innerWidth-r.right-gap-edge<w&&r.left>innerWidth-r.right;p.dataset.side=left?'left':'right';p.style.left=`${Math.max(edge,Math.min(left?r.left-gap-w:r.right+gap,innerWidth-w-edge))}px`;p.style.top=`${Math.max(edge,Math.min(r.top,innerHeight-h-edge))}px`;anchor.setAttribute('aria-expanded','true');panels.push({anchor,el:p});p.addEventListener('pointerenter',()=>clearTimeout(timer));p.addEventListener('pointerleave',()=>deferClose(level));p.addEventListener('keydown',e=>{const list=[...p.children],i=list.indexOf(shadow.activeElement);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();list[e.key==='Home'?0:e.key==='End'?list.length-1:(i+(e.key==='ArrowDown'?1:-1)+list.length)%list.length]?.focus();}else if(e.key==='ArrowLeft'||e.key==='Escape'){e.preventDefault();e.stopPropagation();closeFrom(level,true);}});if(focus)p.firstElementChild?.focus();}
 function clear(){if(nodes?.aside){nodes.aside.inert=false;nodes.aside.removeAttribute('aria-hidden');}clearQuickSearch();if(typeof clearChrome==='function')clearChrome();for(const a of ['data-pget-shell','data-pget-nav','data-pget-aside','data-pget-aside-mode','data-pget-theme'])html.removeAttribute(a);for(const m of marks)for(const x of document.querySelectorAll(`[${m}]`))x.removeAttribute(m);closeFrom();host.hidden=true;nodes=null;signature='';nav.replaceChildren();}
 function mark(m,e){for(const old of document.querySelectorAll(`[${m}]`))if(old!==e)old.removeAttribute(m);if(e&&!e.hasAttribute(m))e.setAttribute(m,'');}
 function detect(){const nav=document.querySelector('nav.tm'),content=document.getElementById('content'),header=nav?.closest('header')||document.querySelector('header:has([data-action="filter-toggle"])');if(!nav||!content||!header||header.contains(content)||content.contains(header))return null;const asideSlot=content.querySelector('[data-id="eASide"]'),aside=asideSlot?.closest('aside')||null,filter=document.getElementById('filter-panel'),footer=[...document.querySelectorAll('footer')].find(e=>!content.contains(e)&&!e.closest('form,.tingle-modal,[role=dialog]')),nativeFilter=header.querySelector('[data-action="filter-toggle"]');return {nav,content,header,aside,filter,footer,nativeFilter};}
 let pinned=false;try{pinned=localStorage.getItem('pget-aside-pinned')==='1';}catch{}
 const narrow=matchMedia('(max-width:1080px)');
 function savePin(){try{localStorage.setItem('pget-aside-pinned',pinned?'1':'0');}catch{}}
 function setAsideOpen(current,next){if(!current?.filter||!current.aside)return;const input=current.filter;if(input.checked!==next){current.nativeFilter?.click();if(input.checked!==next){input.checked=next;input.dispatchEvent(new Event('change',{bubbles:true}));}}current.nativeFilter?.classList.toggle('active',next);}
 function state(){if(!nodes)return;const hasFields=!!nodes.aside?.querySelector('[data-id=eASide] form,[data-id=eASide] input:not([type=hidden]),[data-id=eASide] select');const available=!!(nodes.aside&&nodes.filter&&(hasFields||(nodes.nativeFilter&&!nodes.nativeFilter.classList.contains('displayNone'))));const docked=available&&pinned&&!narrow.matches;if(docked)setAsideOpen(nodes,true);const open=available&&!!nodes.filter.checked;html.dataset.pgetAsideMode=docked?'docked':'floating';if(nodes.aside){nodes.aside.inert=!open;nodes.aside.setAttribute('aria-hidden',String(!open));}html.dataset.pgetNav=compact?'compact':'expanded';html.dataset.pgetAside=open?'open':'closed';sidebar.classList.toggle('compact',compact);navButton.setAttribute('aria-expanded',String(!compact));filterButton.hidden=!available;filterButton.setAttribute('aria-expanded',String(open));}
 function sync(){if(!enabled){if(nodes)clear();return;}const next=detect();if(!next){if(nodes)clear();return;}const items=parse(next.nav);if(!items.length){if(nodes)clear();return;}const sig=JSON.stringify(items,(k,v)=>k==='source'?undefined:v)+route(location.href);if(sig!==signature||nodes?.nav!==next.nav||sources.some(x=>!x.isConnected)){sources=[...next.nav.querySelectorAll('a[href]')];closeFrom();nav.replaceChildren(...items.map(i=>renderItem(i,0)));signature=sig;}nodes=next;const surfaces=new Set();for(const node of [nodes.header,nodes.content,nodes.footer])for(let parent=node?.parentElement;parent&&parent!==document.body&&parent!==html;parent=parent.parentElement)surfaces.add(parent);for(const parent of document.querySelectorAll('[data-pget-shell-ancestor]'))if(!surfaces.has(parent))parent.removeAttribute('data-pget-shell-ancestor');for(const parent of surfaces)if(!parent.hasAttribute('data-pget-shell-ancestor'))parent.setAttribute('data-pget-shell-ancestor','');mark('data-pget-navigation',nodes.nav);mark('data-pget-header',nodes.header);mark('data-pget-workspace',nodes.content);mark('data-pget-filter-aside',nodes.aside);mark('data-pget-footer',nodes.footer);mark('data-pget-native-filter',nodes.nativeFilter);html.dataset.pgetShell='1';host.hidden=false;state();syncChrome();}
 const foot=el('div','page-footer'),pageNav=el('nav','page-nav'),sizeBtn=el('button','size-btn');sizeBtn.type='button';sizeBtn.setAttribute('aria-label','Кількість на сторінці');sizeBtn.setAttribute('aria-expanded','false');pageNav.setAttribute('aria-label','Сторінки');const pageStatus=el('span','page-status');pageStatus.setAttribute('role','status');foot.append(pageStatus,pageNav,sizeBtn);foot.hidden=true;shadow.append(foot);
 let pageSignature='',pageSource=null,sizePanel=null,sizeLinks=[];
 const extra=document.createElement('style');extra.textContent=`.brand{display:flex;align-items:center;gap:4px;font-size:15px;letter-spacing:-.03em;line-height:1.2}.brand a{color:inherit;font-size:12px;font-weight:450;white-space:nowrap;letter-spacing:-.015em}.brand a:hover{color:var(--pget-accent)}.brand-dot{font-size:12px;color:var(--pget-text-muted)}.top{gap:5px}.compact-home{display:none}.compact .compact-home{display:grid}.brand a{flex:0 0 auto}.item[data-current-group=true]{color:var(--pget-accent);background:var(--pget-accent-soft)}.page-footer{position:fixed;bottom:0;left:var(--pget-left);right:var(--pget-right);height:56px;display:flex;align-items:center;justify-content:center;gap:12px;pointer-events:none}.page-nav{display:flex;align-items:center;gap:2px;padding:3px;border:1px solid var(--pget-border);border-radius:9999px;background:var(--pget-surface);pointer-events:auto;max-width:100%;overflow:auto;scrollbar-width:none}.page-button,.size-btn{font:500 13px/1.3 var(--pget-font);height:32px;min-width:32px;box-sizing:border-box;border:0;border-radius:9999px;padding:0 9px;background:transparent;color:var(--pget-muted);cursor:pointer;white-space:nowrap}.page-button:hover:not(:disabled),.size-btn:hover{background:var(--pget-hover)}.page-button[aria-current=page]{background:var(--pget-accent-soft);color:var(--pget-accent);font-weight:600}.page-button:disabled:not([aria-current]){opacity:.4;cursor:default}.size-btn{pointer-events:auto;border:1px solid var(--pget-border);background:var(--pget-surface);display:flex;align-items:center;gap:4px}.size-btn svg{width:16px;height:16px;flex-basis:16px}.size-panel{position:fixed;pointer-events:auto;display:grid;gap:2px;min-width:115px;max-height:250px;overflow:auto;padding:5px;border:1px solid var(--pget-border);border-radius:12px;background:var(--pget-surface);box-shadow:0 8px 20px var(--pget-shadow);animation:enter 150ms cubic-bezier(.2,.7,.2,1) both}.size-panel .page-button{text-align:left;border-radius:8px;min-height:38px}.size-panel .page-button[aria-current]{background:var(--pget-accent-soft)}@media(max-width:1080px){.page-footer{left:56px;right:56px}}@media(max-width:760px){.page-footer{gap:4px;justify-content:flex-end;padding-right:4px}.page-nav{max-width:calc(100% - 64px)}.page-button{min-width:29px;padding:0 5px}}`;shadow.append(extra);const v6=document.createElement('style');v6.textContent=`.right{right:12px;gap:6px}.right .icon-button{border-radius:9999px}
.brand,.brand a{font-size:15px;font-weight:620;letter-spacing:-.03em;line-height:1.25}.brand-dot{font-size:12px;font-weight:400}.top{gap:4px}.sidebar{padding:10px 8px 12px}.bottom{display:flex;flex-direction:column;gap:4px}.system-info{display:grid;gap:2px;padding:0 4px;color:var(--pget-text-muted);font-size:10px;line-height:1.4}.system-user{display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:40px}.system-name{font-size:13px;color:var(--pget-ink);min-width:0;overflow:hidden;text-overflow:ellipsis}.compact .system-info{padding:0}.compact .system-copy,.compact .system-version,.compact .system-name{display:none}.page-footer{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);column-gap:16px;padding:4px 12px;justify-content:initial;right:var(--pget-right)}.page-status{grid-column:1;justify-self:start;color:var(--pget-muted);font-size:12px;white-space:nowrap;font-variant-numeric:tabular-nums}.page-nav{grid-column:2;justify-content:center}.page-button{display:inline-grid;place-items:center;flex:0 0 auto;min-width:34px;height:34px;padding:0 8px;font:400 12px/1.4 var(--pget-font);color:var(--pget-muted)}.page-button[aria-current=page]{background:var(--pget-selected);color:var(--pget-ink);font-weight:700}.page-button:disabled{opacity:.35}.page-dots{min-width:13px;text-align:center;letter-spacing:1px;color:var(--pget-muted);font-size:12px}.size-btn{grid-column:3;justify-self:end;align-self:center;translate:8px -4px;width:40px;height:40px;min-width:40px;padding:0;display:grid;place-items:center;border:0;background:transparent;color:var(--pget-ink);border-radius:50%;font-size:12px;font-weight:650}.size-face{display:grid;place-items:center;width:100%;height:100%;transition:transform 340ms cubic-bezier(.34,1.56,.64,1)}.size-btn:hover .size-face{transform:translateY(-1px) rotate(-12deg)}.size-btn[aria-expanded=true] .size-face{transform:rotate(45deg)}.size-panel{display:flex;flex-direction:column-reverse;align-items:flex-end;gap:8px;min-width:0;padding:0;border:0;background:transparent;box-shadow:none;overflow:visible}.size-action{border:0;background:transparent;padding:0;color:var(--pget-ink);animation:enter 210ms cubic-bezier(.22,1,.36,1) both}.size-symbol{display:grid;place-items:center;width:40px;height:40px;border:1px solid var(--pget-border);border-radius:12px;background:var(--pget-surface);box-shadow:0 4px 14px var(--pget-shadow);font-size:12px}.size-action[aria-pressed=true] .size-symbol{background:var(--pget-selected);font-weight:700}.size-action:hover .size-symbol{background:var(--pget-hover)}@media(max-width:760px){.page-footer{column-gap:4px;padding-right:8px}.page-status{display:none}.page-nav{grid-column:2;max-width:100%}.page-button{min-width:29px;height:32px;padding:0 5px}}
.corner{border-radius:9999px!important}.corner>svg{transition:transform 340ms cubic-bezier(.34,1.56,.64,1);transform-origin:center}.corner:not([aria-expanded=true]):hover>svg{transform:translateY(-1px) rotate(-12deg)}.corner[aria-expanded=true]>svg{transform:rotate(180deg)}.corner[aria-expanded=true]:hover>svg{transform:translateY(-1px) rotate(168deg)}.system-info{padding:0}.system-user{justify-content:flex-start;gap:9px}.system-user .corner{flex:0 0 40px}.system-name{order:1}.page-status{display:none!important}.page-footer{background:var(--pget-page)}.sidebar{padding-bottom:12px}.size-btn:active{transform:scale(.94)}@media(prefers-reduced-motion:reduce){.corner>svg,.size-face{transition:none!important;transform:none!important}}
`;shadow.append(v6);
 // V6 work pagination: both ellipses open one reusable page jump surface.
 globalThis.PGETMiniButton?.mount(shadow);
 const jump=el('div','page-jump'),jumpLabel=el('label','jump-label'),jumpField=el('div','jump-field'),jumpInput=el('input'),jumpSubmit=el('button','pg-mini-button jump-submit'),jumpError=el('div','jump-error');jump.id='pget-pagination-jump';jump.hidden=true;jump.setAttribute('role','dialog');jump.setAttribute('aria-label','Перейти до сторінки');jumpInput.type='number';jumpInput.min='1';jumpInput.step='1';jumpInput.required=true;jumpInput.inputMode='numeric';jumpInput.id='pget-jump-number';jumpLabel.htmlFor=jumpInput.id;jumpLabel.textContent='Номер сторінки';jumpSubmit.type='button';jumpSubmit.setAttribute('aria-label','Перейти');jumpSubmit.innerHTML='<svg class="pg-icon" viewBox="0 -960 960 960" aria-hidden="true"><path d="m382-354 339-339q12-12 28-12t28 12q12 12 12 28.5T777-636L410-268q-12 12-28 12t-28-12L182-440q-12-12-11.5-28.5T183-497q12-12 28.5-12t28.5 12l142 143Z"/></svg>';jumpError.setAttribute('role','status');jumpError.hidden=true;jumpField.append(jumpInput,jumpSubmit);jump.append(jumpLabel,jumpField,jumpError);shadow.append(jump);
 const jumpCss=el('style');jumpCss.textContent=`.page-dots.pg-mini-button{font:inherit;pointer-events:auto}.page-dots.pg-mini-button>.pg-icon{width:16px;height:16px}.page-jump{position:fixed;pointer-events:auto;width:min(220px,calc(100vw - 16px));display:grid;gap:6px;padding:8px;background:var(--pget-surface);border:1px solid var(--pget-border);border-radius:12px;box-shadow:0 8px 20px var(--pget-shadow);color:var(--pget-ink);font:13px/1.45 var(--pget-font);animation:jump-in 150ms cubic-bezier(.2,.7,.2,1) both;z-index:130}.jump-label{font-size:13px;color:var(--pget-muted)}.jump-field{display:flex;align-items:center;height:40px;min-width:0;padding:0 6px 0 14px;border:1px solid var(--pget-strong);border-radius:10px;background:var(--pget-surface)}.jump-field:focus-within{border-color:var(--pget-focus);box-shadow:0 0 0 2px var(--pget-accent-soft)}.jump-field input{flex:1 1 0;width:0;min-width:0;height:38px;border:0;outline:none;background:transparent;color:var(--pget-ink);font:14px/1.45 var(--pget-font);font-variant-numeric:tabular-nums;appearance:textfield}.jump-field input::-webkit-inner-spin-button,.jump-field input::-webkit-outer-spin-button{appearance:none;margin:0}.jump-error{font-size:12px;color:#a62b2b;white-space:normal}.jump-field:has(input[aria-invalid=true]){border-color:#a62b2b}@keyframes jump-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.page-jump{animation:none}}`;shadow.append(jumpCss);
 let jumpOwner=null,jumpState=null;
 function closeJump(restore=false){if(!jumpOwner)return;const owner=jumpOwner;jumpOwner=null;jumpState=null;owner.setAttribute('aria-expanded','false');jump.hidden=true;if(restore&&owner.isConnected)owner.focus({preventScroll:true});}
 function positionJump(){if(!jumpOwner)return;const r=jumpOwner.getBoundingClientRect(),w=jump.offsetWidth,h=jump.offsetHeight;jump.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,innerWidth-w-8))+'px';jump.style.top=Math.max(8,r.top-h-4)+'px';}
 function clearJumpError(){jumpError.hidden=true;jumpInput.removeAttribute('aria-invalid');positionJump();}
 function openJump(owner,state){if(jumpOwner===owner){closeJump(true);return;}closeJump();closeSizes();jumpOwner=owner;jumpState=state;owner.setAttribute('aria-expanded','true');jumpInput.max=String(state.total);jumpInput.value=String(state.current);jump.hidden=false;clearJumpError();positionJump();jumpInput.focus({preventScroll:true});jumpInput.select();}
 function submitJump(){if(!jumpState)return;const n=jumpInput.valueAsNumber,{current,total,navigate}=jumpState;if(!Number.isSafeInteger(n)||n<1||n>total){jumpError.textContent='Введіть число від 1 до '+total+'.';jumpError.hidden=false;jumpInput.setAttribute('aria-invalid','true');positionJump();jumpInput.focus();return;}closeJump(true);if(n!==current)navigate(n);}
 jumpInput.addEventListener('input',clearJumpError);jumpSubmit.addEventListener('click',submitJump);jump.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeJump(true);}else if(e.key==='Enter'&&e.target===jumpInput&&!e.isComposing){e.preventDefault();submitJump();}});
 document.addEventListener('pointerdown',e=>{if(jumpOwner&&!e.composedPath().includes(jump)&&!e.composedPath().includes(jumpOwner))closeJump();},true);document.addEventListener('focusin',e=>{if(jumpOwner&&!e.composedPath().includes(jump)&&!e.composedPath().includes(jumpOwner))closeJump();},true);document.addEventListener('scroll',e=>{if(jumpOwner&&!e.composedPath().includes(jump))closeJump();},true);window.addEventListener('resize',()=>closeJump());
 function closeSizes(){sizePanel?.remove();sizePanel=null;sizeBtn.setAttribute('aria-expanded','false');}
 function clearChrome(){closeJump();closeSizes();foot.hidden=true;pageNav.replaceChildren();pageStatus.textContent='';sys.replaceChildren();pageSignature='';pageSource=null;sizeLinks=[];}
 function pageButton(source,label,active=false){const b=el('button','page-button');b.type='button';b.textContent=label;const link=source?.matches('a[href]')?source:null;b.disabled=!link&&!active;if(active)b.setAttribute('aria-current','page');b.setAttribute('aria-label',/^\d+$/.test(label)?'Сторінка '+label:label);if(link)b.addEventListener('click',()=>{closeSizes();if(link.isConnected)link.click();});return b;}
 // V6 has one header search at the far right. Preserve native quick-filter
 // inputs and operators in their original DOM (the Etalon handlers rely on it).
 let quickHost=null,quickState=null,quickPreferred='';
 const quickMarks=['data-pget-quick-hidden','data-pget-quick-layout','data-pget-quick-branch','data-pget-quick-operator','data-pget-quick-active','data-pget-header-search','data-pget-header-search-group','data-pget-header-title-group','data-pget-quick-path','data-pget-header-aux','data-pget-rail-operator','data-pget-rail-mode'];
 function clearQuickSearch(){quickHost?.remove();quickHost=null;quickState=null;for(const m of quickMarks)for(const x of document.querySelectorAll(`[${m}]`))x.removeAttribute(m);}
 function childOf(parent,node){while(node&&node.parentElement!==parent)node=node.parentElement;return node;}
 function sharedParent(bar,inputs){let x=inputs[0]?.parentElement;while(x&&x!==bar&&!inputs.every(e=>x.contains(e)))x=x.parentElement;return x||bar;}
 function operatorOf(input,bar){const name=input.getAttribute('name')||input.getAttribute('data-name');const exact=name&&[...bar.querySelectorAll('select')].find(x=>[x.name,x.getAttribute('data-name')].includes('spec-'+name));if(exact)return exact;let x=input;while(x&&x!==bar){const prev=x.previousElementSibling;if(prev?.matches('select:not([multiple])')&&prev.options.length<=12)return prev;if(prev&&prev.matches('label,span,div')&&!prev.querySelector('input,button,a')&&prev.querySelectorAll('select').length===1){const s=prev.querySelector('select');if(s.options.length<=12)return s;}if(x.parentElement?.querySelectorAll('input:not([type=hidden])').length!==1)break;x=x.parentElement;}return null;}
 function modeName(input){let t=clean(input.placeholder||input.getAttribute('aria-label')||input.name||'Пошук');if(/extid/i.test(t))return 'extID';if(/артикул|sku|code/i.test(t))return 'Артикул';if(/\bID\b/i.test(t))return 'ID';if(/name|назв/i.test(t))return 'Назва';return t.replace(/^Пошук\s*(по|за)?\s*/i,'')||'Пошук';}
 function syncQuickSearch(bar,heading){
  if(!bar){if(quickState)clearQuickSearch();return;}
  const inputs=[...bar.querySelectorAll('input:not([type]),input[type=text],input[type=search]')].filter(x=>!x.readOnly&&!x.disabled&&!x.closest('.applyFilter,[data-action="apply-filter"],[data-mode="hidden"],.displayNone')&&(x.type==='search'||/пошук|поиск|search/i.test(x.placeholder||x.getAttribute('aria-label')||'')));
  const titleBranch=heading&&childOf(bar,heading);const headingGroup=titleBranch&&!inputs.some(x=>titleBranch.contains(x))?titleBranch:null;mark('data-pget-header-title-group',headingGroup);
  if(quickState?.bar===bar&&quickState.inputs.length===inputs.length&&inputs.every((x,i)=>x===quickState.inputs[i])&&(!quickHost||quickHost.isConnected))return;
  clearQuickSearch();mark('data-pget-header-title-group',headingGroup);
  if(!inputs.length)return;
  const group=sharedParent(bar,inputs);const ops=inputs.map(x=>operatorOf(x,bar));const entries=inputs.map((input,i)=>({input,op:ops[i],label:modeName(input),key:input.placeholder||input.name||String(i)}));
  const branches=entries.map(({input,op})=>{const b=childOf(group,input);if(!b||b===input||b===group||b.contains(heading)||b.querySelector('button,a,textarea')||inputs.filter(x=>b.contains(x)).length!==1)return null;return b;});
  quickState={bar,inputs,group,entries,branches};
  bar.toggleAttribute('data-pget-rail-mode',entries.length>1);
  for(const item of [...inputs,...ops.filter(Boolean),heading].filter(Boolean))for(let n=item.parentElement;n&&n!==bar;n=n.parentElement)n.setAttribute('data-pget-quick-path','');
  const auxiliary=[...bar.querySelectorAll('button[data-action=table-reload],button[title*="Table Reload"],button[title*="Help"],button[title="Оновити"]')].filter(e=>!e.closest('[data-mode=hidden],.displayNone'));auxiliary.forEach((e,i)=>{e.setAttribute('data-pget-header-aux',String(auxiliary.length-i-1));for(let n=e.parentElement;n&&n!==bar;n=n.parentElement)n.setAttribute('data-pget-quick-path','');});
  // Expand only the shared layout path. Other header content (filter chips,
  // selected-row tools, forms) remains intact and is never hidden by this adapter.
  for(let x=group;x&&x!==bar;x=x.parentElement)x.setAttribute('data-pget-quick-layout','');
  if(group!==bar&&!group.contains(heading))mark('data-pget-header-search-group',childOf(bar,group));
  for(const {input,op} of entries){input.setAttribute('data-pget-header-search','');if(op)op.setAttribute('data-pget-quick-operator','');}
  for(const b of branches)if(b)b.setAttribute('data-pget-quick-branch','');
  let selected=Math.max(0,entries.findIndex(x=>x.key===quickPreferred));
  function apply(i,focus=false){selected=i;quickPreferred=entries[i].key;bar.toggleAttribute('data-pget-rail-operator',!!entries[i].op);entries.forEach(({input,op},j)=>{input.toggleAttribute('data-pget-quick-hidden',j!==i);input.toggleAttribute('data-pget-quick-active',j===i);if(op)op.toggleAttribute('data-pget-quick-hidden',j!==i);if(branches[j])branches[j].toggleAttribute('data-pget-quick-hidden',j!==i);});if(focus)entries[i].input.focus({preventScroll:true});}
  if(entries.length>1){
   // The mode picker has no name or participation in Etalon's form data.
   quickHost=el('span');quickHost.setAttribute('data-pget-quick-mode','');const sh=quickHost.attachShadow({mode:'open'});const st=el('style');st.textContent=`:host{display:inline-flex;flex:none;align-items:center;font:13px/1.45 var(--pget-font);color:var(--pget-ink)}select{appearance:none;box-sizing:border-box;min-width:82px;max-width:122px;height:36px;padding:0 26px 0 10px;border:1px solid var(--pget-strong);border-radius:10px;background:var(--pget-page) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2362626c' stroke-width='1.7'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") right 5px center/16px no-repeat;color:inherit;font:inherit;cursor:pointer}select{background-image:none!important;padding-inline:10px!important}select:focus-visible{outline:2px solid var(--pget-focus);outline-offset:2px}`;const select=el('select');select.setAttribute('aria-label','Тип пошуку');select.title='Тип пошуку';entries.forEach(({label},i)=>{const o=el('option');o.value=String(i);o.textContent=label;select.append(o);});select.value=String(selected);select.addEventListener('change',()=>apply(Number(select.value),true));const skin=el('style');skin.textContent=`:host{position:fixed!important;top:12px;height:36px;z-index:114;display:flex;align-items:center}select{appearance:none;box-sizing:border-box;width:100%;min-width:0;height:34px;padding:0 19px 0 9px;border:0;border-right:1px solid var(--pget-border);border-radius:0;background:transparent url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2362626c' stroke-width='1.7'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") right 3px center/14px no-repeat;color:var(--pget-ink);font:12px/1.4 var(--pget-font);cursor:pointer}select:focus-visible{outline:2px solid var(--pget-focus);outline-offset:-3px}`;sh.append(st,skin,select);
   const first=childOf(group,entries[0].op||entries[0].input)||group.firstChild;group.insertBefore(quickHost,first);
  }
  apply(selected);
 }
 function syncChrome(){if(!nodes)return;
  const footerNodes=nodes.footer?[...nodes.footer.querySelectorAll('*')].filter(x=>x.children.length===0):[];const ver=footerNodes.find(x=>/^v\.?\s*\d[\d.-]+$/i.test(labelText(x))),copyright=nodes.footer&&[...nodes.footer.querySelectorAll('*')].reverse().find(x=>/^©/.test(labelText(x))&&labelText(x).length<150);mark('data-pget-footer-version',ver);mark('data-pget-footer-copyright',copyright);
  const footerActions=nodes.footer?[...nodes.footer.querySelectorAll('button,a[href],[onclick]')].filter(x=>!x.closest('button,a[href]')||x.matches('button,a[href]')):[];
  const logout=footerActions.find(x=>/logout|log.out|sign.out|вийти|вихід|выход|sign-out/i.test([labelText(x),x.className,x.getAttribute('href'),x.getAttribute('onclick'),x.getAttribute('data-action')].join(' ')))|| (footerActions.length===1?footerActions[0]:null);
  const user=logout?(()=>{for(let x=logout.parentElement;x&&x!==nodes.footer;x=x.parentElement){const t=clean(x.textContent.replace(logout.textContent,''));if(t&&!/^©/.test(t)&&t.length<80)return t;}return '';})():'';
  const sysSig=[labelText(copyright),labelText(ver),user,logout?.outerHTML].join('|');if(sys.dataset.sig!==sysSig||sys._source!==logout){sys.dataset.sig=sysSig;sys._source=logout;sys.replaceChildren();if(copyright){const x=el('div','system-copy');const a=copyright.querySelector('a[href]');if(a){x.append(document.createTextNode(labelText(copyright).replace(labelText(a),'').trim()+' '));const l=el('a');l.href=a.href;l.textContent=labelText(a);l.title=l.textContent;l.target=a.target||'_blank';l.rel='noopener';x.append(l);}else x.textContent=labelText(copyright);sys.append(x);}if(ver){const x=el('div','system-version');x.textContent=labelText(ver);sys.append(x);}if(logout){const row=el('div','system-user');const label=el('span','system-name');label.textContent=user;const exit=button('exit','Вийти');exit.classList.add('corner');exit.addEventListener('click',()=>{if(logout.isConnected)logout.click();});row.append(exit,label);sys.append(row);}}
  const home=[...nodes.header.querySelectorAll('a[href]')].find(a=>!nodes.nav.contains(a)&&new URL(a.href,location.href).pathname==='/'&&/Etalon/i.test(labelText(a)));mark('data-pget-home-link',home);
  const bar=nodes.header.querySelector('[data-id=eHeaderAfter]');const heading=bar&&[...bar.querySelectorAll('h1,h2,.header')].find(x=>!x.closest('form')&&labelText(x));mark('data-pget-page-heading',heading);
  syncQuickSearch(bar,heading);
  if(bar&&heading){const counter=bar.querySelector('.count');if(counter){mark('data-pget-header-counter',counter);for(let n=counter.parentElement;n&&n!==bar;n=n.parentElement)n.setAttribute('data-pget-quick-path','');const value='calc(var(--pget-left) + '+(heading.offsetWidth+12)+'px)';if(counter.style.getPropertyValue('--pget-counter-left')!==value)counter.style.setProperty('--pget-counter-left',value);}}
  const main=nodes.content.querySelector('[data-id=eArticle] table[data-name], [data-id=eArticle] table');mark('data-pget-main-table',main);if(main)for(let n=main.parentElement;n&&n!==nodes.content;n=n.parentElement)n.setAttribute('data-pget-table-path','');
  const source=nodes.content.querySelector('[data-id=eArticleAfter] ul.pagination');mark('data-pget-pagination-source',source);
  if(!source){if(pageSource)clearChrome();return;}const sig=source.innerHTML;if(sig===pageSignature&&pageSource===source){const c=bar?.querySelector('.count');const status=c?'Показано '+labelText(c):'';if(pageStatus.textContent!==status)pageStatus.textContent=status;return;}closeJump();closeSizes();pageSignature=sig;pageSource=source;
  const items=[...source.children],sizeRow=items.find(x=>x.classList.contains('line')||x.classList.contains('nowrap'));sizeLinks=sizeRow?[...sizeRow.querySelectorAll('a[href]')]:[];const currentSize=sizeLinks.find(x=>x.classList.contains('secondary')||x.classList.contains('active'));
  const raw=items.filter(x=>x!==sizeRow).map(x=>{const y=x.querySelector('a,span,button')||x;const kind=[...x.classList].find(c=>['start','prev','next','end'].includes(c));const label=labelText(y);const active=!kind&&/^\d+$/.test(label)&&(!y.matches('a[href]')||x.matches('.active,.current,.selected')||y.matches('.active,.current,.selected'));return {kind,label,y,active};});
  const current=Number(raw.find(x=>x.active)?.label)||1;const num=x=>Number(x?.label)||0;const end=raw.find(x=>x.kind==='end');const pageParam=a=>{try{return Number(new URLSearchParams(new URL(a.href,location.href).pathname.split('/p/run/')[1]).get('a[p]'))||0}catch{return 0;}};const total=Math.max(...raw.filter(x=>!x.kind).map(num),pageParam(end?.y),current);const nums=total<=7?Array.from({length:total},(_,i)=>i+1):current<=4?[1,2,3,4,5,'…',total]:current>=total-3?[1,'…',total-4,total-3,total-2,total-1,total]:[1,'…',current-1,current,current+1,'…',total];
  function nativeFor(n){const x=raw.find(x=>!x.kind&&num(x)===n)||raw.find(x=>x.y.matches('a[href]')&&pageParam(x.y)===n);if(x)return x.y;const other=raw.find(x=>x.y.matches('a[href]')&&pageParam(x.y));if(!other)return null;const u=new URL(other.y.href,location.href);const q=new URLSearchParams(u.pathname.split('/p/run/')[1]);q.set('a[p]',String(n));const a=document.createElement('a');a.href='/p/run/'+q.toString();const handler=other.y.getAttribute('onclick');if(handler)a.setAttribute('onclick',handler);a.dataset.pgetVirtualPage='';return a;}
  const make=(n,label,aria)=>{const src=n>=1&&n<=total?nativeFor(n):null;const b=pageButton(src,label,n===current&&/^\d+$/.test(label));if(src&&!src.isConnected&&src.hasAttribute('data-pget-virtual-page')){b.addEventListener('click',()=>{source.append(src);try{src.click();}finally{src.remove();}});}b.setAttribute('aria-label',aria);return b;};
  const prev=raw.find(x=>x.kind==='prev'),next=raw.find(x=>x.kind==='next');const pbtn=prev?pageButton(prev.y,'‹'):make(current-1,'‹','Попередня сторінка');pbtn.setAttribute('aria-label','Попередня сторінка');const nbtn=next?pageButton(next.y,'›'):make(current+1,'›','Наступна сторінка');nbtn.setAttribute('aria-label','Наступна сторінка');
  const mapped=raw.length?[pbtn,...nums.map(n=>{if(n==='…'){const d=el('button','page-dots pg-mini-button');d.type='button';d.setAttribute('aria-label','Перейти до сторінки');d.setAttribute('aria-haspopup','dialog');d.setAttribute('aria-expanded','false');d.setAttribute('aria-controls',jump.id);d.innerHTML='<svg class="pg-icon" viewBox="0 -960 960 960" aria-hidden="true"><path d="M240-400q-33 0-56.5-23.5T160-480q0-33 23.5-56.5T240-560q33 0 56.5 23.5T320-480q0 33-23.5 56.5T240-400Zm240 0q-33 0-56.5-23.5T400-480q0-33 23.5-56.5T480-560q33 0 56.5 23.5T560-480q0 33-23.5 56.5T480-400Zm240 0q-33 0-56.5-23.5T640-480q0-33 23.5-56.5T720-560q33 0 56.5 23.5T800-480q0 33-23.5 56.5T720-400Z"/></svg>';d.addEventListener('click',()=>openJump(d,{current,total,navigate(n){const src=nativeFor(n);if(!src?.matches('a[href]'))return;if(src.isConnected)src.click();else{const li=el('li');li.hidden=true;li.append(src);source.append(li);try{src.click();}finally{li.remove();}}}}));return d;}return make(n,String(n),'Сторінка '+n);}),nbtn]:[];pageNav.replaceChildren(...mapped);pageNav.hidden=!mapped.length;
  const count=bar?.querySelector('.count');pageStatus.textContent=count?'Показано '+labelText(count):'';const face=el('span','size-face');face.textContent=currentSize?labelText(currentSize):'—';sizeBtn.replaceChildren(face);sizeBtn.hidden=!sizeLinks.length;foot.hidden=!mapped.length&&!sizeLinks.length;

 }
 sizeBtn.addEventListener('click',()=>{closeJump();if(sizePanel){closeSizes();return;}sizePanel=el('div','size-panel');sizePanel.setAttribute('role','menu');for(const a of sizeLinks){const b=el('button','size-action');b.type='button';b.setAttribute('aria-label',labelText(a)+' на сторінці');b.setAttribute('aria-pressed',String(a.matches('.secondary,.active')));const symbol=el('span','size-symbol');symbol.textContent=labelText(a);b.append(symbol);b.addEventListener('click',()=>{closeSizes();if(a.isConnected)a.click();});sizePanel.append(b);}shadow.append(sizePanel);const r=sizeBtn.getBoundingClientRect();sizePanel.style.left=Math.max(8,Math.min(r.right-sizePanel.offsetWidth,innerWidth-sizePanel.offsetWidth-8))+'px';sizePanel.style.bottom=(innerHeight-r.top+4)+'px';sizeBtn.setAttribute('aria-expanded','true');});
 document.addEventListener('pointerdown',e=>{if(sizePanel&&!e.composedPath().includes(sizePanel)&&!e.composedPath().includes(sizeBtn))closeSizes();},true);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&sizePanel){closeSizes();sizeBtn.focus();}},true);
 function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;sync();});}
 navButton.addEventListener('click',()=>{closeFrom();compact=!compact;state();});filterButton.addEventListener('click',event=>{event.stopPropagation();const current=detect();if(!current?.filter||!current.aside)return;const next=!current.filter.checked;if(!narrow.matches&&pinned){pinned=false;savePin();}setAsideOpen(current,next);nodes=current;state();schedule();filterButton.focus({preventScroll:true});});
 function toggleAsidePin(){if(narrow.matches||!nodes?.aside||!nodes.filter)return;pinned=!pinned;savePin();setAsideOpen(nodes,true);state();schedule();}
 function closeFloating(){if(nodes?.aside&&nodes.filter?.checked&&!(pinned&&!narrow.matches)){setAsideOpen(nodes,false);state();schedule();return true;}return false;}
 // Floating filters close on outside interaction. Popups belonging to a filter
 // are rendered outside the aside by the shared Listbox controller.
 document.addEventListener('pointerdown',e=>{if(!enabled||!nodes?.aside||!nodes.filter?.checked||(pinned&&!narrow.matches))return;const path=e.composedPath();if(path.includes(nodes.aside)||path.includes(filterButton)||path.includes(nodes.nativeFilter)||path.some(n=>n instanceof Element&&n.matches('#pget-select-popup,#pget-embedded-hint')))return;if(document.querySelector('dialog:modal'))return;closeFloating();},true);
 document.addEventListener('keydown',e=>{if(e.key!=='Escape'||e.defaultPrevented||!enabled||!nodes?.filter?.checked||(pinned&&!narrow.matches)||panels.length)return;const popup=document.querySelector('#pget-select-popup');if(popup&&!popup.hidden)return;if(closeFloating())filterButton.focus({preventScroll:true});});
 narrow.addEventListener('change',()=>{if(nodes){state();schedule();}});
 document.addEventListener('pointerdown',e=>{if(!e.composedPath().includes(host))closeFrom();},true);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panels.length){closeFrom(panels.length-1,true);e.stopPropagation();}},true);document.addEventListener('change',e=>{if(!globalThis.PGETRowEditor?.owns(e.target))schedule();},true);document.addEventListener('click',e=>{if(!globalThis.PGETRowEditor?.owns(e.target))schedule();},true);window.addEventListener('popstate',schedule);window.addEventListener('resize',()=>{closeFrom();schedule();});nav.addEventListener('scroll',()=>closeFrom(),{passive:true});new MutationObserver(records=>{if(records.some(r=>!globalThis.PGETRowEditor?.owns(r.target)))schedule();}).observe(html,{childList:true,subtree:true,attributes:true,characterData:true,attributeFilter:['class','checked','href','title','data-state']});
 globalThis.PGETShell=Object.freeze({get enabled(){return enabled},get active(){return !!nodes},get asidePinned(){return pinned&&!narrow.matches},toggleAsidePin,collectionTabs,toggle(){enabled=!enabled;try{sessionStorage.setItem('pget-shell-off',enabled?'0':'1');}catch{}if(enabled)sync();else clear();document.dispatchEvent(new Event('pget-appearance-change'));return enabled;}});sync();

 shadow.append(sidebarV6);
 globalThis.PGETNavItem.mount(shadow);
})();
