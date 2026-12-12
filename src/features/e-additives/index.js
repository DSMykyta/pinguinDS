/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — E-ADDITIVES VIEW
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перегляд харчових добавок окремою вкладкою.
 * ║ ЗАЛЕЖНОСТІ: CollectionView, CollectionPageControls, Dialog, Sheet Access.
 * ║ ПУБЛІЧНИЙ API: createEAdditivesView().
 * ║ ПРИНЦИП: Незалежний реєстр; без дублювання UI і даних.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { E_ADDITIVE_COLUMNS, loadEAdditives, parseEAdditives, loadEAdditiveGuide, E_ADDITIVE_GUIDE_URL } from '../../core/e-additives.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createCollectionPageControls } from '../../ui/collection-view/collection-page-controls.js';
import { createIconButton, setButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { showDialog } from '../../ui/dialog/dialog.js';
import { mountMaterialLoading } from '../../ui/busy-overlay/busy-overlay.js';
import { createLink } from '../../ui/link/link.js';
import { showFormDialog } from '../../ui/form-dialog/form-dialog.js';
import { createInput } from '../../ui/input/input.js';
import { createListbox } from '../../ui/listbox/listbox.js';
import { createTextarea } from '../../ui/textarea/textarea.js';
import { createPhotoGallery } from '../../ui/photo-gallery/photo-gallery.js';
import { createBilingualField, createFieldStack, mountListSeparators, normalizeListSeparators } from '../../ui/compound-field/compound-field.js';
import { showToast } from '../../ui/toast/toast.js';
import { createBadge, createBadgeSummary } from '../../ui/badge/badge.js';
import { createDisplayImage, createDisplayPhoto } from '../../ui/image-fallback/image-fallback.js';
import './e-additives.css';

function renderType(row,{onPhoto=false}={}){
  const types=document.createElement('span');types.className='pg-e-additives__types';
  const values=row.types.length?row.types:['Не вказано'];
  types.append(...createBadgeSummary({values,label:'Типи',tone:onPhoto?'neutral':'secondary'}));
  return types;
}

function renderPhoto(row,{charm=false,fallbackSrc,size=charm?'tile':'thumbnail'}={}){
  if(!charm&&!row.photoUrl)return document.createDocumentFragment();
  const options={src:row.photoUrl,alt:row.ua,key:'e-additives:'+row.code,allowFallback:charm,fallbackSrc,size};
  if(!charm){
    const image=createDisplayImage(options);
    image.width=56;image.height=42;
    return image;
  }
  const frame=document.createElement('div');frame.className='pg-collection-view__card-photo pg-e-additives__photo';
  frame.append(createDisplayPhoto({...options,fit:size==='original'?'contain':'cover'}).element);
  return frame;
}

function renderTile(row,{fallbackSrc}={}){
  const card=document.createElement('article');card.className='pg-collection-view__card';
  const photo=renderPhoto(row,{charm:true,fallbackSrc});
  photo.dataset.pgTileOpenTarget='';
  const overlay=document.createElement('div');overlay.className='pg-collection-view__tile-controls';
  const types=renderType(row,{onPhoto:true});
  types.classList.add('pg-collection-view__tile-menu');
  overlay.append(types);
  const idOverlay=document.createElement('div');
  idOverlay.className='pg-collection-view__tile-controls pg-collection-view__card-id pg-e-additives__head';
  idOverlay.append(createBadge({variant:'text',tone:'neutral',appearance:'soft',value:row.code}).element);
  photo.append(overlay,idOverlay);
  const content=document.createElement('div');content.className='pg-collection-view__card-content pg-e-additives__content';
  const name=document.createElement('h3');name.lang='uk';name.textContent=row.ua;
  const description=document.createElement('p');description.lang='uk';description.textContent=row.shortDescription;
  content.append(name,description);
  card.append(photo,content);return card;
}

export function createEAdditivesView({onAvailabilityChange,access}={}){
  const controller=new AbortController(),{signal}=controller;
  const status=document.createElement('p');status.setAttribute('role','status');
  const columns=[
    {key:'code',label:'E-код',primary:true,width:104},
    {key:'type',label:'Тип',mobileSummary:true,width:184,filterable:true,filterValue:row=>row.types,render:renderType},
    {key:'photoUrl',label:'Фото',width:88,sortable:false,render:renderPhoto},
    {key:'ua',label:'Назва',mobileSummary:true},{key:'ru',label:'название'},{key:'en',label:'name'}
  ];
  const pageControls=createCollectionPageControls({
    storageKey:'pg:v1:e-additives:view',defaultMode:'tiles',modes:['tiles','table'],columns,details:status,fixedDensity:'compact',
    initialSort:{key:'code',direction:'asc'},searchPlaceholder:'Пошук E-добавок',
    searchLabel:'Шукати E-добавки',allPageLabel:'Усі добавки',pageUnit:'добавок'
  });
  const recovery=document.createElement('div');
  configureToolbar(recovery,{variant:'plain',density:'compact'});
  const retry=document.createElement('button');retry.type='button';retry.className='pg-button pg-button--secondary pg-button--compact';retry.textContent='Повторити підключення';
  recovery.append(retry);
  const collection=createCollectionView({label:'E-добавки',columns,pageSize:25,
    renderTile,tileColumns:5,modes:['tiles','table'],initialMode:pageControls.initialMode,modeStorageKey:pageControls.modeStorageKey,
    initialSort:pageControls.initialSort,density:pageControls.initialDensity,
    errorPresentation:{tone:'tertiary',recovery},
    onSortChange:pageControls.onSortChange,onDensityChange:pageControls.onDensityChange,
    onEditRow:row=>void openDetails(row),rowActionLabel:access?.readOnly?'Переглянути':'Редагувати',
    onPresentationChange:(_next,_previous,changed)=>{if(changed)onAvailabilityChange?.();}
  });
  pageControls.bind(collection);
  const headerActions=document.createElement('div');
  configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const refresh=createIconButton({label:'Оновити з Google Sheets',icon:'refresh',action:'refresh-e-additives',variant:'mini',tooltip:true,onClick:()=>void load(true)});
  const info=createIconButton({label:'Довідка про E-номери',icon:'info',action:'e-additives-guide',variant:'mini',tooltip:true,onClick:()=>void openGuide()});
  info.setAttribute('aria-haspopup','dialog');
  headerActions.append(pageControls.headerActions,refresh,info);
  let guideOpen=false;
  async function openGuide(){
    if(guideOpen||signal.aborted)return;
    guideOpen=true;
    const content=document.createElement('div');
    const loading=mountMaterialLoading(content,{label:'Завантаження довідки'});
    let closed=false;
    const request=new AbortController();
    const addSourceLink=()=>{
      const p=document.createElement('p');
      p.append(createLink({label:'Відкрити текст довідки в Google Docs',href:E_ADDITIVE_GUIDE_URL,newTab:true}));
      content.append(p);
    };
    const dialog=showDialog({title:'Харчові добавки: E-номери',content,size:'wide',confirmText:'Зрозуміло'});
    const read=async()=>{
      try{
        const paragraphs=await loadEAdditiveGuide({signal:AbortSignal.any([signal,request.signal])});
        if(closed||signal.aborted)return;
        loading.destroy();
        for(const paragraph of paragraphs){
          const node=document.createElement(paragraph.heading?'h3':'p');
          node.textContent=paragraph.text;
          content.append(node);
        }
        if(paragraphs.cached){
          const note=document.createElement('p');note.textContent='Показано збережену копію довідки. Актуальна редакція — у Google Docs.';content.append(note);
        }
        addSourceLink();
      }catch{
        if(closed||signal.aborted)return;
        loading.destroy();
        const message=document.createElement('p');message.textContent='Не вдалося завантажити довідку. Її можна відкрити в Google Docs.';
        content.append(message);addSourceLink();
      }
    };
    void read();
    try{await dialog;}finally{closed=true;request.abort();loading.destroy();guideOpen=false;}
  }
  retry.addEventListener('click',()=>void load(true),{signal});
  let snapshot=null,pending=null,detailsOpen=false;
  async function openDetails(row){
    if(detailsOpen||signal.aborted)return;
    detailsOpen=true;
    if(access?.readOnly){
      const fields=[];
      const field=(label,value,create=createInput)=>{
        const control=create({label,value:value??'',readOnly:true});fields.push(control);return control.element;
      };
      const general=document.createElement('section'),synonyms=document.createElement('section'),details=document.createElement('section'),photos=document.createElement('section');
      general.append(createFieldStack(field('Типи',row.types.join('; ')),field('Джерело (URL)',row.sourceUrl),
        field('Українська',row.ua),field('Російська',row.ru),field('Англійська',row.en)));
      synonyms.append(createFieldStack(field('Синоніми UA',row.aliasesUa),field('Синоніми RU',row.aliasesRu),field('Синоніми EN',row.aliasesEn)));
      details.append(createFieldStack(field('Коротке пояснення',row.shortDescription,createTextarea),field('Розлоге пояснення',row.longDescription,createTextarea)));
      const photo=createPhotoGallery({label:'Фото',value:row.photoUrl?[row.photoUrl]:[],baseName:row.code,maxPhotos:1,urlMode:'reference',emptyBackground:'surface',sectionHeading:true,readOnly:true});
      photos.append(photo.element);
      const content=document.createElement('div');content.append(general,synonyms,details,photos);
      try{await showDialog({title:row.code+' — '+row.ua,content,size:'workspace',confirmText:'Закрити',
        sections:[{id:'general',label:'Основне',icon:'pencil',element:general},{id:'aliases',label:'Синоніми',icon:'layers',element:synonyms},{id:'details',label:'Опис',icon:'file-text',element:details},{id:'photos',label:'Фото',icon:'layout-grid',element:photos}]});}
      finally{fields.forEach(control=>control.destroy());photo.destroy();detailsOpen=false;}
      return;
    }
    const content=document.createElement('div');
    const fields=new Map();
    function field(key,label,create=createInput){
      const control=create({label,value:row[key]??''});
      fields.set(key,control);
      return control;
    }
    const blocks=[];
    function languageFields(label,keys){
      const langs=['uk','ru','en'];
      const block=createBilingualField({label,english:true,sectionHeading:label==='Синоніми',
        labels:{uk:'Українська',ru:'Російська',en:'Англійська'},
        value:Object.fromEntries(keys.map((key,i)=>[langs[i],row[key]??'']))});
      blocks.push(block);
      keys.forEach((key,i)=>fields.set(key,block.fields[langs[i]]));
      return block.element;
    }
    const titles=languageFields('Назви',['ua','ru','en']);
    const aliases=languageFields('Синоніми',['aliasesUa','aliasesRu','aliasesEn']);
    const availableTypes=[...new Set([...(snapshot??[]).flatMap(item=>item.types),...row.types])].sort((a,b)=>a.localeCompare(b,'uk'));
    const type=createListbox({label:'Типи',multiple:true,searchable:true,placeholder:'Оберіть типи',
      options:availableTypes.map(value=>({value,label:value})),value:row.types});
    fields.set('type',type);
    const source=field('sourceUrl','Джерело (URL)');
    const short=field('shortDescription','Коротке пояснення',createTextarea);
    const long=field('longDescription','Розлоге пояснення',createTextarea);
    // Only the stored photo_url is editable; decorative tile assets never enter the form.
    const photo=createPhotoGallery({label:'Фото',value:row.photoUrl?[row.photoUrl]:[],baseName:row.code,maxPhotos:1,urlMode:'reference',emptyBackground:'surface',sectionHeading:true});
    const general=document.createElement('section'), synonyms=document.createElement('section'), details=document.createElement('section'), photos=document.createElement('section');
    general.append(createFieldStack(type.element,source.element,titles));
    synonyms.append(createFieldStack(aliases));
    details.append(createFieldStack(short.element,long.element));
    photos.append(photo.element);
    content.append(general,synonyms,details,photos);
    const keys=['ua','ru','en','aliasesUa','aliasesRu','aliasesEn','sourceUrl','type','shortDescription','longDescription','photoUrl'];
    const lists=new Set(['aliasesUa','aliasesRu','aliasesEn']);
    for(const key of lists)mountListSeparators(fields.get(key));
    const values=()=>[row.code,...keys.map(key=>{
      const value=key==='photoUrl'?(photo.getSavedUrls()[0]??''):key==='type'?type.getValue().join('; '):fields.get(key).getValue().trim();
      return lists.has(key)?normalizeListSeparators(value):value;
    })];
    const original=JSON.stringify(values());
    try{
      await showFormDialog({title:row.code+' — '+row.ua,content,layout:'workspace',sections:[{id:'general',label:'Основне',icon:'pencil',element:general},{id:'aliases',label:'Синоніми',icon:'layers',element:synonyms},{id:'details',label:'Опис',icon:'file-text',element:details},{id:'photos',label:'Фото',icon:'layout-grid',element:photos}],
        isDirty:()=>Boolean(photo.getDraftUrl())||JSON.stringify(values())!==original,
        async validate(){
          let valid=true;
          for(const key of ['ua','ru','en']){
            const input=fields.get(key), missing=!input.getValue().trim();
            input.setError(missing?'Вкажіть назву.':'');
            valid&&=!missing;
          }
          if(valid&&photo.getDraftUrl())valid=await photo.commitUrl()===true;
          if(valid){
            try{parseEAdditives([E_ADDITIVE_COLUMNS,values()]);}
            catch{showToast('Вкажіть дійсний HTTPS URL для фото.',{type:'error'});valid=false;}
          }
          return valid;
        },
        async save(){
          if(signal.aborted)return false;
          const data=values();
          const [updated]=parseEAdditives([E_ADDITIVE_COLUMNS,data]);
          try{
            const response=await fetch('/api/glossary',{method:'POST',headers:{'Content-Type':'application/json'},
              body:JSON.stringify({action:'editEAdditive',expected:[row.code,...keys.map(key=>row[key])],data}),signal});
            const result=await response.json();
            if(!response.ok||result.saved!==true)throw new Error(result.error||'Запис у Google Sheets недоступний.');
          }catch(error){showToast(error.message,{type:'error'});return false;}
          snapshot=snapshot.map(item=>item.code===updated.code?updated:item);
          collection.setRows(snapshot);
          return true;
        },
      });
    }finally{
      for(const block of blocks){
        for(const [key,control] of fields)if(Object.values(block.fields).includes(control))fields.delete(key);
        block.destroy();
      }
      for(const control of fields.values())control.destroy();
      photo.destroy();
      detailsOpen=false;
    }
  }
  function load(force=false){
    if(signal.aborted)return Promise.resolve();
    if(pending)return pending;
    if(snapshot&&!force)return Promise.resolve();
    setButtonLoading(refresh,true);retry.disabled=true;
    if(!snapshot)collection.setDataState('loading');
    pending=(async()=>{
      try{
        const next=await loadEAdditives();
        if(signal.aborted)return;
        snapshot=next;collection.setRows(snapshot);
        status.textContent=next.length+' добавок · Google Sheets';
      }catch(error){
        if(signal.aborted)return;
        const reason=String(error?.message??'Помилка читання Google Sheets');
        if(snapshot)showToast(reason+' Наявні дані збережено.',{type:'warning'});
        else collection.setDataState('error','Довідник E-добавок недоступний: '+reason);
      }finally{pending=null;setButtonLoading(refresh,false);retry.disabled=false;}
    })();
    return pending;
  }
  return Object.freeze({element:collection.element,headerActions,footerContent:collection.footerContent,
    isAvailable:collection.hasCollectionControls,
    getAsideContext:()=>({title:'E-добавки',controls:pageControls.asideControls}),
    getSearchContext:pageControls.getSearchContext,getPageFabContext:pageControls.getPageFabContext,
    load,destroy(){controller.abort();headerActions.remove();collection.destroy();pageControls.destroy();}
  });
}
