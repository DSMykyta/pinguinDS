/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BRANDS VIEW
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перегляд реєстру торгових марок.
 * ║ ЗАЛЕЖНОСТІ: Brands, CollectionView, CollectionPageControls, Button, Toolbar, Toast.
 * ║ ПУБЛІЧНИЙ API: mount(host, context), createBrandsView().
 * ║ ПРИНЦИП: Спільні UI та транспорт, без нового skin.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { loadBrands, splitBrands } from '../../core/brands.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createCollectionPageControls } from '../../ui/collection-view/collection-page-controls.js';
import { createIconButton, setButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { createDisplayImage,createDisplayPhoto } from '../../ui/image-fallback/image-fallback.js';
import { createTabs } from '../../ui/tabs/tabs.js';
import { createBadge } from '../../ui/badge/badge.js';
import { canOpenSource } from '../../core/access-policy.js';
import { createLinkGroup } from '../../ui/link/link.js';
import { showDialog } from '../../ui/dialog/dialog.js';
import { createInput } from '../../ui/input/input.js';
import { createTextarea } from '../../ui/textarea/textarea.js';
import { createPhotoGallery } from '../../ui/photo-gallery/photo-gallery.js';
import { createFieldStack } from '../../ui/compound-field/compound-field.js';
import { TABS } from './manifest.js';
import { showToast } from '../../ui/toast/toast.js';

function renderLogo(row){
  if(!row.photoUrl)return document.createDocumentFragment();
  const image=createDisplayImage({src:row.photoUrl,alt:row.name,key:'brands:'+row.id,allowFallback:false,size:'thumbnail'});
  image.width=56;image.height=42;
  return image;
}
function renderTile(row,{fallbackSrc}={}){
  const card=document.createElement('article');card.className='pg-collection-view__card';
  const photo=document.createElement('div');photo.className='pg-collection-view__card-photo';
  photo.dataset.pgTileOpenTarget='';
  photo.append(createDisplayPhoto({src:row.photoUrl,alt:row.name,key:'brands:'+row.id,fallbackSrc,fit:'contain'}).element);
  const badge=value=>createBadge({variant:'text',tone:'neutral',appearance:'soft',value}).element;
  if(row.parentName||row.countryUk){
    const overlay=document.createElement('div');overlay.className='pg-collection-view__tile-controls';
    const type=badge(row.parentName||row.countryUk);type.classList.add('pg-collection-view__tile-menu');
    overlay.append(type);photo.append(overlay);
  }
  const idOverlay=document.createElement('div');idOverlay.className='pg-collection-view__tile-controls pg-collection-view__card-id';
  idOverlay.append(badge(row.id));photo.append(idOverlay);
  const content=document.createElement('div');content.className='pg-collection-view__card-content';
  const name=document.createElement('h3');name.textContent=row.name;
  const description=document.createElement('p');description.lang='uk';description.textContent=row.descriptionShortUk;
  content.append(name,description);
  card.append(photo,content);return card;
}

export function createBrandsView({kind='brands',read=async()=>splitBrands(await loadBrands()),onAvailabilityChange,access}={}){
  const lines=kind==='lines',label=lines?'Лінійки':'Бренди',unit=lines?'лінійок':'брендів';
  const controller=new AbortController(),{signal}=controller;
  const status=document.createElement('p');status.setAttribute('role','status');
  const columns=[
    {key:'id',label:'ID',width:104,render:row=>createBadge({variant:'text',tone:'secondary',appearance:'soft',value:row.id}).element},
    ...(lines?[{key:'parentName',label:'Бренд',filterable:true,mobileSummary:true,width:184}]:[]),
    {key:'photoUrl',label:'Фото',width:88,sortable:false,render:renderLogo},
    {key:'name',label:lines?'Лінійка':'Назва',primary:true,searchValue:row=>[row.name,row.aliases].join(' ')},
    {key:'countryUk',label:'Країна виробника',filterable:true,mobileSummary:true,width:184},
    {key:'sourceUrl',label:'Офіційний сайт',width:128,sortable:false,filterable:false,render:(row,{signal})=>row.sourceUrl&&canOpenSource(row.sourceUrl,access)?createLinkGroup({links:[{href:row.sourceUrl,label:new URL(row.sourceUrl).hostname}],label:'Офіційний сайт',signal}):document.createDocumentFragment()}
  ];
  const pageControls=createCollectionPageControls({
    storageKey:'pg:v1:brands:'+kind+':view',defaultMode:'tiles',modes:['tiles','table'],columns,details:status,fixedDensity:'compact',
    initialSort:{key:'name',direction:'asc'},searchPlaceholder:'Пошук '+unit,
    searchLabel:lines?'Шукати лінійки':'Шукати бренди',allPageLabel:lines?'Усі лінійки':'Усі бренди',pageUnit:unit
  });
  const retry=document.createElement('button');retry.type='button';retry.className='pg-button pg-button--secondary pg-button--compact';retry.textContent='Повторити підключення';
  const collection=createCollectionView({label,columns,pageSize:25,
    getRowId:row=>row.id,renderTile,tileColumns:5,modes:['tiles','table'],initialMode:pageControls.initialMode,modeStorageKey:pageControls.modeStorageKey,
    onEditRow:row=>void openDetails(row),rowActionLabel:'Переглянути',
    initialSort:pageControls.initialSort,density:pageControls.initialDensity,
    errorPresentation:{tone:'tertiary',recovery:retry},
    onSortChange:pageControls.onSortChange,onDensityChange:pageControls.onDensityChange,
    onPresentationChange:(_next,_previous,changed)=>{if(changed)onAvailabilityChange?.();}
  });
  pageControls.bind(collection);
  const headerActions=document.createElement('div');configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const refresh=createIconButton({label:'Оновити з Google Sheets',icon:'refresh',action:'refresh-brands',variant:'mini',tooltip:true,onClick:()=>void load(true)});
  headerActions.append(pageControls.headerActions,refresh);
  retry.addEventListener('click',()=>void load(true),{signal});
  let snapshot=null,pending=null,detailsOpen=false;
  async function openDetails(row){
    if(detailsOpen||signal.aborted)return;
    detailsOpen=true;
    const fields=[];
    const field=(label,value,create=createInput)=>{
      const control=create({label,value:value??'',readOnly:true});fields.push(control);return control.element;
    };
    const general=document.createElement('section'),aliases=document.createElement('section'),details=document.createElement('section'),photos=document.createElement('section');
    const content=document.createElement('div');
    general.append(createFieldStack(field('ID',row.id),...(lines?[field('Бренд',row.parentName)]:[]),field('Назва',row.name),field('Країна виробника',row.countryUk),field('Джерело (URL)',row.sourceUrl)));
    aliases.append(createFieldStack(field('Альтернативні написання',row.aliases)));
    details.append(createFieldStack(field('Короткий опис UA',row.descriptionShortUk,createTextarea),field('Короткий опис RU',row.descriptionShortRu,createTextarea)));
    const photo=createPhotoGallery({label:'Фото',value:row.photoUrl?[row.photoUrl]:[],baseName:row.name,maxPhotos:1,urlMode:'reference',emptyBackground:'surface',sectionHeading:true,readOnly:true});
    photos.append(photo.element);
    content.append(general,aliases,details,photos);
    try{
      await showDialog({title:row.name,content,size:'workspace',confirmText:'Закрити',sections:[{id:'general',label:'Основне',icon:'pencil',element:general},{id:'aliases',label:'Синоніми',icon:'layers',element:aliases},{id:'details',label:'Опис',icon:'file-text',element:details},{id:'photos',label:'Фото',icon:'layout-grid',element:photos}]});
    }finally{for(const control of fields)control.destroy();photo.destroy();detailsOpen=false;}
  }
  function load(force=false){
    if(signal.aborted)return Promise.resolve();
    if(pending)return pending;
    setButtonLoading(refresh,true);retry.disabled=true;
    if(snapshot===null)collection.setDataState('loading');
    pending=(async()=>{
      try{
        const next=(await read(force))[kind];
        if(signal.aborted)return;
        snapshot=next;status.textContent=next.length+' '+unit+' · Google Sheets';collection.setRows(next);
      }catch(error){
        if(signal.aborted)return;
        const reason=String(error?.message??'Помилка читання Google Sheets');
        if(snapshot!==null)showToast(reason+' Наявні дані збережено.',{type:'warning'});
        else collection.setDataState('error','Реєстр брендів недоступний: '+reason);
      }finally{
        pending=null;
        if(!signal.aborted){setButtonLoading(refresh,false);retry.disabled=false;}
      }
    })();
    return pending;
  }
  return Object.freeze({element:collection.element,headerActions,footerContent:collection.footerContent,
    isAvailable:collection.hasCollectionControls,
    getAsideContext:()=>({title:label,controls:pageControls.asideControls}),
    getSearchContext:pageControls.getSearchContext,getPageFabContext:pageControls.getPageFabContext,load,
    destroy(){controller.abort();headerActions.remove();collection.destroy();pageControls.destroy();}
  });
}

export function mount(host,{localNavigation,registerLocalTabs,setAsideContext,setSearchEntries,setSearchContext,setHeaderActions,setFooterContent,setPageFabContext,access}){
  let active='brands',snapshot=null,pending=null;
  function read(force=false){
    if(pending)return pending;
    if(snapshot&&!force)return Promise.resolve(snapshot);
    pending=loadBrands().then(rows=>{snapshot=splitBrands(rows);return snapshot;}).finally(()=>{pending=null;});
    return pending;
  }
  const views=Object.fromEntries(TABS.map(tab=>[tab.id,createBrandsView({kind:tab.id,read,access,onAvailabilityChange(){if(active===tab.id)syncContext(views[active]);}})]));
  function syncContext(view){
    const available=view.isAvailable();
    setAsideContext(available?view.getAsideContext():{unavailable:true,links:[]});
    setHeaderActions(available?view.headerActions:null,'after-search');
    setSearchContext(available?view.getSearchContext():false);
    setFooterContent(available?view.footerContent:null);
    setPageFabContext(available?view.getPageFabContext():null);
  }
  setSearchEntries([]);
  const tabs=createTabs({idPrefix:'pg-brands',label:'Бренди',navHost:localNavigation,items:TABS.map(tab=>({...tab,content:views[tab.id].element})),onChange(id){
    active=id;syncContext(views[id]);void views[id].load();
  }});
  host.replaceChildren(tabs.element);registerLocalTabs(tabs);
  return ()=>{setHeaderActions(null);setFooterContent(null);setPageFabContext(null);setSearchContext(null);Object.values(views).forEach(view=>view.destroy());tabs.destroy();host.replaceChildren();};
}
