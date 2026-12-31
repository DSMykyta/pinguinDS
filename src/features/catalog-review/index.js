/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — CATALOG REVIEW
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Тимчасова двомовна черга аудиту каталогу.
 * ║ ЗАЛЕЖНОСТІ: Shared Tabs, CollectionView, Checkbox, Badge, Link, Pagination, Clipboard.
 * ║ ПУБЛІЧНИЙ API: mount(host, context).
 * ║ ПРИНЦИП: Відмітка виконання належить лише цій черзі; тексти є окремими редакторськими пакетами.
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import catalog from './catalog.json';
import reviews from './reviews.json';
import { TABS } from './manifest.js';
import { createTabs } from '../../ui/tabs/tabs.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { loadStoredValue, saveStoredValue } from '../../core/preferences.js';
import { createSwitch } from '../../ui/switch/switch.js';
import { createDisclosure } from '../../ui/disclosure/disclosure.js';
import { createCheckbox } from '../../ui/checkbox/checkbox.js';
import { createBadge, createBadgeSummary } from '../../ui/badge/badge.js';
import { canOpenSource } from '../../core/access-policy.js';
import { createLink, createLinkGroup } from '../../ui/link/link.js';
import { createPaginationFabContext } from '../../ui/pagination/pagination.js';
import { createIconButton, setButtonColor, withButtonLoading } from '../../ui/button/button.js';
import { createButtonGroup, configureButtonGroup } from '../../ui/button-group/button-group.js';
import { createIcon } from '../../ui/icon/icon.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { copyText } from '../../core/clipboard.js';
import { showToast } from '../../ui/toast/toast.js';

import './catalog-review.css';

const COMPLETION_URL = '/api/catalog-review-completion';
const CONFIRMED = Object.freeze({
  '188': { ID: '147', extID: '188' },
  '17335': { ID: '19795', extID: '17335' },
  '17336': { ID: '19794', extID: '17336' },
  '14375': { ID: '19902', extID: null },
});
function etalonUrl(kind, ids) {
  return 'https://etalon.sport-atlet.ua/p/run/h=table&a%5Bname%5D=article&a%5Bfilter%5D%5B' +
    kind + '%5D=' + encodeURIComponent('IN|' + ids.join(',')) +
    '&a%5Bfilter%5D%5Bcategory%5D=78&a%5Baction%5D=view&a%5Bconfig%5D=article-item';
}
function getLink(row, kind) {
  const ids = row.ids.map(id => CONFIRMED[id] ? CONFIRMED[id][kind] : id).filter(Boolean);
  return ids.length ? { href: etalonUrl(kind, ids), confirmed: row.ids.every(id => Object.hasOwn(CONFIRMED, id)) } : null;
}

