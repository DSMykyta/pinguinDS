/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY PAGE
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перегляд, редактор записів і локальний імпорт CSV.
 * ║ ЗАЛЕЖНОСТІ: Спільні UI механізми і Glossary.
 * ║ ПУБЛІЧНИЙ API: createGlossaryView().
 * ║ ПРИНЦИП: Без дублювання стилів, даних та фабрик.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */


import { getGlossary,getGlossarySource,setGlossary,loadGlossary,parseGlossaryCsv,TERM_COLUMNS,FORM_COLUMNS,INVARIANT_COLUMNS,CORRECTION_COLUMNS,matchesGlossaryHeader,projectGlossaryRows } from '../../core/glossary.js';
import { matchesSheetColumns } from '../../core/sheet-columns.js';
import { MORPHOLOGY_SHEET_COLUMNS, CONNECTOR_COLUMNS, NORMALIZATION_COLUMNS } from '../../core/glossary-rules.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createCollectionPageControls } from '../../ui/collection-view/collection-page-controls.js';
import { createIconButton, setButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { openGlossaryRecordDialog } from './record-dialog.js';
import { showToast } from '../../ui/toast/toast.js';

export function createGlossaryView({onAvailabilityChange,access}={}){
  const controller=new AbortController(),{signal}=controller;
  const status=document.createElement('p');status.setAttribute('role','status');
  const columns=[{key:'ua',label:'Українська',primary:true},{key:'ru',label:'Російська'},{key:'en',label:'Англійська'},
    {key:'category',label:'Категорія',filterable:true},{key:'aliases',label:'Синоніми',sortable:false}];
  const pageControls=createCollectionPageControls({
    storageKey:'pg:v1:glossary:view',defaultMode:'table',modes:['table'],columns,details:status,
    initialSort:{key:'ua',direction:'asc'},searchPlaceholder:'Пошук у Глосарії',
    searchLabel:'Шукати у Глосарії',allPageLabel:'Усі записи',pageUnit:'записів',
  });
  const recovery=document.createElement('div');
  configureToolbar(recovery,{variant:'plain',density:'compact'});
  const importButton=document.createElement('button');importButton.type='button';importButton.className='pg-button pg-button--secondary pg-button--compact';importButton.textContent='Імпортувати CSV';
  const retryButton=document.createElement('button');retryButton.type='button';retryButton.className='pg-button pg-button--secondary pg-button--compact';retryButton.textContent='Повторити підключення';
  if(!access?.readOnly)recovery.append(importButton);
  recovery.append(retryButton);
  const collection=createCollectionView({label:'Терміни',columns,pageSize:25,
    initialSort:pageControls.initialSort,density:pageControls.initialDensity,
    errorPresentation:{tone:'tertiary',recovery},
    onSortChange:pageControls.onSortChange,onDensityChange:pageControls.onDensityChange,
    onEditRow:access?.readOnly?undefined:row=>openRecord(row.id),
    onPresentationChange:(_next,_previous,controlsChanged)=>{if(controlsChanged)onAvailabilityChange?.();}});
  pageControls.bind(collection);
  const file=document.createElement('input');file.type='file';file.accept='.csv,text/csv';file.multiple=true;file.hidden=true;
  let rendered,refreshing=false;
  const headerActions=document.createElement('div');
  configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const refreshButton=createIconButton({label:'Оновити з Google Sheets',icon:'refresh',action:'refresh-glossary',variant:'mini',tooltip:true,onClick:refresh});
  headerActions.append(pageControls.headerActions,refreshButton);
  importButton.addEventListener('click',()=>file.click(),{signal});
  retryButton.addEventListener('click',refresh,{signal});
  async function refresh(){
    if(refreshing)return;
    refreshing=true;
    setButtonLoading(refreshButton,true);retryButton.disabled=true;
    if(!getGlossary()?.entries.length)collection.setDataState('loading');
    const before=getGlossary();
    try{
      const result=await loadGlossary({force:true});
      if(signal.aborted)return;
      render(true);
      if(!result||result===before)showToast('Google Sheets недоступний. Наявні дані збережено.',{type:'warning'});
    }finally{refreshing=false;setButtonLoading(refreshButton,false);retryButton.disabled=false;}
  }
  function render(force=false){
    const data=getGlossary(),origin=getGlossarySource();
    if(force||data!==rendered){
      rendered=data;
      collection.setRows(data?.entries.map(t=>({id:t.id,name:t.names.ua,ua:t.names.ua,ru:t.names.ru,en:t.names.en,category:t.invariantKind||t.localizedKind||t.type,aliases:Object.values(t.aliases).flat().join('; ')}))??[]);
      if(!data)collection.setDataState('error','Словник не підключено');

    }
    status.textContent=data?data.entries.length+' термінів · '+(origin==='sheets'?'Google Sheets':'Локальний CSV (до перезавантаження)'):
      'Джерело не підключено.';
  }
  let editorOpen=false;
  async function openRecord(id=null){
    if(editorOpen||access?.readOnly)return;
    const entry=id===null?null:getGlossary()?.entries.find(t=>t.id===id);
    if(id!==null&&!entry)return;
    editorOpen=true;
    try{await openGlossaryRecordDialog({entry,onChange:()=>render(true),signal});}
    catch(error){if(!signal.aborted)showToast('Не вдалося відкрити редактор: '+error.message,{type:'error'});}
    finally{editorOpen=false;}
  }
  const fabAction={label:'Додати запис',icon:'plus',popup:'dialog',onActivate:()=>void openRecord()};
  file.addEventListener('change',async()=>{
    if(access?.readOnly)return;
    try{
      let terms=null,servingForms=null,units=null,invariants=null,corrections=null;
      const extra={};
      for(const item of file.files){
        if(item.size>8_000_000)throw new Error('Завеликий CSV');
        const rows=parseGlossaryCsv(await item.text());
        if(matchesGlossaryHeader(rows[0],TERM_COLUMNS)){
          const canonical=projectGlossaryRows(rows,TERM_COLUMNS);
          const isUnits=/^Units(?:\s|\.|$)/i.test(item.name)||canonical.slice(1).some(r=>r[1]==='unit')&&canonical.slice(1).every(r=>!r[0]||r[1]==='unit');
          if(isUnits){if(units)throw new Error('Два Units');units=rows;}else{if(terms)throw new Error('Два Terms');terms=rows;}
        }
        else if(matchesSheetColumns(rows[0],INVARIANT_COLUMNS)){
          const field=/ScientificNames(?:\s|\.|$)/i.test(item.name)?'scientificNames':/BrandedIngredients(?:\s|\.|$)/i.test(item.name)?'brandedIngredients':null;
          if(field){if(extra[field])throw new Error('Повтор реєстру '+field);extra[field]=rows;}
          else{if(invariants)throw new Error('Два Invariants');invariants=rows;}
        }
        else if(matchesSheetColumns(rows[0],MORPHOLOGY_SHEET_COLUMNS)){if(extra.morphologySheet)throw new Error('Два Morphology');extra.morphologySheet=rows;}
        else if(matchesSheetColumns(rows[0],CONNECTOR_COLUMNS)){if(extra.connectors)throw new Error('Два Connectors');extra.connectors=rows;}
        else if(matchesSheetColumns(rows[0],NORMALIZATION_COLUMNS)){if(extra.normalization)throw new Error('Два Normalization');extra.normalization=rows;}
        else if(matchesSheetColumns(rows[0],CORRECTION_COLUMNS)){if(corrections)throw new Error('Два Corrections');corrections=rows;}
        else if(matchesGlossaryHeader(rows[0],FORM_COLUMNS)){if(servingForms)throw new Error('Два ServingForms');servingForms=rows;}
        else throw new Error('Невідомий формат CSV');
      }
      if(!terms)throw new Error('Потрібен Terms.csv');
      if(signal.aborted)return;
      setGlossary({terms,servingForms,units,invariants,corrections,...extra});render();showToast('Глосарій завантажено.',{type:'success'});
    }catch(error){if(!signal.aborted)showToast('Не вдалося імпортувати Глосарій: '+error.message,{type:'error'});}
    finally{file.value='';}
  },{signal});
  if(!access?.readOnly)collection.element.append(file);render();
  return Object.freeze({element:collection.element,headerActions,footerContent:collection.footerContent,
    isAvailable:collection.hasCollectionControls,
    getAsideContext:()=>({title:'Глосарій',controls:pageControls.asideControls,fabAction:access?.readOnly?null:fabAction}),
    getSearchContext:pageControls.getSearchContext,getPageFabContext:pageControls.getPageFabContext,
    render,destroy(){controller.abort();headerActions.remove();collection.destroy();pageControls.destroy();}});
}
