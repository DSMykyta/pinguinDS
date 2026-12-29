/**
 * ╔═════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHARED DATA COLLECTION                                                               ║
 * ╠═════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: One dataset, sortable native table, optional tiles, circular row selection,            ║
 * ║ ЗАЛЕЖНОСТІ: ../view-switch/view-switch.js, ../checkbox/checkbox.js, ../menu/menu.js,                ║
 * ║ collection-header.js, collection-filters.js, ../icon/icon.js, ../pagination/pagination.js.          ║
 * ║ ПУБЛІЧНИЙ API: createCollectionView()                                                               ║
 * ║ ПРИНЦИП: one legacy-inspired pagination service and existing Menu actions. Data fetching,           ║
 * ║ business actions belong to the caller; view choice is shared.                                              ║
 * ╚═════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createViewSwitch } from '../view-switch/view-switch.js';
import { mountScrollFade } from '../scroll-fade/scroll-fade.js';
import { createStoredChoice } from '../../core/preferences.js';
import { createCheckbox } from '../checkbox/checkbox.js';
import { createMenu } from '../menu/menu.js';
import { createIcon } from '../icon/icon.js';
import { createIconButton } from '../button/button.js';
import { createCollectionHeader } from './collection-header.js';
import { getFilterValues, matchesColumnFilters, getColumnOptions } from './collection-filters.js';
import { createPagination, DEFAULT_PAGE_SIZES } from '../pagination/pagination.js';
import { createCellEditor } from '../cell-editor/cell-editor.js';
import { createEmptyState } from '../empty-state/empty-state.js';
import { createCloudGradient } from '../cloud-gradient/cloud-gradient.js';
import { createBodyTransition } from '../size-transition/body-transition.js';
import { createFallbackPlan } from '../image-fallback/image-fallback.js';
import { mountPhotoCharmHover } from '../photo-charm/photo-charm.js';
import { createMaterialLoader } from '../busy-overlay/busy-overlay.js';

const collator = new Intl.Collator('uk', { numeric:true, sensitivity:'base' });
let collectionSequence=0;
const DENSITIES = new Set(['compact', 'comfortable']);
function compareValues(a,b) {
  if(a==null&&b==null)return 0;
  if(a==null)return 1;
  if(b==null)return -1;
  if(typeof a==='number'&&typeof b==='number')return a-b;
  return collator.compare(String(a),String(b));
}
function appendContent(target,value) {
  if(value instanceof Node) target.append(value);
  else if(value!=null)target.textContent=String(value);
}
// A pure control cell may contain wrappers, but never ordinary text or a mixed label.
function isControlContent(value) {
  if (!(value instanceof Element)) return false;
  // Badges are data labels, including actionable badges; keep leading alignment.
  if (value.matches('.pg-badge')) return false;
  if (value.matches('button, .pg-checkbox:has(.pg-checkbox__copy--sr-only), .pg-link__group')) return true;
  const children = [...value.childNodes].filter(node => node.nodeType !== Node.TEXT_NODE || node.textContent.trim());
  return children.length > 0 && children.every(isControlContent);
}
function validateColumns(columns) {
  if(!Array.isArray(columns)||!columns.length)throw new TypeError('Collection needs columns');
  const keys=new Set();
  for(const column of columns) {
    if(!column||typeof column.key!=='string'||!column.key||
      typeof column.label!=='string'||!column.label.trim()||keys.has(column.key)||
      (column.align!==undefined&&!['start','center','end'].includes(column.align))||
      (column.width!==undefined&&(!Number.isFinite(column.width)||column.width<=0))||
      (column.render!==undefined&&typeof column.render!=='function')||
      (column.wrap!==undefined&&typeof column.wrap!=='boolean')||
      (column.sortValue!==undefined&&typeof column.sortValue!=='function')||
      (column.searchValue!==undefined&&typeof column.searchValue!=='function')||
      (column.filterValue!==undefined&&typeof column.filterValue!=='function')||
      (column.filterable!==undefined&&typeof column.filterable!=='boolean')) {
      throw new TypeError('Invalid collection column');
    }
    keys.add(column.key);
  }
}
export function createCollectionView({
  label,rows=null,columns,getRowId=row=>row.id,renderTile,renderCard,renderCardAction=null,tileColumns=null,
  modes=['table'],initialMode='table',modeStorageKey=null,initialSort=null,
  selectable=false,rowActions=[],pageSize=25,density='compact',errorPresentation=null,getRowWeight=null,
  onModeChange,onSortChange,onSelectionChange,onRowAction,onEditRow,onEditCell,onDensityChange,onFiltersChange,onPresentationChange,rowActionLabel='Редагувати',
}={}) {
  if(typeof label!=='string'||!label.trim())throw new TypeError('Collection label is required');
  if(typeof getRowId!=='function')throw new TypeError('getRowId must be a function');
  if(getRowWeight!==null&&typeof getRowWeight!=='function')throw new TypeError('getRowWeight must be a function');
  validateColumns(columns);
  if(!Array.isArray(modes)||!modes.length||new Set(modes).size!==modes.length||
    modes.some(mode=>!['table','tiles','card'].includes(mode))||!modes.includes(initialMode)||
    (modes.includes('tiles')&&typeof renderTile!=='function')||
    (modes.includes('card')&&typeof renderCard!=='function')) {
    throw new TypeError('Collection requires valid view modes and matching renderers');
  }
  if(renderCardAction!==null&&(typeof renderCardAction!=='function'||!modes.includes('card')))throw new TypeError('Card action requires card mode and a renderer');
  if(initialSort!==null&&(!columns.some(col=>col.key===initialSort.key&&col.sortable!==false)||
      !['asc','desc'].includes(initialSort.direction)))throw new TypeError('Invalid initial sort');
  if(!Array.isArray(rowActions)||rowActions.some(item=>!item||
    typeof item.label!=='string'||typeof item.value!=='string'))throw new TypeError('Invalid row actions');
  if(!DENSITIES.has(density))throw new RangeError('Unsupported collection density');
  if(tileColumns!==null&&(!Number.isSafeInteger(tileColumns)||tileColumns<1))throw new RangeError('Invalid tile column count');

  const element=document.createElement('section');
  element.className='pg-collection-view pg-table-surface';
  element.setAttribute('aria-label',label);
  element.dataset.pgSelectable=String(Boolean(selectable));
  element.dataset.pgRowActions=String(rowActions.length>0);
  element.dataset.pgRowEdit=String(typeof onEditRow==='function');
  element.dataset.pgDensity=density;
  if(tileColumns!==null){
    element.dataset.pgFixedTileColumns='true';
    element.style.setProperty('--pg-collection-tile-columns',String(tileColumns));
  }
  const tableScroller=document.createElement('div');
  tableScroller.className='pg-collection-view__table-scroll pg-scrollbar';
  tableScroller.tabIndex=0;
  tableScroller.setAttribute('role','region');
  tableScroller.setAttribute('aria-label','Таблиця: '+label+'. Перегляд записів.');
  const table=document.createElement('table');
  table.className='pg-collection-view__table pg-table';
  table.dataset.pgMobileRecords='';
  table.setAttribute('role','table');
  const tableId='pg-collection-table-'+(++collectionSequence);
  const caption=document.createElement('caption');
  caption.className='pg-collection-view__caption pg-table__caption';
  caption.textContent=label;
  const thead=document.createElement('thead');
  const heading=document.createElement('tr');
  const tbody=document.createElement('tbody');
  thead.id=tableId+'-columns';
  thead.setAttribute('role','rowgroup');
  heading.setAttribute('role','row');
  tbody.setAttribute('role','rowgroup');
  const tiles=document.createElement('div');
  tiles.className='pg-collection-view__tiles pg-scrollbar';
  tiles.setAttribute('role','list');
  tiles.setAttribute('aria-label','Плитки: '+label);
  const cardStage=document.createElement('div');
  cardStage.className='pg-collection-view__card-stage';
  cardStage.setAttribute('role','region');
  cardStage.setAttribute('aria-label','Картка: '+label);
  cardStage.hidden=true;
  const cardActionHost=document.createElement('div');
  cardActionHost.className='pg-collection-view__card-action';
  cardActionHost.hidden=true;
  const empty=document.createElement('div');
  empty.className='pg-collection-view__empty';
  empty.textContent='Немає записів';
  empty.setAttribute('role','status');
  empty.hidden=true;
  const controller=new AbortController();
  const clearPhotoGlow=mountPhotoCharmHover(tiles,{tileSelector:'.pg-collection-view__tile',cardSelector:'.pg-collection-view__card',signal:controller.signal});
  const headers=new Map();
  const hiddenColumns=new Set(columns.filter(column=>column.optional).map(column=>column.key));
  const filters=new Map();
  const selected=new Set();
  const editColumnKey=columns.find(column=>column.primary)?.key??columns[0].key;
  // A compact record can nominate its two most useful secondary fields.
  // The same cells remain available on desktop and in the expanded record.
  if(hiddenColumns.has(editColumnKey))throw new TypeError('Primary column cannot be optional');
  const secondary=columns.filter(column=>column.key!==editColumnKey);
  const nominated=secondary.filter(column=>column.mobileSummary===true);
  const summaryKeys=new Set([editColumnKey,...(nominated.length?nominated:secondary.slice(0,2)).map(column=>column.key)]);
  const expandedRows=new Set();
  let cellSequence=0;
  let editClickTimer=null;
  const rowControls=[];
  const cellEditor = typeof onEditCell === 'function' && columns.some(column=>column.editable)
    ? createCellEditor({host:element}) : null;
  let dataset=[];
  // Every switchable collection has a stable identity; the caller supplies
  // only the key and default. Both user and programmatic mode changes persist.
  let modePreference=null;
  if(modes.length>1){
    if(!modeStorageKey)throw new TypeError('Switchable collection requires modeStorageKey');
    let storage=null;
    try{storage=element.ownerDocument.defaultView.localStorage;}catch{/* Storage may be blocked. */}
    modePreference=createStoredChoice({storage,key:modeStorageKey,choices:modes,defaultValue:initialMode});
  }
  let currentMode=modePreference?.getValue()??initialMode;
  let listPageSize=pageSize,changingMode=false;
  const viewBody=()=>currentMode==='table'?tbody:currentMode==='card'?cardStage:tiles;
  let currentDensity=density;
  let sort=initialSort?{...initialSort}:null;
  let query='';
  let sortedCache=null;
  let dataState='ready',dataMessage='';
  let errorCloud=null,loader=null,presentation;
  // Only the visual body is cross-faded. Data, header, filter popovers,
  // selection, pagination and keyboard focus update synchronously.
  const win=element.ownerDocument.defaultView;
  const bodyMotion=createBodyTransition({element});
  // A single backdrop belongs to the gallery, not to a record.
  // Its WebGL canvas never enters the outgoing animation clone.
  let cardCloud=null,cardCloudFrame=0;
  function clearCardCloud(){
    if(cardCloudFrame)win.cancelAnimationFrame(cardCloudFrame);
    cardCloudFrame=0;
    cardCloud?.destroy();cardCloud=null;
  }
  function syncCardCloud(){
    if(cardStage.hidden){clearCardCloud();return;}
    if(!cardCloud){
      cardCloud=createCloudGradient({tone:'tertiary',background:'page'});
      cardCloud.element.classList.add('pg-collection-view__card-cloud');
      element.insertBefore(cardCloud.element,cardStage);
    }
    const cloud=cardCloud;
    if(!cardCloudFrame)cardCloudFrame=win.requestAnimationFrame(()=>{
      cardCloudFrame=0;
      if(cardCloud===cloud&&cloud.element.isConnected)cloud.mount();
    });
  }
  function cardPositions(){
    const positions=new Map();
    if(currentMode!=='card'||presentation!=='ready'||cardStage.hidden||!bodyMotion.canAnimate())return positions;
    for(const card of cardStage.children){
      const id=card.dataset.pgRowId??card.dataset.pgCardPreviewId;
      if(id!=null)positions.set(id,{rect:card.getBoundingClientRect(),opacity:Number(win.getComputedStyle(card).opacity)});
    }
    return positions;
  }
  function snapshotBody(next,shown){
    if(currentMode==='card'&&presentation==='ready'&&!cardStage.hidden){
      const old=cardStage.firstElementChild;
      const nextId=shown.length?String(getRowId(shown[0])):null;
      if(old&&old.dataset.pgRowId!==nextId&&['ready','no-results'].includes(next)){
        // Navigation and filtering are not removal. Keep surviving cards and
        // let the shared position transition move them to their new slots.
        if(dataset.some(row=>String(getRowId(row))===old.dataset.pgRowId))return null;
        // Only the removed active card leaves; never swipe its neighbors.
        const clone=cardStage.cloneNode(false);
        const card=old.cloneNode(true);
        card.removeAttribute('data-pg-row-id');
        card.querySelectorAll('[id],[data-pg-row-id]').forEach(node=>{
          node.removeAttribute('id');node.removeAttribute('data-pg-row-id');
        });
        clone.append(card);
        const exit=bodyMotion.capture(cardStage,{content:clone});
        if(exit){
          exit.direction=1;
          exit.axis='y';
          exit.distance=old.getBoundingClientRect().height;
          exit.removedCard=true;
          return exit;
        }
      }
    }
    if(!bodyMotion.canAnimate()||!['ready','no-results'].includes(presentation)||
        !['ready','no-results'].includes(next)||presentation===next)return null;
    const outgoing=presentation==='no-results'?empty:viewBody();
    if(outgoing.hidden||!outgoing.getClientRects().length)return null;
    const opacity=Number(win.getComputedStyle(outgoing).opacity);
    const incomingOpacity=bodyMotion.isRunning()?1-opacity:0;
    const root=element.getBoundingClientRect(),rect=outgoing.getBoundingClientRect();
    const viewport=(presentation==='no-results'&&empty.parentElement===tableScroller||outgoing===tbody)?tableScroller:element;
    const bounds=viewport.getBoundingClientRect();
    const headerBottom=viewport===tableScroller?thead.getBoundingClientRect().bottom:bounds.top;
    const left=Math.max(root.left,bounds.left,rect.left),
      top=Math.max(root.top,headerBottom,rect.top),
      right=Math.min(root.right,bounds.left+viewport.clientWidth,rect.right),
      bottom=Math.min(root.bottom,bounds.top+viewport.clientHeight,rect.bottom);
    if(right<=left||bottom<=top)return null;
    const layer=document.createElement('div');
    layer.className='pg-body-transition__exit pg-collection-view__body-exit';
    layer.setAttribute('aria-hidden','true');layer.inert=true;
    Object.assign(layer.style,{left:left-root.left+'px',top:top-root.top+'px',
      width:right-left+'px',height:bottom-top+'px'});
    const content=document.createElement('div');
    Object.assign(content.style,{position:'absolute',left:rect.left-left+'px',
      top:rect.top-top+'px',width:rect.width+'px',height:rect.height+'px'});
    let cloud=null;
    if(outgoing===empty){
      // Keep the actual WebGL renderer alive through its exit. Never clone a
      // canvas (which would lose its frame), or destroy it before the fade.
      const copy=empty.cloneNode(false);
      copy.removeAttribute('role');copy.style.height='100%';
      copy.append(...empty.childNodes);
      cloud=errorCloud;errorCloud=null;
      content.append(copy);
    }else if(outgoing===tbody){
      const copy=table.cloneNode(false);
      // Keep the shared table skin but avoid a second live collection-table hook.
      copy.classList.remove('pg-collection-view__table');
      copy.style.width=rect.width+'px';copy.style.minWidth='0';
      const colgroup=document.createElement('colgroup');
      for(const cell of heading.cells){
        const col=document.createElement('col');
        col.style.width=cell.getBoundingClientRect().width+'px';colgroup.append(col);
      }
      copy.append(colgroup,tbody.cloneNode(true));content.append(copy);
    }else {
      const copy=outgoing.cloneNode(true);
      copy.style.height=rect.height+'px';
      content.append(copy);
    }
    // A short-lived, inert visual layer has no duplicate IDs or active controls.
    content.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
    content.querySelectorAll('[data-pg-row-id]').forEach(node=>node.removeAttribute('data-pg-row-id'));
    layer.append(content);element.append(layer);
    return {layer,cleanup:()=>cloud?.destroy(),opacity,incomingOpacity,animation:null};
  }
  function getPresentation(){return presentation;}
  function hasCollectionControls(){return presentation==='ready'||presentation==='no-results';}
  function clearLoader(){loader?.destroy();loader=null;}
  function clearErrorCloud(){errorCloud?.destroy();errorCloud=null;}

  const switcher=modes.length>1?createViewSwitch({
    modes,value:currentMode,
    onChange(next) {setMode(next);},
  }):null;

  // One compact disclosure for the real header controls, not duplicated filters.
  const headerActions=document.createElement('div');
  headerActions.className='pg-collection-view__header-actions';
  if(switcher)headerActions.append(switcher.element);
  const columnsButton=document.createElement('button');
  columnsButton.type='button';
  columnsButton.className='pg-button pg-button--compact pg-collection-view__columns-toggle';
  columnsButton.textContent='Стовпці';
  columnsButton.setAttribute('aria-label','Стовпці: сортування та фільтри');
  columnsButton.setAttribute('aria-controls',thead.id);
  columnsButton.setAttribute('aria-expanded','false');
  headerActions.append(columnsButton);
  function setColumnsOpen(open){
    table.toggleAttribute('data-pg-mobile-columns-open',open);
    columnsButton.setAttribute('aria-expanded',String(open));
    if(!open)closeHeaders();
  }
  columnsButton.addEventListener('click',()=>{
    const open=columnsButton.getAttribute('aria-expanded')!=='true';
    setColumnsOpen(open);
    if(open)tableScroller.scrollTop=0;
  },{signal:controller.signal});
  const compact=win.matchMedia('(max-width: 640px)');
  compact.addEventListener('change',()=>setColumnsOpen(false),{signal:controller.signal});
  const pageControl=createPagination({
    total:0,pageSize:currentMode==='card'?1:pageSize,
    sizes:modes.includes('card')?[1,...DEFAULT_PAGE_SIZES]:DEFAULT_PAGE_SIZES,
    onChange:()=>{if(!changingMode)renderData();},
    label:'Сторінки: '+label,
  });

  let allCheckbox=null;
  if(selectable) {
    const th=document.createElement('th');
    th.scope='col';
    th.className='pg-collection-view__selection-cell';
    th.setAttribute('aria-label','Вибір записів');
    allCheckbox=createCheckbox({
      label:'Вибрати всі на поточній сторінці',showLabel:false,
      onChange:()=>{
        const pageRows=getVisibleRows();
        // Mixed means "clear what is selected", never "select the rest".
        // The same rule applies when every visible row is already selected.
        const hadSelection=pageRows.some(row=>selected.has(String(getRowId(row))));
        pageRows.forEach(row=>{
          const id=String(getRowId(row));
          if(hadSelection)selected.delete(id);else selected.add(id);
        });
        syncSelection();
        notifySelection();
      },
    });
    const controls=document.createElement('div');
    controls.className='pg-collection-view__row-controls';
    controls.append(allCheckbox.element);
    th.append(controls);
    heading.append(th);
  }

  for(const column of columns) {
    const th=document.createElement('th');
    th.scope='col';
    th.dataset.pgColumn=column.key;
    th.id=tableId+'-'+columns.indexOf(column);
    th.setAttribute('role','columnheader');
    if(column.width!==undefined)Object.assign(th.style,{width:column.width+'px',minWidth:'0',maxWidth:'none',boxSizing:'border-box'});
    if(column.align)th.dataset.pgAlign=column.align;
    if(column.primary)th.dataset.pgPrimary='true';
    const control=createCollectionHeader({
      column,th,
      getOptions:()=>getColumnOptions(dataset,column,dataset.filter(row=>
        matchesQuery(row)&&matchesColumnFilters(row,columns,filters,column.key))),
      getFilter:()=>filters.has(column.key)?[...filters.get(column.key)]:null,
      onFilter:values=>setFilter(column.key,values),
      onSort:direction=>setSort(column.key,direction),
      onOpen:()=>closeHeaders(),
    });
    th.append(control.element);
    headers.set(column.key,{th,control});
    if(!hiddenColumns.has(column.key))heading.append(th);
  }

  if(rowActions.length) {
    const th=document.createElement('th');
    th.scope='col';
    th.className='pg-collection-view__actions-cell';
    th.setAttribute('aria-label','Дії');
    heading.append(th);
  }

  thead.append(heading);
  table.append(caption,thead,tbody);
  tableScroller.append(table);
  element.append(tableScroller,tiles,cardStage,cardActionHost,empty);
  const tileFade = mountScrollFade(tiles, { scrollers: [tiles] });
  const tableFade = mountScrollFade(tableScroller, { scrollers: [tableScroller], edges: 'bottom' });
  // Pagination has exactly one visual owner: the Shell Footer. Never append it to Main.

  function closeHeaders() {
    for(const {control} of headers.values())control.close();
  }
  function matchesQuery(row) {
    const match=query.trim().toLocaleLowerCase('uk');
    return !match||columns.some(column=>String((column.searchValue?column.searchValue(row):row[column.key])??'').toLocaleLowerCase('uk').includes(match));
  }
  function getFilters() {
    return Object.fromEntries([...filters].map(([key,values])=>[key,[...values]]));
  }
  function updateFilterResults() {
    sortedCache=null;
    const onFirstPage=pageControl.getState().page===1;
    pageControl.setPage(1);
    if(onFirstPage)renderData();
    if(selectable&&selected.size)notifySelection();
    onFiltersChange?.(getFilters());
  }
  function setFilter(key,values) {
    const column=columns.find(item=>item.key===key&&item.filterable);
    if(!column)throw new RangeError('Column does not support filtering');
    if(values!==null&&(!Array.isArray(values)||values.some(value=>
      !['string','number'].includes(typeof value))))throw new TypeError('Filter values must be an array or null');
    const selectedValues=values===null?null:new Set(values.map(String));
    const available=new Set(dataset.flatMap(row=>getFilterValues(row,column)));
    if(selectedValues===null||(available.size>0&&selectedValues.size===available.size&&
      [...available].every(value=>selectedValues.has(value))))filters.delete(key);
    else filters.set(key,selectedValues);
    updateFilterResults();
  }
  function clearFilters() {
    if(!filters.size)return;
    filters.clear();
    updateFilterResults();
  }
  function sortedRows() {
    if(sortedCache!==null)return sortedCache;
    const filtered=dataset.filter(row=>matchesQuery(row)&&matchesColumnFilters(row,columns,filters));
    if(!sort)return (sortedCache=[...filtered]);
    const column=columns.find(col=>col.key===sort.key);
    sortedCache=filtered.map((row,index)=>({row,index})).sort((a,b)=>{
      const value=column.sortValue||((record)=>record[column.key]);
      const delta=compareValues(value(a.row),value(b.row));
      return (sort.direction==='asc'?delta:-delta)||(a.index-b.index);
    }).map(item=>item.row);
    return sortedCache;
  }
  function getVisibleRows() {
    const all=sortedRows();
    const {start,end}=pageControl.getState();
    return all.slice(start,end);
  }
  function getSelectedIds() {return [...selected];}
  function getSelectionSummary() {
    const results=new Set(sortedRows().map(row=>String(getRowId(row))));
    const onPage=new Set(getVisibleRows().map(row=>String(getRowId(row))));
    let inResults=0,onCurrentPage=0;
    for(const id of selected) {
      if(results.has(id))inResults++;
      if(onPage.has(id))onCurrentPage++;
    }
    return Object.freeze({
      total:selected.size,inResults,onCurrentPage,
      outsideResults:selected.size-inResults,
      outsidePage:selected.size-onCurrentPage,
    });
  }
  function notifySelection() {
    onSelectionChange?.(getSelectedIds(),getSelectionSummary());
  }
  // Keep keyboard focus on the same row action after the DOM is recreated.
  function captureRowFocus() {
    const active=document.activeElement;
    if(!(active instanceof Element)||!element.contains(active))return null;
    const host=active.closest('[data-pg-row-id]');
    if(!host)return null;
    let selector=null;
    if(active.matches('.pg-checkbox__control'))selector='.pg-checkbox__control';
    else if(active.matches('.pg-menu__trigger,.pg-menu__item'))selector='.pg-menu__trigger';
    else if(active.matches('[data-pg-action="cell-edit"]'))selector='[data-pg-column="'+CSS.escape(active.dataset.pgColumn)+'"]';
    else if(active.matches('[data-pg-action="row-edit"]'))selector='[data-pg-action="row-edit"]';
    else if(active.matches('[data-pg-action="mobile-record-details"]'))selector='[data-pg-action="mobile-record-details"]';
    else if(active.matches('.pg-collection-view__tile-open'))selector='.pg-collection-view__tile-open';
    if(!selector)return null;
    const peers=[...host.parentElement.children];
    return {id:host.dataset.pgRowId,index:peers.indexOf(host),selector};
  }
  function restoreRowFocus(previous) {
    if(!previous)return;
    const view=viewBody();
    const hosts=[...view.children];
    const host=hosts.find(item=>item.dataset.pgRowId===previous.id)
      ??hosts[Math.min(previous.index,hosts.length-1)];
    const target=host?.querySelector(previous.selector)
      ??host?.querySelector('.pg-checkbox__control,.pg-menu__trigger,.pg-collection-view__tile-open');
    target?.focus({preventScroll:true});
  }
  function syncSelection() {
    if(!selectable)return;
    const visible=getVisibleRows();
    const n=visible.filter(row=>selected.has(String(getRowId(row)))).length;
    allCheckbox.setChecked(visible.length>0&&n===visible.length);
    allCheckbox.setIndeterminate(n>0&&n<visible.length);
    rowControls.forEach(({id,checkbox,tileCheckbox})=>{
      checkbox?.setChecked(selected.has(id));
      tileCheckbox?.setChecked(selected.has(id));
    });
    element.dataset.pgSelectedCount=String(selected.size);
    tbody.querySelectorAll('tr').forEach(row=>{
      row.dataset.pgSelected=String(selected.has(row.dataset.pgRowId));
    });
    tiles.querySelectorAll('[data-pg-row-id]').forEach(tile=>{
      tile.dataset.pgSelected=String(selected.has(tile.dataset.pgRowId));
    });
  }
  function setRowSelected(id,checked) {
    if(checked)selected.add(id);else selected.delete(id);
    syncSelection();
    notifySelection();
  }
  // Delay only actual pointer clicks to distinguish single-click from
  // double-click text selection. A single timer belongs to the collection.
  function cancelPendingEdit() {
    if(editClickTimer!==null)clearTimeout(editClickTimer);
    editClickTimer=null;
  }
  function editFromName(event, content, row) {
    cancelPendingEdit();
    if(event.detail>1)return;
    const selection=content.ownerDocument.getSelection();
    if(selection && !selection.isCollapsed) {
      for(let i=0;i<selection.rangeCount;i++) {
        if(selection.getRangeAt(i).intersectsNode(content))return;
      }
    }
    if(event.detail===0) {
      onEditRow(row);
      return;
    }
    editClickTimer=setTimeout(()=>{
      editClickTimer=null;
      if(content.isConnected)onEditRow(row);
    },250);
  }
  function cleanupRows() {
    clearPhotoGlow();
    cancelPendingEdit();
    cellEditor?.close({immediate:true,restore:false,notify:false});
    rowControls.forEach(({checkbox,menu,tileCheckbox,tileMenu,rowController})=>{
      rowController?.abort();
      checkbox?.destroy();menu?.destroy();
      tileCheckbox?.destroy();tileMenu?.destroy();
    });
    rowControls.length=0;
  }
  function renderData() {
    const previousFocus=captureRowFocus();
    const all=sortedRows();
    // Temporary status must preserve the page and item count.
    // setRows() updates and clamps on recovery.
    if(dataState==='ready'){
      const additionalTotal=getRowWeight===null?null:all.reduce((sum,row)=>{
        const weight=getRowWeight(row);
        if(!Number.isSafeInteger(weight)||weight<0)throw new TypeError('Row weight must be a non-negative integer');
        return sum+weight;
      },0);
      pageControl.setTotal(all.length,additionalTotal);
    }
    const {start,end}=pageControl.getState();
    const shown=dataState==='ready'?all.slice(start,end):[];
    const nextPresentation=dataState==='error'?'unavailable'
      :dataState==='loading'?'loading'
      :all.length===0?'no-results':'ready';
    // Cancel any previous visual layer before measuring. Rapid toggles always
    // keep the newest real data, never queue delayed renders.
    const previousCards=cardPositions();
    const oldActive=cardStage.firstElementChild?.dataset.pgRowId;
    const exit=snapshotBody(nextPresentation,shown);
    bodyMotion.cancel();
    cleanupRows();
    tbody.replaceChildren();
    tiles.replaceChildren();
    cardStage.replaceChildren();
    cardActionHost.replaceChildren();
    const fallbackPlan=currentMode==='tiles'?createFallbackPlan(all.map(row=>String(getRowId(row)))):null;
    for(const row of shown) {
      const id=String(getRowId(row));
      const rowController=new AbortController();
      let checkbox=null,menu=null,tileCheckbox=null,tileMenu=null;
      if(currentMode==='table') {
      const tr=document.createElement('tr');
      tr.setAttribute('role','row');
      tr.dataset.pgRowId=id;
      let primaryCell=null;
      const detailCells=[];
      if(selectable) {
        checkbox=createCheckbox({
          label:'Вибрати: '+String(row.name??id),showLabel:false,
          checked:selected.has(id),
          onChange:checked=>setRowSelected(id,checked),
        });
        const cell=document.createElement('td');
        cell.className='pg-collection-view__selection-cell';
        const controls=document.createElement('div');
        controls.className='pg-collection-view__row-controls';
        controls.append(checkbox.element);
        cell.append(controls);
        tr.append(cell);
      }
      for(const column of columns) {
        if(hiddenColumns.has(column.key))continue;
        const td=document.createElement('td');
        td.dataset.pgColumn=column.key;
        td.dataset.pgColumnLabel=column.label;
        td.toggleAttribute('data-pg-mobile-primary',column.key===editColumnKey);
        if(column.key===editColumnKey)primaryCell=td;
        // Keep matching search fields visible even if normally secondary.
        const match=query.trim().toLocaleLowerCase('uk');
        if(!summaryKeys.has(column.key)&&!(match&&String(row[column.key]??'').toLocaleLowerCase('uk').includes(match))){
          td.dataset.pgMobileDetail='';
          td.id=tableId+'-detail-'+(++cellSequence);
          detailCells.push(td);
        }
        td.setAttribute('role','cell');
        td.setAttribute('headers',tableId+'-'+columns.indexOf(column));
        if(column.width!==undefined)Object.assign(td.style,{minWidth:'0',maxWidth:'none'});
        if(column.align)td.dataset.pgAlign=column.align;
        if(column.primary)td.dataset.pgPrimary='true';
        td.toggleAttribute('data-pg-wrap',column.wrap===true);
        if(column.muted)td.dataset.pgMuted='true';
        const value=column.render?column.render(row,{signal:rowController.signal}):row[column.key];
        if(isControlContent(value)&&!column.align)td.dataset.pgAlign='center';
        const span=document.createElement('span');
        span.className='pg-collection-view__cell-content';
        appendContent(span,value);
        if(!(value instanceof Node)&&value!=null)span.title=String(value);
        if(cellEditor && column.editable && !(value instanceof Node)) {
          td.dataset.pgAction='cell-edit';
          td.tabIndex=0;
          td.setAttribute('aria-label',column.label+': '+String(value??'')+'. Подвійний клік або F2 для редагування');
          const openCell=()=>{
            cancelPendingEdit();
            closeHeaders();
            const spec=column.editable;
            cellEditor.open({
              anchor:td,label:column.label,value:row[column.key],
              type:spec.type??'text',min:spec.min,max:spec.max,step:spec.step??1,
              onSave(next){
                const latest=dataset.find(item=>String(getRowId(item))===id);
                if(!latest)return false;
                const result=onEditCell({row:latest,column:column.key,value:next});
                if(result===false||typeof result==='string'||result?.then)return result;
                dataset=dataset.map(item=>String(getRowId(item))===id?{...item,[column.key]:next}:item);
                sortedCache=null;
              },
              onClosed:()=>{renderData();if(selectable&&selected.size)notifySelection();},
            });
          };
          td.addEventListener('dblclick',event=>{event.preventDefault();openCell();},{signal:rowController.signal});
          td.addEventListener('keydown',event=>{
            if(event.key==='F2'||event.key==='Enter'){event.preventDefault();openCell();}
          },{signal:rowController.signal});
        } else if(typeof onEditRow==='function'&&column.key===editColumnKey) {
          // No edit icon or overlay: the selectable text itself is the action.
          // Pointer dragging/double-click selects text; a single click edits.
          span.classList.add('pg-collection-view__editable-name');
          span.dataset.pgAction='row-edit';
          span.setAttribute('role','button');
          span.tabIndex=0;
          span.setAttribute('aria-label',rowActionLabel+': '+String(row.name??id));
          span.addEventListener('click',event=>editFromName(event,span,row),
            {signal:rowController.signal});
          span.addEventListener('dblclick',cancelPendingEdit,
            {signal:rowController.signal});
          span.addEventListener('keydown',event=>{
            if(event.key==='Enter'||event.key===' ') {
              event.preventDefault();
              cancelPendingEdit();
              onEditRow(row);
            }
          },{signal:rowController.signal});
        }
        td.append(span);
        tr.append(td);
      }
      if(primaryCell&&detailCells.length){
        const toggle=createIconButton({label:'Деталі: '+String(row[editColumnKey]??id),icon:'chevron-right',variant:'mini',action:'mobile-record-details'});
        toggle.dataset.pgDisclosure='true';
        toggle.setAttribute('aria-controls',detailCells.map(cell=>cell.id).join(' '));
        const sync=()=>{
          const expanded=expandedRows.has(id);
          tr.toggleAttribute('data-pg-mobile-expanded',expanded);
          toggle.setAttribute('aria-expanded',String(expanded));
        };
        toggle.addEventListener('click',()=>{
          if(expandedRows.has(id))expandedRows.delete(id);else expandedRows.add(id);
          sync();
        },{signal:rowController.signal});
        primaryCell.append(toggle);sync();
      }
      // Action menus are always the final column, after every data field.
      if(rowActions.length) {
        menu=createMenu({
          label:'Дії: '+String(row.name??id),align:'end',
          items:rowActions,
          onSelect:action=>onRowAction?.(action,row),
        });
        menu.trigger.replaceChildren(createIcon('ellipsis'));
        menu.trigger.classList.add('pg-mini-button');
        menu.trigger.setAttribute('aria-label','Дії: '+String(row.name??id));
        menu.element.classList.add('pg-collection-view__row-menu');
        const cell=document.createElement('td');
        cell.className='pg-collection-view__actions-cell';
        cell.append(menu.element);
        tr.append(cell);
      }
      tbody.append(tr);
      }
      if(currentMode==='tiles') {
        const tile=renderTile(row,{fallbackSrc:fallbackPlan.get(id)});
        if(!(tile instanceof HTMLElement))throw new TypeError('renderTile must return HTMLElement');
        const wrapper=document.createElement('div');
        wrapper.className='pg-collection-view__tile';
        wrapper.dataset.pgRowId=id;
        wrapper.dataset.pgSelected=String(selected.has(id));
        wrapper.setAttribute('role','listitem');
        // Keep the hover hit area stationary while its inner surface scales.
        const surface=document.createElement('div');
        surface.className='pg-collection-view__tile-surface';
        surface.append(tile);
        wrapper.append(surface);

        // The renderer can expose a smaller edit region without coupling UI to feature markup.
        if(typeof onEditRow==='function') {
          const open=document.createElement('button');
          open.type='button';
          open.className='pg-collection-view__tile-open';
          open.setAttribute('aria-label',rowActionLabel+': '+String(row.name??id));
          open.addEventListener('click',()=>onEditRow(row),{signal:rowController.signal});
          const openTarget=tile.querySelector('[data-pg-tile-open-target]')??surface;
          if(openTarget!==wrapper)openTarget.classList.add('pg-collection-view__tile-open-target');
          openTarget.append(open);
        }
        if(selectable||rowActions.length) {
          const actions=document.createElement('div');
          actions.className='pg-collection-view__tile-controls';
          if(selectable) {
            const checkHost=document.createElement('div');
            checkHost.className='pg-collection-view__tile-check';
            tileCheckbox=createCheckbox({
              label:'Вибрати: '+String(row.name??id),showLabel:false,
              checked:selected.has(id),
              onChange:checked=>setRowSelected(id,checked),
            });
            checkHost.append(tileCheckbox.element);
            actions.append(checkHost);
          }
          if(rowActions.length) {
            tileMenu=createMenu({
              label:'Дії: '+String(row.name??id),align:'end',
              items:rowActions,onSelect:action=>onRowAction?.(action,row),
            });
            tileMenu.trigger.replaceChildren(createIcon('ellipsis'));
            tileMenu.trigger.classList.add('pg-mini-button');
            tileMenu.trigger.setAttribute('aria-label','Дії: '+String(row.name??id));
            tileMenu.element.classList.add('pg-collection-view__tile-menu');
            actions.append(tileMenu.element);
          }
          surface.append(actions);
        }
        tiles.append(wrapper);
      }
      if(currentMode==='card'){
        const card=renderCard(row,{signal:rowController.signal});
        if(!(card instanceof HTMLElement))throw new TypeError('renderCard must return HTMLElement');
        card.classList.add('pg-collection-view__card');
        card.dataset.pgRowId=id;
        cardStage.append(card);
        if(renderCardAction){
          const action=renderCardAction(row,{signal:rowController.signal,card});
          if(!(action instanceof HTMLElement))throw new TypeError('renderCardAction must return HTMLElement');
          cardActionHost.append(action);
        }
      }
      rowControls.push({id,checkbox,menu,tileCheckbox,tileMenu,rowController});
    }
    // Only the active record is interactive; adjacent real records show the queue.
    // They share the renderer and are disposed with the active record.
    if(currentMode==='card'&&shown.length){
      for(const offset of [-1,1]){
        const row=all[start+offset];
        if(!row)continue;
        const rowController=new AbortController();
        const preview=renderCard(row,{signal:rowController.signal,preview:true});
        if(!(preview instanceof HTMLElement))throw new TypeError('renderCard must return HTMLElement');
        preview.classList.add('pg-collection-view__card');
        preview.dataset.pgCardOffset=String(offset);
        preview.dataset.pgCardPreviewId=String(getRowId(row));
        preview.inert=true;
        preview.setAttribute('aria-hidden','true');
        cardStage.append(preview);
        rowControls.push({rowController});
      }
    }
    // Data existence and filtered result count are distinct. All collections
    // share this presentation contract; neither state changes Shell geometry.
    const previousPresentation=presentation;
    presentation=nextPresentation;
    element.dataset.pgPresentation=presentation;
    const controlsVisible=hasCollectionControls();
    const showTable=controlsVisible&&currentMode==='table';
    tableScroller.hidden=!showTable;
    tableScroller.toggleAttribute('data-pg-no-results',showTable&&presentation==='no-results');
    tiles.hidden=presentation!=='ready'||currentMode!=='tiles';
    cardStage.hidden=presentation!=='ready'||currentMode!=='card';
    cardActionHost.hidden=cardStage.hidden||!cardActionHost.childElementCount;
    cardActionHost.toggleAttribute('data-pg-has-previous',currentMode==='card'&&start>0);
    syncCardCloud();
    empty.hidden=presentation==='ready';
    empty.toggleAttribute('data-pg-centered',!empty.hidden);
    if(presentation==='ready'){
      clearErrorCloud();clearLoader();empty.replaceChildren();
    }else if(presentation==='loading'){
      clearErrorCloud();
      const loadingLabel=dataMessage.trim()||'Завантаження записів';
      loader??=createMaterialLoader({label:loadingLabel});
      loader.element.firstElementChild.setAttribute('aria-label',loadingLabel);
      empty.replaceChildren(loader.element);
    }else{
      clearLoader();
      const options={
        message:presentation==='no-results'?(dataset.length?'За поточним запитом нічого не знайдено':'Немає записів'):dataMessage||'Джерело не підключено',
        description:presentation==='unavailable'?errorPresentation?.description:'',
        recovery:presentation==='unavailable'?errorPresentation?.recovery:null,
      };
      if(!errorCloud)errorCloud=createEmptyState({tone:errorPresentation?.tone??'tertiary',...options});
      else errorCloud.setContent(options);
      errorCloud.element.removeAttribute('role'); // outer collection status announces the content
      empty.replaceChildren(errorCloud.element);errorCloud.mount();
    }
    if(showTable&&presentation==='no-results')tableScroller.append(empty);
    else element.append(empty);
    pageControl.element.inert=!controlsVisible;
    if(previousPresentation!==undefined&&previousPresentation!==presentation)
      onPresentationChange?.(presentation, previousPresentation,
        controlsVisible!==(previousPresentation==='ready'||previousPresentation==='no-results'));
    for(const [key,{control}] of headers)control.sync(sort,filters.has(key));
    syncSelection();
    restoreRowFocus(previousFocus);
    bodyMotion.play(exit,exit?.removedCard?null:presentation==='no-results'?empty:viewBody());
    if(currentMode==='card'&&!cardStage.hidden&&oldActive!==cardStage.firstElementChild?.dataset.pgRowId){
      bodyMotion.reposition([...cardStage.children].map(card=>({element:card,from:previousCards.get(card.dataset.pgRowId??card.dataset.pgCardPreviewId)})).filter(item=>item.from));
    }
  }
  function setRows(next) {
    if(!Array.isArray(next))throw new TypeError('Rows must be array');
    const ids=next.map(row=>String(getRowId(row)));
    if(ids.some(id=>!id||id==='undefined')||new Set(ids).size!==ids.length)
      throw new TypeError('Rows need unique stable ids');
    closeHeaders();
    dataset=[...next];
    sortedCache=null;
    dataState='ready';dataMessage='';
    element.dataset.pgDataState=dataState;
    element.setAttribute('aria-busy','false');
    pageControl.element.inert=false;
    const available=new Set(ids);
    const previousSelectionSize=selected.size;
    for(const id of selected)if(!available.has(id))selected.delete(id);
    for(const id of expandedRows)if(!available.has(id))expandedRows.delete(id);
    renderData();
    // Selected IDs can stay the same while their search/result scope changes.
    if(selected.size||previousSelectionSize)notifySelection();
  }
  function setColumnVisible(key,visible) {
    const index=columns.findIndex(column=>column.key===key&&column.optional);
    if(index<0)throw new RangeError('Expected optional column');
    if(Boolean(visible)===!hiddenColumns.has(key))return;
    closeHeaders();
    const {th}=headers.get(key);
    if(visible){
      hiddenColumns.delete(key);
      const next=columns.slice(index+1).find(column=>!hiddenColumns.has(column.key));
      heading.insertBefore(th,next?headers.get(next.key).th:heading.querySelector('.pg-collection-view__actions-cell'));
    }else{
      hiddenColumns.add(key);
      th.remove();
      if(sort?.key===key)sort=null;
      if(filters.delete(key))onFiltersChange?.(getFilters());
    }
    sortedCache=null;
    renderData();
  }
  function setQuery(next) {
    closeHeaders();
    query=String(next??'');
    sortedCache=null;
    const onFirstPage=pageControl.getState().page===1;
    // setPage() already invokes renderData() when the page actually changes.
    pageControl.setPage(1);
    if(onFirstPage)renderData();
    if(selectable&&selected.size)notifySelection();
  }
  function setSort(key,direction='asc') {
    if(!columns.some(col=>col.key===key&&col.sortable!==false)||
      !['asc','desc'].includes(direction))throw new RangeError('Invalid collection sort');
    closeHeaders();
    sort={key,direction};
    sortedCache=null;
    const onFirstPage=pageControl.getState().page===1;
    pageControl.setPage(1);
    if(onFirstPage)renderData();
    onSortChange?.({...sort});
  }
  function setMode(next) {
    if(!modes.includes(next))throw new RangeError('Unsupported view mode');
    closeHeaders();
    const changed=currentMode!==next;
    const before=pageControl.getState(),wasCard=currentMode==='card';
    currentMode=next;
    switcher?.setValue(next);
    element.dataset.pgView=next;
    columnsButton.hidden=next!=='table';
    if(changed){
      modePreference?.setValue(next);
      setColumnsOpen(false);
      if(wasCard||next==='card'){
        changingMode=true;
        try{
          if(!wasCard)listPageSize=before.pageSize;
          const size=next==='card'?1:listPageSize;
          pageControl.setPageSize(size);
          pageControl.setPage(size?Math.floor(before.start/size)+1:1);
        }finally{changingMode=false;}
      }
      renderData();
      onModeChange?.(next);
    }
  }
  function setDensity(next) {
    if(!DENSITIES.has(next))throw new RangeError('Unsupported collection density');
    if(next===currentDensity)return false;
    cellEditor?.close({immediate:true,restore:false});
    currentDensity=next;
    // CSS-only: no row render, no new data state, no focus or scroll reset.
    element.dataset.pgDensity=next;
    onDensityChange?.(next);
    return true;
  }
  function setDataState(next,message='') {
    if(!['ready','loading','error'].includes(next))
      throw new RangeError('Invalid collection data state');
    closeHeaders();
    dataState=next;
    dataMessage=String(message??'');
    element.dataset.pgDataState=next;
    element.setAttribute('aria-busy',String(next==='loading'));
    pageControl.element.inert=next!=='ready';
    renderData();
  }
  if(rows===null)setDataState('loading');else setRows(rows);
  setMode(currentMode);
  return Object.freeze({
    element,headerActions,footerContent:pageControl.element,
    getMode:()=>currentMode,setMode,
    getDensity:()=>currentDensity,setDensity,
    getRows:()=>[...sortedRows()],getVisibleRows,getSort:()=>sort?{...sort}:null,
    getFilters,setFilter,clearFilters,
    setColumnVisible,setSort,getQuery:()=>query,setQuery,getSelectedIds,getSelectionSummary,
    getDataState:()=>dataState,getPresentation,hasCollectionControls,setDataState,clearSelection() {
      if(!selected.size)return;selected.clear();syncSelection();notifySelection();
    },
    getPagination:pageControl.getState,setPage:pageControl.setPage,
    setPageSize(next){
      if(currentMode==='card')return;
      if(!DEFAULT_PAGE_SIZES.includes(next))throw new RangeError('Unsupported collection page size');
      listPageSize=next;pageControl.setPageSize(next);
    },setRows,
    destroy(){
      for(const {control} of headers.values())control.destroy();
      cellEditor?.destroy();controller.abort();cleanupRows();allCheckbox?.destroy();
      tileFade.destroy();tableFade.destroy();bodyMotion.destroy();clearCardCloud();clearErrorCloud();clearLoader();pageControl.destroy();switcher?.destroy();headerActions.remove();element.remove();
    },
  });
}