export function mount(host, { localNavigation, registerLocalTabs, setAsideContext, setSearchContext, setFooterContent, setPageFabContext, setHeaderActions, access }) {
  const events = new AbortController();
  const view = host.ownerDocument.defaultView;
  const fixture = typeof __PG_UI_TEST__ !== 'undefined' && __PG_UI_TEST__;
  let ordered = fixture ? [...catalog] : [];
  let complete = new Set(fixture ? Object.keys(reviews).filter(id => reviews[id].completed === true) : []);
  let loading = true, saving = false, refreshing = false, revision = 0, writable = fixture&&!access?.readOnly, loadError = '', hasSnapshot = false, lastRefresh = 0;
  const headerActions=document.createElement('div');
  configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const refreshButton=createIconButton({label:'Оновити з Google Sheets',icon:'refresh',action:'refresh-catalog-review',variant:'mini',tooltip:true,onClick:()=>{
    if(saving||refreshing)return;
    void withButtonLoading(refreshButton,async()=>{
      if(await refreshCompletion(true)&&!events.signal.aborted)showToast('Дані оновлено.',{type:'success'});
    });
  }});
  function syncRefreshButton(){refreshButton.disabled=saving||refreshing;}
  // Ephemeral per-record workflow, separate from the persisted audit flag.
  const progress=new Map(),progressEvents=new EventTarget();
  function markProgress(id,key){
    if(events.signal.aborted||complete.has(id)||access?.readOnly)return;
    const done=progress.get(id)??new Set();
    done.add(key);progress.set(id,done);
    progressEvents.dispatchEvent(new Event('change'));
  }
  const allActionsDone=id=>['opened','ua','ru'].every(key=>progress.get(id)?.has(key));
  async function requestCompletion(body, id, original=false, cursor=null) {
    const request = body ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    const query=id!==undefined?'?id='+encodeURIComponent(id)+(original?'&original=1':''):
      body||fixture?'':'?paged=1'+(cursor?'&cursor='+encodeURIComponent(cursor):'');
    const response = await fetch(COMPLETION_URL + query, { ...request, cache: 'no-store', signal: events.signal });
    if (!response.ok) { const error=await response.json().catch(()=>null); throw Object.assign(new Error(error?.error||'Не вдалося підключитися до таблиці.'),{status:response.status}); }
    return response.json();
  }
  async function refreshCompletion(manual=false) {
    if (saving || refreshing || events.signal.aborted) return false;
    refreshing = true;lastRefresh=Date.now();syncRefreshButton();
    const started = revision;
    try {
      const data = await requestCompletion();
      while(data.next){
        const page=await requestCompletion(null,undefined,false,data.next);
        data.rows.push(...page.rows);
        data.next=page.next;
      }
      if (!Array.isArray(data.completed) || !data.completed.every(id => typeof id === 'string')) throw new Error('Invalid completion snapshot');
      if (started !== revision || events.signal.aborted) return false;
      if (!fixture && (!Array.isArray(data.rows) || !data.rows.every(row=>Array.isArray(row.ids)&&row.ids.length===1&&typeof row.ids[0]==='string'&&typeof row.ready==='boolean'))) throw new Error('Invalid sheet snapshot');
      const recovered=Boolean(loadError);
      let snapshotChanged=false;
      if (!fixture) {
        const nextWritable=!access?.readOnly&&data.writable===true;
        const priority={critical:3,high:2,medium:1};
        const nextRows=[...data.rows].sort((a,b)=>Number(b.ready)-Number(a.ready)||Number(b.available)-Number(a.available)||(priority[b.level]??0)-(priority[a.level]??0));
        snapshotChanged=writable!==nextWritable||JSON.stringify(ordered)!==JSON.stringify(nextRows);
        writable=nextWritable;ordered=nextRows;
      }
      loadError='';hasSnapshot=true;
      const latest = new Set(data.completed);
      const changed = latest.size !== complete.size || [...latest].some(id => !complete.has(id));
      complete = latest;
      if ((changed || snapshotChanged || recovered) && !loading) paint();
      return true;
    } catch(error) {
      if (!events.signal.aborted && started===revision) {
        loadError=error.message||'Не вдалося прочитати таблицю «Перевірка текстів».';
        if(manual||hasSnapshot)showToast(loadError,{type:'warning'});
        if(!loading&&!hasSnapshot)paint();
      }
      return false;
    } finally {
      refreshing = false;syncRefreshButton();
      if (loading && !events.signal.aborted) { loading = false; paint(); }
    }
  }
  async function saveCompletion(id, completed) {
    if (saving) return;
    if(completed){const issue=ordered.find(row=>row.ids[0]===id)?.safetyReason;if(issue){showToast(issue,{type:'error'});paint();return;}}
    if(!writable){showToast('Запис audit недоступний для поточного підключення або ролі.',{type:'warning'});paint();return;}
    saving = true;syncRefreshButton();
    revision++;
    const disabled = host.querySelectorAll('input[type="checkbox"]:not(:disabled)');
    for (const input of disabled) input.disabled = true;
    progressEvents.dispatchEvent(new Event('change'));
    try {
      const data = await requestCompletion({ id, completed });
      if (data.id !== id || data.completed !== completed) throw new Error('Unconfirmed completion');
      if (completed) {complete.add(id);progress.delete(id);} else complete.delete(id);
    } catch(error) {
      if (!events.signal.aborted) showToast(error.message||'Не вдалося зберегти галочку.', { type: 'warning' });
    } finally {
      saving = false;syncRefreshButton();
      if (!events.signal.aborted) { paint(); if(!fixture)void refreshCompletion(); }
    }
  }
  if (fixture) ordered.sort((a,b) => Number(Boolean(reviews[b.ids[0]])) - Number(Boolean(reviews[a.ids[0]])));
  let active = 'pending';
  let pageSize = 10;
  const reviewOf = row => fixture ? reviews[row.ids[0]] : undefined;
  function matching() {
    return ordered.filter(row => complete.has(row.ids[0]) === (active === 'done'));
  }
  async function copyValue(value) {
    try { await copyText(value); showToast('Скопійовано.', { type: 'success' }); return true; }
    catch { showToast('Не вдалося скопіювати.', { type: 'error' }); return false; }
  }
  function completionCell(row, {signal}={}) {
    const id = row.ids[0], review = reviewOf(row);
    const checkbox=createCheckbox({
      label: row.name, showLabel: false, checked: complete.has(id),
      disabled: loading || saving || !writable || (Boolean(row.safetyReason)&&!complete.has(id)) || (fixture ? !review?.ua || !review?.ru : !row.ready && !complete.has(id)),
      onChange(checked) { void saveCompletion(id, checked); },
    });
    signal?.addEventListener('abort',()=>checkbox.destroy(),{once:true});
    return checkbox.element;
  }
  function xmlCell(row) {
    const group = document.createElement('span');
    group.className = 'pg-catalog-review__links';
    group.append(...createBadgeSummary({ values: row.ids, label: 'XML' }));
    return group;
  }
  function nameCell(row) {
    const name = document.createElement('span');
    name.textContent = row.name;
    const review = reviewOf(row);
    const status = !fixture ? (row.ready?'Опис підготовлено.':'Опис не створено.') : !review ? 'Ще не перевірено. Опис не створено.' :
      review.blocked ? 'Потрібна додаткова звірка.' : 'Опис підготовлено.';
    name.title = [row.name, row.safetyReason, status, row.level, review?.reason].filter(Boolean).join('\n');
    return name;
  }
  function linkCell(row, kind, { signal } = {}) {
    if (!fixture) {
      if (!row.productUrl||!canOpenSource(row.productUrl,access)) return '—';
      const button = createIconButton({
        label:'Відкрити товар в Еталоні (нова вкладка)',icon:'link',variant:'mini',
        tone:'secondary',appearance:'soft',tooltip:true,
        onClick:()=>view.open(row.productUrl,'_blank','noopener,noreferrer'),
      });
      button.dataset.pgTooltip=row.productUrl;
      return button;
    }
    const link = getLink(row, kind);
    if (!link||!canOpenSource(link.href,access)) return '—';
    const element = createLink({ label: kind + (link.confirmed ? '' : ' ?'), href: link.href, newTab: true });
    if (!link.confirmed) {
      element.setAttribute('aria-label', kind + ' (звірити назву перед зміною; відкриється у новій вкладці)');
      element.title = 'Звірити назву перед зміною';
    }
    return element;
  }
  function copyAction(row,key) {
    const original=key==='originalUa'||key==='originalRu';
    const live=!fixture&&(original||key==='ua'||key==='ru');
    const value=reviewOf(row)?.[key];
    const enabled=live?original||(!row.safetyReason&&(key==='ua'?row.hasUa:row.hasRu)===true):typeof value==='string'&&Boolean(value.trim());
    return {enabled,async run(){
      if(!enabled)return false;
      if(!live)return copyValue(value);
      try {
        const data=await requestCompletion(null,row.ids[0],original);
        if(data.id!==row.ids[0])throw new Error('Сервер повернув інший запис. Оновіть дані.');
        if(!original&&data.safetyReason){showToast(data.safetyReason,{type:'error'});return false;}
        if(typeof data[key]!=='string'||!data[key].trim()){showToast('Опис недоступний у таблиці.',{type:'warning'});return false;}
        return await copyValue(data[key]);
      }catch(error){if(!events.signal.aborted)showToast(error.status===404?'Запис відсутній у таблиці. Оновіть дані.':error.status===503?'Не вдалося отримати опис: '+error.message:error.status===403?'Доступ до опису заборонено.':error.status===401?'Сесія завершилася. Увійдіть знову.':error.status?error.message:'Не вдалося отримати опис. Перевірте підключення та повторіть дію.',{type:'warning'});return false;}
    }};
  }
  function copyColumn(key, label, actionLabel) {
    return {
      key,label,width:92,align:'center',sortable:false,filterable:false,
      render(row){
        const action=copyAction(row,key);
        if(!fixture&&!action.enabled)return '—';
        const button=createIconButton({label:actionLabel,icon:'copy',variant:'mini',tooltip:true,onClick:()=>withButtonLoading(button,action.run)});
        button.disabled=!action.enabled;
        return button;
      },
    };
  }
  function sourceCell(row, { signal }) {
    const urls = (reviewOf(row)?.sources ?? []).filter(url=>canOpenSource(url,access));
    return urls.length ? createLinkGroup({ links: urls.map(href => ({
      href, label: new URL(href).hostname,
    })), label: 'Джерела', signal }) : '—';
  }
  const availabilityLabel = row => row.available ? 'Є' : 'Немає';
  const violationLabel = row => row.safetyReason?(row.safetyReason.includes('BLOCK')?'P0 BLOCK':'P0 REVIEW'):({critical:'Критичне',high:'Високе',conditional:'Умовне',no_signals:'Без ознак'}[row.level]??row.level);
  const availabilityBadge = row => {
    const label=availabilityLabel(row);
    const {element,badge}=createBadge({variant:'text',value:label,label,tone:row.available?'success':'neutral',appearance:'soft'});
    badge.setAttribute('role','img');
    badge.replaceChildren(createIcon(row.available?'check':'x'));
    return element;
  };
  const violationBadge = row => createBadge({variant:'text',value:violationLabel(row),tone:row.safetyReason?(row.safetyReason.includes('BLOCK')?'danger':'warning'):({critical:'danger',high:'warning',conditional:'info',no_signals:'neutral'}[row.level]??'neutral'),appearance:'soft'}).element;
  function productCount(row){
    const ids=fixture?row.ids.map(id=>CONFIRMED[id]?CONFIRMED[id].ID:id):String(row.etalonId??'').split(',');
    return new Set(ids.map(id=>String(id??'').trim()).filter(Boolean)).size;
  }
  function productCountBadge(row){
    const count=productCount(row);
    return createBadge({variant:'text',value:String(count),label:'Кількість карток товарів: '+count,tone:'secondary',appearance:'soft'}).element;
  }
  function renderCard(row,{signal,preview=false}={}){
    const card=document.createElement('article');
    const content=document.createElement('div');
    content.className='pg-collection-view__record-content';
    const header=document.createElement('div');
    header.className='pg-collection-view__record-header';
    const status=document.createElement('div');
    status.className='pg-catalog-review__links';
    if(!fixture)status.append(violationBadge(row),availabilityBadge(row));
    status.append(productCountBadge(row));
    header.append(status,completionCell(row,{signal}));
    const name=document.createElement('h2');
    name.className='pg-collection-view__record-title';
    const id=row.ids[0],url=fixture?getLink(row,'ID')?.href:row.productUrl;
    if(url&&canOpenSource(url,access)){
      const link=createLink({label:row.name,href:url,newTab:true});
      if(!preview){
        const opened=event=>{if(!event.defaultPrevented)markProgress(id,'opened');};
        link.addEventListener('click',opened,{signal});
        link.addEventListener('auxclick',event=>{if(event.button===1)opened(event);},{signal});
      }
      name.append(link);
    }else name.append(nameCell(row));
    const actions=['ua','ru'].map(key=>({key,action:copyAction(row,key)}));
    const items=actions.every(({action})=>!action.enabled)
      ? [{id:'missing',label:'Опис UA та RU',disabled:true,disabledLabel:'Тексту поки нема'}]
      : actions.map(({key,action})=>({
        id:key,label:'Скопіювати '+key.toUpperCase(),disabled:!action.enabled,disabledLabel:'Тексту поки нема',onClick:async()=>{
          const button=copy.element.querySelector('[data-pg-group-item="'+key+'"]');
          if(await withButtonLoading(button,action.run)&&!preview)markProgress(id,key);
        }
      }));
    const copy=createButtonGroup({label:'Копіювання описів',selection:'none',fill:true,size:'m',items});
    for(const button of copy.element.querySelectorAll('button'))setButtonColor(button,{tone:'tertiary',appearance:'solid',foreground:'white'});
    signal?.addEventListener('abort',()=>copy.destroy(),{once:true});
    content.append(header,name,copy.element);card.append(content);
    return card;
  }
  function renderCardAction(row,{signal,card}){
    const id=row.ids[0],checkbox=card.querySelector('input[type="checkbox"]');
    const group=document.createElement('div');
    group.setAttribute('role','group');
    group.setAttribute('aria-label','Завершення картки');
    const button=document.createElement('button');
    button.type='button';button.className='pg-button pg-button--group';
    group.append(button);
    function sync(){
      const ready=allActionsDone(id);
      const blocked=ready&&!writable;
      configureButtonGroup(group,{variant:'standard',appearance:'ghost',shape:'round',size:ready?'l':'xs'});
      button.textContent=ready?'Готово':'Ще не все';
      button.disabled=!ready||!checkbox||checkbox.disabled||saving||complete.has(id);
      setButtonColor(button,{tone:ready?'success':'secondary',appearance:ready?'soft':'ghost'});
      const reason=blocked?'Запис audit недоступний: підключення дозволяє лише читання.':
        ready&&checkbox?.disabled&&!saving?'Завершення недоступне: перевірте готовність описів.':'';
      if(reason){
        group.dataset.pgTooltip=reason;
        group.title=reason;
        button.setAttribute('aria-description',reason);
      }else{
        delete group.dataset.pgTooltip;
        group.removeAttribute('title');
        button.removeAttribute('aria-description');
      }
    }
    progressEvents.addEventListener('change',sync,{signal});
    button.addEventListener('click',()=>{
      if(!button.disabled&&checkbox&&!checkbox.disabled)checkbox.click();
    },{signal});
    sync();return group;
  }
  const columns = [
    { key: 'completed', label: 'Виконано', width: 84, align: 'center', sortable: false, filterable: false, mobileSummary: true, render: completionCell },
    { key: 'ids', label: fixture?'XML':'Local ID', width: 132, sortable: false, filterValue: row => row.ids, render: xmlCell },
    { key: 'name', label: 'Назва', primary: true, wrap: true, render: nameCell },
    { key: 'ID', searchValue:row=>fixture?row.ids.map(id=>CONFIRMED[id]?.ID??id):row.etalonId, label: fixture?'ID':'ID Еталону', width: fixture?65:110, align: fixture?'start':'center', sortable: false, filterable: false, render: (row,context) => linkCell(row, 'ID',context) },
    ...(fixture ? [{ key: 'extID', label: 'extID', width: 72, sortable: false, filterable: false, render: row => linkCell(row, 'extID') }] : []),
    ...(fixture ? [copyColumn('beforeUa', 'Назва UA', 'Копіювати назву UA'),
      copyColumn('beforeRu', 'Назва RU', 'Копіювати назву RU')] : [
      { key:'available',label:'Наявність',width:124,filterable:true,filterValue:availabilityLabel,render:availabilityBadge },
      { key:'level',label:'Порушення',width:156,filterable:true,filterValue:violationLabel,render:violationBadge },
    ]),
    copyColumn('ua', 'Опис UA', 'Копіювати опис UA'),
    copyColumn('ru', 'Опис RU', 'Копіювати опис RU'),
    ...(fixture ? [{ key: 'sources', label: 'Джерела', width: 110, align: 'center', sortable: false, filterable: false, render: sourceCell }] : []),
  ];
  const groups = [
    ['Товар', ['nameRu','vendor_code','barcode','stock_quantity','category_id']],
    ['Ідентифікатори та посилання', ['offer_ids','identifiers','productUrl','productCount']],
    ['Вихідні описи', ['originalUa','originalRu']],
    ['Перевірка', ['violation','author','audit_by']],
  ];
  function field(key,label,width,options={}){
    return {key,label,width,optional:true,sortable:false,filterable:false,
      render:row=>String(row[key]??'').trim()||'—',...options};
  }
  function idList(key,label){
    return field(key,label,146,{render(row){
      const values=String(row[key]??'').split(',').map(value=>value.trim()).filter(Boolean);
      if(!values.length)return '—';
      const group=document.createElement('span');
      group.className='pg-catalog-review__links';
      group.append(...createBadgeSummary({values,label}));
      return group;
    }});
  }
  const extras = [
    field('nameRu','Назва RU',260,{wrap:true,sortable:true}),
    field('vendor_code','Артикул',144),
    idList('barcode','Штрихкод'),
    field('stock_quantity','Залишок',112,{align:'end',sortable:true,sortValue:row=>Number(row.stock_quantity)}),
    idList('category_id','ID категорії'),
    idList('offer_ids','ID пропозицій'),
    field('identifiers','Ідентифікатори',190,{render(row){
      const raw=String(row.identifiers??'').trim();
      if(!raw)return '—';
      let variants;
      try{variants=JSON.parse(raw);}catch{return raw;}
      if(!Array.isArray(variants))return raw;
      const values=variants.map(item=>item&&typeof item==='object'
        ?Object.entries(item).filter(([,v])=>v!=null&&v!=='').map(([k,v])=>(k==='local_id'?'Offer ID':k)+': '+v).join(' · ')
        :String(item??'')).filter(Boolean);
      if(!values.length)return '—';
      const badge=createBadge({variant:'text',value:String(values.length),label:'Варіанти товару: '+values.length,tone:'secondary',appearance:'soft'}).element;
      badge.tabIndex=0;
      badge.dataset.pgTooltip=values.join('\n');
      badge.dataset.pgTooltipAlways='';
      return badge;
    }}),
    field('productUrl','Посилання',134,{render:row=>row.productUrl&&canOpenSource(row.productUrl,access)
      ?createLink({label:'Еталон',href:row.productUrl,newTab:true}):'—'}),
    field('productCount','К-сть карток',128,{align:'center',render:productCountBadge}),
    {...copyColumn('originalUa','Вихідний UA','Копіювати вихідний опис UA'),optional:true,width:128},
    {...copyColumn('originalRu','Вихідний RU','Копіювати вихідний опис RU'),optional:true,width:128},
    field('violation','Деталі порушення',240),
    field('author','Автор',156),
    field('audit_by','Хто перевірив',164),
  ];
  if(!fixture){
    // Reserve space for the primary name when fixed-width columns scroll.
    columns.find(column=>column.key==='name').width=280;
    for(const [after,keys] of [
      ['ids',['offer_ids','category_id']],
      ['name',['nameRu','vendor_code','barcode','identifiers']],
      ['ID',['productUrl','productCount']],
      ['available',['stock_quantity']],
      ['level',['violation','originalUa','originalRu']],
      ['ru',['author','audit_by']],
    ]){
      columns.splice(columns.findIndex(column=>column.key===after)+1,0,...keys.map(key=>extras.find(field=>field.key===key)));
    }
  }
  const collections = Object.fromEntries(TABS.map(tab => [tab.id, createCollectionView({
    label: tab.label, columns, getRowId: row => row.ids[0],
    rows: null, pageSize, getRowWeight:productCount, modes: tab.id==='pending'?['table','card']:['table'],
    modeStorageKey:'pg:v1:catalog-review:'+tab.id+':view',
    renderCard,renderCardAction:tab.id==='pending'&&!access?.readOnly?renderCardAction:null,onModeChange:()=>syncContext(),
  })]));
  const controls=document.createElement('div');
  controls.className='pg-collection-view__aside-controls';
  const widgets=[];
  const preference='pg:v1:catalog-review:columns';
  const enabled=new Set();
  if(!fixture){
    let storage;
    try{storage=view.localStorage;}catch{}
    const saved=loadStoredValue(storage,preference);
    if(Array.isArray(saved))for(const field of extras)if(saved.includes(field.key))enabled.add(field.key);
    for(const [label,keys] of groups){
      const content=document.createElement('div');
      content.className='pg-collection-view__aside-controls';
      const disclosure=createDisclosure({label,content,expanded:label==='Товар'});
      const syncCount=()=>disclosure.setCount(keys.filter(key=>enabled.has(key)).length);
      for(const key of keys){
        const column=extras.find(item=>item.key===key);
        const apply=visible=>{
          for(const collection of Object.values(collections))collection.setColumnVisible(key,visible);
        };
        if(enabled.has(key))apply(true);
        const toggle=createSwitch({label:column.label,checked:enabled.has(key),onChange(visible){
          apply(visible);
          if(visible)enabled.add(key);else enabled.delete(key);
          syncCount();
          saveStoredValue(storage,preference,[...enabled]);
        }});
        widgets.push(toggle);
        content.append(toggle.element);
      }
      syncCount();
      widgets.push(disclosure);
      controls.append(disclosure.element);
    }
  }
  function paint() {
    if (!loading) {
      if(loadError&&!hasSnapshot)collections[active].setDataState('error',loadError);
      else collections[active].setRows(matching());
    }
  }
  function syncContext() {
    const collection = collections[active];
    headerActions.replaceChildren(collection.headerActions,refreshButton);
    setHeaderActions?.(headerActions,'after-search');
    setFooterContent(collection.footerContent);
    setPageFabContext?.(collection.getMode()==='card'?null:createPaginationFabContext({
      getState: collection.getPagination, setPageSize: value => {
        pageSize = value;
        collection.setPageSize(value);
      },
      unit: 'груп', allLabel: 'Усі групи',
    }));
  }
  const tabs = createTabs({
    idPrefix: 'pg-catalog-review', label: 'Перевірка описів', navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: collections[tab.id].element, scroll: 'contained' })),
    onChange(id) {
      const query=collections[active].getQuery();
      active = id;
      if(collections[id].getQuery()!==query)collections[id].setQuery(query);
      const collection = collections[id];
      if(collection.getMode()!=='card')collection.setPageSize(pageSize);
      collection.setPage(1);
      paint();
      syncContext();
      if(!fixture&&Date.now()-lastRefresh>=60000)void refreshCompletion();
    },
  });
  host.replaceChildren(tabs.element);
  registerLocalTabs(tabs);
  if(!fixture)setAsideContext?.({title:'Стовпці таблиці',controls});
  setSearchContext({
    label:'Пошук товарів',placeholder:'Назва, ID, артикул або штрихкод',
    onQuery:value=>collections[active].setQuery(value),
  });
  view?.addEventListener('focus', () => {if(Date.now()-lastRefresh>=60000)void refreshCompletion();}, { signal: events.signal });
  void refreshCompletion();
  return () => {
    events.abort();headerActions.remove();
    setSearchContext(null);
    if(!fixture)setAsideContext?.(null);
    widgets.forEach(widget=>widget.destroy());
    Object.values(collections).forEach(collection => collection.destroy());
    tabs.destroy();
  };
}
