/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SERVING FORMS VIEW
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Окрема таблиця форм випуску з чинного глосарію.
 * ║ ЗАЛЕЖНОСТІ: Glossary, CollectionView, CollectionPageControls, Button, FormDialog.
 * ║ ПУБЛІЧНИЙ API: createServingFormsView().
 * ║ ПРИНЦИП: Спільні UI і чинний snapshot; без власного skin.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { getGlossary, getGlossarySource, loadGlossary } from '../../core/glossary.js';
import { createCollectionView } from '../../ui/collection-view/collection-view.js';
import { createCollectionPageControls } from '../../ui/collection-view/collection-page-controls.js';
import { createIconButton, setButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { showToast } from '../../ui/toast/toast.js';
import { openServingFormDialog } from './record-dialog.js';

export function createServingFormsView({onAvailabilityChange,access}={}){
  const controller=new AbortController(),{signal}=controller;
  const status=document.createElement('p');status.setAttribute('role','status');
  const columns=[{key:'ua',label:'Українська',primary:true},{key:'ru',label:'Російська'},{key:'en',label:'Англійська'},
    {key:'inflections',label:'Відмінювання',sortable:false},{key:'aliases',label:'Синоніми',sortable:false}];
  const pageControls=createCollectionPageControls({storageKey:'pg:v1:serving-forms:view',defaultMode:'table',modes:['table'],columns,details:status,
    initialSort:{key:'ua',direction:'asc'},searchPlaceholder:'Пошук форм випуску',searchLabel:'Шукати форми випуску',allPageLabel:'Усі форми',pageUnit:'форм'});
  const retry=document.createElement('button');retry.type='button';retry.className='pg-button pg-button--secondary pg-button--compact';retry.textContent='Повторити підключення';
  const collection=createCollectionView({label:'Форми випуску',columns,pageSize:25,initialSort:pageControls.initialSort,density:pageControls.initialDensity,
    errorPresentation:{tone:'tertiary',recovery:retry},onSortChange:pageControls.onSortChange,onDensityChange:pageControls.onDensityChange,
    onEditRow:access?.readOnly?undefined:row=>void openRecord(row),onPresentationChange:(_next,_previous,changed)=>{if(changed)onAvailabilityChange?.();}});
  pageControls.bind(collection);
  const headerActions=document.createElement('div');configureToolbar(headerActions,{variant:'plain',density:'compact'});
  const refresh=createIconButton({label:'Оновити з Google Sheets',icon:'refresh',variant:'mini',action:'refresh-serving-forms',tooltip:true,onClick:()=>void load(true)});
  headerActions.append(pageControls.headerActions,refresh);
  retry.addEventListener('click',()=>void load(true),{signal});
  let rendered,pending,editorOpen=false;
  function render(){
    const forms=getGlossary()?.servingForms??null;
    if(forms!==rendered){
      rendered=forms;
      if(forms===null)collection.setDataState('error','Форми випуску не підключено');
      else collection.setRows(forms.map(row=>({id:row[0],name:row[1],ua:row[1],ru:row[2],en:row[3],
        inflections:row.slice(4,11).join('; '),aliases:row.slice(12,15).filter(Boolean).join('; '),row})));
    }
    status.textContent=forms?forms.length+' форм · '+(getGlossarySource()==='sheets'?'Google Sheets':'Локальний CSV'):'';
  }
  async function load(force=false){
    if(signal.aborted)return;
    if(pending)return pending;
    const before=getGlossary();
    if(!force&&before?.servingForms!==null&&before?.servingForms!==undefined){render();return;}
    setButtonLoading(refresh,true);retry.disabled=true;
    if(!before?.servingForms)collection.setDataState('loading');
    pending=(async()=>{
      try{
        const result=await loadGlossary({force:force||Boolean(before)});
        if(signal.aborted)return;
        rendered=undefined;render();
        if(force&&(!result||result===before))showToast('Google Sheets недоступний. Наявні дані збережено.',{type:'warning'});
      }finally{pending=null;setButtonLoading(refresh,false);retry.disabled=false;}
    })();
    return pending;
  }
  async function openRecord(record){
    if(editorOpen||signal.aborted||access?.readOnly)return;
    editorOpen=true;
    try{await openServingFormDialog({row:record.row,signal,onChange:render});}
    catch(error){if(!signal.aborted)showToast(error.message,{type:'error'});}
    finally{editorOpen=false;}
  }
  return Object.freeze({element:collection.element,headerActions,footerContent:collection.footerContent,isAvailable:collection.hasCollectionControls,
    getAsideContext:()=>({title:'Форми випуску',controls:pageControls.asideControls}),
    getSearchContext:pageControls.getSearchContext,getPageFabContext:pageControls.getPageFabContext,load,
    destroy(){controller.abort();headerActions.remove();collection.destroy();pageControls.destroy();}});
}
