// V6 collection adapter. Preserve native Etalon actions and table cells.
(() => {
  'use strict';
  if (window !== window.top) return;
  const root=document.documentElement;
  const sortSelector='a[data-action="table-sort-asc"],a[data-action="table-sort-desc"],a.la-sort-up,a.la-sort-down,a[href*="%5Bsort%5D%5B"],a[href*="[sort]["]';
  const editSelector='[data-action="tr-edit"],[data-action="row-edit"],button[title="Row Edit"],button.la-edit';
  const clean=s=>(s||'').replace(/\s+/g,' ').trim();
  const records=new Map(); let pending=null, scheduled=false, down=null;
  function cancel(){if(pending){clearTimeout(pending.timer);pending=null;}}
  function set(el,key,value=''){if(el.getAttribute(key)!==value)el.setAttribute(key,value);}
  function sortDir(a){if(a.matches('[data-action="table-sort-asc"],.la-sort-up'))return 'asc';try{if(/a\[sort\]\[[^\]]+\]=ASC(?:&|$)/i.test(decodeURIComponent(a.getAttribute('href')||'')))return 'asc';}catch{}return 'desc';}
  function textOf(th){const clone=th.cloneNode(true);clone.querySelectorAll('.sort,[data-pget-sort-button],'+sortSelector).forEach(x=>x.remove());return clean(clone.textContent);}
  function activeDir(th){return th.classList.contains('sorted-asc')?'asc':th.classList.contains('sorted-desc')?'desc':null;}
  const sortPaths={asc:'M440-647 244-451q-12 12-28 11.5T188-452q-11-12-11.5-28t11.5-28l264-264q6-6 13-8.5t15-2.5q8 0 15 2.5t13 8.5l264 264q11 11 11 27.5T772-452q-12 12-28.5 12T715-452L520-647v447q0 17-11.5 28.5T480-160q-17 0-28.5-11.5T440-200v-447Z',desc:'M440-313v-447q0-17 11.5-28.5T480-800q17 0 28.5 11.5T520-760v447l196-196q12-12 28-11.5t28 12.5q11 12 11.5 28T772-452L508-188q-6 6-13 8.5t-15 2.5q-8 0-15-2.5t-13-8.5L188-452q-11-11-11-27.5t11-28.5q12-12 28.5-12t28.5 12l195 195Z',none:'M360-440q-17 0-28.5-11.5T320-480v-247l-75 75q-11 11-27.5 11T189-652q-12-12-12-28.5t12-28.5l143-143q6-6 13-8.5t15-2.5q8 0 15 2.5t13 8.5l144 144q12 12 11.5 28T531-652q-12 11-28 11.5T475-652l-75-75v247q0 17-11.5 28.5T360-440ZM600-97q-8 0-15-2.5t-13-8.5L428-252q-12-12-11.5-28t12.5-28q12-11 28-11.5t28 11.5l75 75v-247q0-17 11.5-28.5T600-520q17 0 28.5 11.5T640-480v247l75-75q11-11 27.5-11t28.5 11q12 12 11.5 28.5T771-251L628-108q-6 6-13 8.5T600-97Z'};
  function svg(){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 -960 960 960');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',sortPaths.none);p.setAttribute('fill','currentColor');s.append(p);return s;}
  globalThis.PGETTableSortIcon = svg;
  function restoreSort(th,rec){rec.button.remove();for(const n of rec.labels){if(n.isConnected){n.before(...n.childNodes);n.remove();}}for(const a of rec.links)a.removeAttribute('data-pget-native-sort');if(rec.originalAria===null)th.removeAttribute('aria-sort');else th.setAttribute('aria-sort',rec.originalAria);th.removeAttribute('data-pget-sort-head');records.delete(th);}
  function syncSort(th){
    const links=[...th.querySelectorAll(sortSelector)].filter(a=>a.closest('th')===th);
    let rec=records.get(th);if(rec&&(!rec.button.isConnected||links.length!==rec.links.length||links.some((a,i)=>a!==rec.links[i]))){restoreSort(th,rec);rec=null;}
    if(!links.length)return;
    const dir=activeDir(th);const next=dir==='asc'?'desc':'asc';const target=links.find(a=>sortDir(a)===next)||links[0];
    if(!rec){
      const label=textOf(th);const button=document.createElement('button');button.type='button';button.setAttribute('data-pget-sort-button','');const span=document.createElement('span');span.className='pget-sort-label';span.textContent=label;const mark=document.createElement('span');mark.className='pget-sort-mark';mark.append(svg());button.append(span,mark);
      // The native label is preserved. Only replace plain-text headings; icon/action headings keep their native controls.
      const wrapper=links[0].closest('.sort')?.parentElement||th;
      const nativeLabels=[];const labelNodes=[...wrapper.childNodes].filter(n=>n.nodeType===3&&clean(n.textContent));
      const plain=label&&labelNodes.map(n=>clean(n.textContent)).join(' ')===label&&!([...wrapper.children].some(e=>!e.matches('.sort')&&!e.matches(sortSelector)));
      if(plain){for(const n of labelNodes){const span=document.createElement('span');span.setAttribute('data-pget-native-sort-label','');n.before(span);span.append(n);nativeLabels.push(span);}}
      else span.textContent='';
      wrapper.insertBefore(button,links[0].closest('.sort')||links[0]);
      rec={button,links,labels:nativeLabels,originalAria:th.getAttribute('aria-sort')};records.set(th,rec);
      button.addEventListener('click',()=>{const t=records.get(th)?.target;if(t?.isConnected)t.click();});
      set(th,'data-pget-sort-head');
      for(const a of links)set(a,'data-pget-native-sort');
    }
    rec.target=target;set(rec.button.querySelector('.pget-sort-mark svg path'),'d',sortPaths[dir||'none']);set(rec.button,'data-pget-sort-direction',dir||'none');set(rec.button,'data-pget-sort-next',sortDir(target));
    set(rec.button,'aria-label',(textOf(th)||links[0].title||'Стовпець')+': '+(sortDir(target)==='asc'?'сортувати за зростанням':'сортувати за спаданням'));
    if(dir)set(th,'aria-sort',dir==='asc'?'ascending':'descending');else if(th.hasAttribute('aria-sort'))th.removeAttribute('aria-sort');
  }
  const tableSelector='[data-pget-main-table]';
  function productTable(table){if(!table)return false;try{const q=new URLSearchParams(location.pathname.split('/p/run/')[1]||'');if(q.get('a[config]'))return q.get('a[name]')==='article'&&q.get('a[config]')==='article-item';}catch{}return /^Товари\b|^Товари(?:\s|:|$)/u.test(clean(document.querySelector('[data-pget-page-heading]')?.textContent||document.title));}
  function selectIntersects(node){const s=window.getSelection();if(!s||s.isCollapsed)return false;for(let i=0;i<s.rangeCount;i++)if(s.getRangeAt(i).intersectsNode(node))return true;return false;}
  function editButton(cell){const row=cell.closest('tr');return row&&[...row.querySelectorAll(editSelector)].find(b=>b.closest('tr')===row&&!b.matches(':disabled,.displayNone'));}
  function edit(cell){const button=editButton(cell);if(root.hasAttribute('data-pget-shell')&&cell.isConnected&&cell.hasAttribute('data-pget-edit-name')&&button?.isConnected&&!selectIntersects(cell))button.click();}
  function getCell(e){return e.target instanceof Element?e.target.closest('[data-pget-edit-name]'):null;}
  function interactive(e,cell){return e.target instanceof Element&&!!e.target.closest('a,button,input,select,textarea,[contenteditable=true]')&&!cell.matches('a,button,input,select,textarea,[contenteditable=true]');}
  document.addEventListener('pointerdown',e=>{cancel();const c=getCell(e);down=c?{c,x:e.clientX,y:e.clientY,moved:false}:null;},true);
  document.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>4)down.moved=true;},true);
  document.addEventListener('click',e=>{const c=getCell(e);if(!c||interactive(e,c))return;cancel();if(e.detail>1||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||selectIntersects(c)||down?.c===c&&down.moved)return;if(e.detail===0){edit(c);return;}pending={timer:setTimeout(()=>{pending=null;edit(c);},250)};},true);
  document.addEventListener('dblclick',e=>{if(getCell(e))cancel();},true);
  document.addEventListener('keydown',e=>{const c=getCell(e);if(c&&e.target===c&&['Enter',' '].includes(e.key)&&!e.ctrlKey&&!e.metaKey){e.preventDefault();cancel();edit(c);}},true);
  document.addEventListener('selectionchange',()=>{if(pending&&!window.getSelection()?.isCollapsed)cancel();});
  function cleanProduct(){for(const e of document.querySelectorAll('[data-pget-edit-name],[data-pget-hide-edit],[data-pget-hide-extid],[data-pget-product-table]')){if(e.hasAttribute('data-pget-edit-name')){e.removeAttribute('tabindex');e.removeAttribute('role');e.removeAttribute('aria-label');}for(const key of ['data-pget-edit-name','data-pget-hide-edit','data-pget-hide-extid','data-pget-product-table'])e.removeAttribute(key);}}
  function products(table,headers,product=true){if(product)set(table,'data-pget-product-table');const ext=product?headers.findIndex(h=>/^ext\s*id$/i.test(textOf(h))):-1;const name=headers.findIndex(h=>h.getAttribute('data-pget-product-kind')==='name'||/^(name\s*short|назва(?: товару)?|name|заголовок|название|title)$/i.test(clean(h.querySelector('.pget-sort-label')?.textContent)||textOf(h)));if(ext>=0)set(headers[ext],'data-pget-hide-extid');
    // Skip editing/detail rows: colspans belong to native forms and must not be hidden.
    for(const row of [...table.tBodies].flatMap(b=>[...b.rows])){if(row.cells.length!==headers.length||[...row.cells].some(c=>c.colSpan!==1))continue;if(ext>=0)set(row.cells[ext],'data-pget-hide-extid');if(name<0)continue;const c=row.cells[name];const b=editButton(c);if(!b||!clean(c.textContent)||c.querySelector('input:not([type=hidden]),textarea,select,[contenteditable=true]'))continue;set(b,'data-pget-hide-edit');set(c,'data-pget-edit-name');set(c,'tabindex','0');set(c,'role','button');set(c,'aria-label','Редагувати: '+clean(c.textContent));}
    if(ext>=0){for(const cg of table.querySelectorAll(':scope > colgroup')){const cols=[...cg.children];if(cols.length===headers.length&&cols.every(c=>c.span===1))set(cols[ext],'data-pget-hide-extid');}for(const row of table.tFoot?.rows||[]){if(row.cells.length===headers.length&&[...row.cells].every(c=>c.colSpan===1))set(row.cells[ext],'data-pget-hide-extid');}}
  }
  function sync(){scheduled=false;const table=root.hasAttribute('data-pget-shell')?document.querySelector(tableSelector):null;globalThis.PGETProductLayout?.sync(table);for(const [th,rec] of records)if(!table||th.closest('table')!==table||!th.isConnected)restoreSort(th,rec);if(!table){cancel();cleanProduct();return;}const headers=[...([...(table.tHead?.rows||[])].findLast(r=>r.querySelector(':scope > th'))?.cells||[])];for(const th of headers)syncSort(th);if(productTable(table))products(table,headers);else {if(table.hasAttribute('data-pget-product-table'))cleanProduct();products(table,headers,false);}}
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(sync);}}
  new MutationObserver(records=>{if(records.some(r=>!globalThis.PGETRowEditor?.owns(r.target)))schedule();}).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-pget-shell','data-pget-main-table','class','href','data-action'],characterData:true});window.addEventListener('popstate',schedule);schedule();
})();
