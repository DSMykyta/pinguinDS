/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY WRITER TEST
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка контракту запису без живих даних.
 * ║ ЗАЛЕЖНОСТІ: Node test, glossary writer/core.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Без зовнішніх запитів.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createGlossary,TERM_COLUMNS,INVARIANT_COLUMNS,CORRECTION_COLUMNS,FORM_COLUMNS } from '../../src/core/glossary.js';
import { E_ADDITIVE_COLUMNS } from '../../src/core/e-additives.js';
import { MORPHOLOGY_SHEET_COLUMNS, CONNECTOR_COLUMNS, NORMALIZATION_COLUMNS } from '../../src/core/glossary-rules.js';
import { createActivityAudit } from './activity-audit.js';
import { planGlossaryMutation,planServingFormEdit,createGlossaryWriter } from './glossary-writer.js';

const fixture=()=>({terms:[TERM_COLUMNS,['1','ingredient','кава','кофе','coffee'],['2','vitamin','Вітамін C','Витамин C','Vitamin C','','','','vitamins','1','vitamin.c']],
  units:[TERM_COLUMNS],invariants:[INVARIANT_COLUMNS],corrections:[CORRECTION_COLUMNS],
  servingForms:[FORM_COLUMNS,['1','капсула','капсула','capsule','капсули','капсул','капсули','капсулы','капсул','капсулы','capsules','serving.capsule']]});
const same={ua:'PepForm®',ru:'PepForm®',en:'PepForm®'};
const draft={category:'ingredient',names:{ua:'какао',ru:'какао',en:'cocoa'},aliases:{ua:'',ru:'',en:''}};
test('add, edit, delete preserve ID, metadata and other registries',()=>{
  const initial=fixture();
  const add=planGlossaryMutation(initial,{action:'add',draft},7);
  assert.equal(add.id,'8');assert.equal(add.entry.names.en,'cocoa');
  assert.equal(add.snapshot.units,initial.units);
  const edited=planGlossaryMutation(add.snapshot,{action:'edit',id:add.id,expected:add.entry,draft:{...draft,names:{...draft.names,en:'cocoa powder'}}},8);
  assert.equal(edited.id,'8');assert.equal(edited.entry.names.en,'cocoa powder');
  const removed=planGlossaryMutation(edited.snapshot,{action:'delete',id:'8',expected:edited.entry},8);
  assert.equal(removed.entry,null);assert.equal(removed.highWater,8);
  assert.equal(planGlossaryMutation(removed.snapshot,{action:'add',draft},removed.highWater).id,'9');
});
test('invalid, stale, protected and duplicated records cannot be mutated',()=>{
  const initial=fixture(),g=createGlossary(initial);
  assert.throws(()=>planGlossaryMutation(initial,{action:'edit',id:'1',expected:{},draft}),/змінився/);
  assert.throws(()=>planGlossaryMutation(initial,{action:'delete',id:'2',expected:g.get('2')}),/Системний/);
  assert.throws(()=>planGlossaryMutation(initial,{action:'add',draft:{...draft,names:{...draft.names,en:''}}}),/три назви/);
  assert.throws(()=>planGlossaryMutation(initial,{action:'add',draft:{...draft,names:g.get('1').names}}),/уже існує/);
  const migrated={...initial,terms:[...initial.terms,['3','unit','г','г','g']],units:[TERM_COLUMNS,['3','unit','г','г','g']]};
  assert.throws(()=>planGlossaryMutation(migrated,{action:'delete',id:'3',expected:createGlossary(migrated).get('3')}),/Перехідна/);
});
test('unit and invariant target the correct registry',()=>{
  const unit=planGlossaryMutation(fixture(),{action:'add',draft:{...draft,category:'unit'}});
  assert.equal(unit.registry,'Units');
  const fixed=planGlossaryMutation(unit.snapshot,{action:'add',draft:{...draft,category:'brand',names:same,sourceUrl:'https://example.com'}},unit.highWater);
  assert.equal(fixed.registry,'Invariants');assert.equal(fixed.entry.names.en,same.ua);
  assert.equal(fixed.row[4],'https://example.com');
});
test('writer is disabled without explicit local enablement',async()=>{
  const writer=createGlossaryWriter({environment:{},authorize:()=>true,getAccessToken:()=>{throw Error('must not authenticate')}});
  await assert.rejects(writer({local:true},{action:'add',draft}),/заборонено/);
});

test('category changes move records atomically in snapshot while preserving the article',()=>{
  const initial=fixture(),entry=createGlossary(initial).get('1');
  const changed=planGlossaryMutation(initial,{action:'edit',id:'1',expected:entry,draft:{...draft,category:'nutrient'}});
  assert.equal(changed.entry.type,'nutrient');assert.equal(changed.entry.id,'1');assert.equal(changed.movedFrom,null);
  const unit=planGlossaryMutation(changed.snapshot,{action:'edit',id:'1',expected:changed.entry,draft:{...draft,category:'unit'}});
  assert.equal(unit.registry,'Units');assert.deepEqual(unit.movedFrom,{registry:'Terms',index:1});
  assert.equal(unit.entry.id,'1');assert.equal(unit.snapshot.terms[1].every(v=>v===''),true);
  const localized=planGlossaryMutation(unit.snapshot,{action:'edit',id:'1',expected:unit.entry,draft:{...draft,category:'brand'}});
  assert.equal(localized.registry,'Terms');assert.equal(localized.entry.localizedKind,'brand');assert.equal(localized.entry.names.en,'cocoa');
  const invariant=planGlossaryMutation(localized.snapshot,{action:'edit',id:'1',expected:localized.entry,draft:{...draft,category:'brand',names:same,sourceUrl:'https://example.com'}});
  assert.equal(invariant.entry.id,'1');assert.equal(invariant.entry.sourceUrl,'https://example.com');
  assert.throws(()=>planGlossaryMutation(invariant.snapshot,{action:'edit',id:'1',expected:invariant.entry,draft:{...draft,sourceUrl:'https://example.com'}}),/джерело/);
  const cleared=planGlossaryMutation(invariant.snapshot,{action:'edit',id:'1',expected:invariant.entry,draft:{...draft,category:'brand',names:same,sourceUrl:''}});
  const back=planGlossaryMutation(cleared.snapshot,{action:'edit',id:'1',expected:cleared.entry,draft});
  assert.equal(back.registry,'Terms');assert.equal(back.entry.id,'1');
  assert.throws(()=>planGlossaryMutation(initial,{action:'edit',id:'2',expected:createGlossary(initial).get('2'),draft}),/захищена/);
});

test('localized trade names retain every language and alias without changing existing invariant columns',()=>{
  const local=planGlossaryMutation(fixture(),{action:'add',draft:{...draft,category:'brand',names:{ua:'Назва',ru:'Название',en:'Brand name'},aliases:{ua:'Торгова назва',ru:'Торговое название',en:'Trade name'}}});
  assert.equal(local.registry,'Terms');assert.equal(local.entry.localizedKind,'brand');
  assert.equal(local.entry.names.ru,'Название');assert.deepEqual(local.entry.aliases.en,['Trade name']);
  const g=createGlossary(local.snapshot);
  assert.equal(g.translate('Торгова назва','en'),'Brand name');
  assert.equal(g.find('Название',new Set(['ingredient'])).id,local.id);
  const fixed=planGlossaryMutation(local.snapshot,{action:'edit',id:local.id,expected:local.entry,draft:{...draft,category:'brand',names:same}});
  assert.equal(fixed.registry,'Invariants');assert.equal(fixed.entry.id,local.id);
  assert.equal(fixed.entry.names.en,same.en);
});


test('serving form edit keeps stable identity, rejects stale rows and alias conflicts',()=>{
 const initial=fixture(),expected=createGlossary(initial).servingForms[0];
 const data=[...expected];data[14]='gel capsule; gel capsules';
 const edited=planServingFormEdit(initial,{expected,data});
 assert.equal(edited.index,1);assert.equal(edited.snapshot.terms,initial.terms);
 assert.equal(createGlossary(edited.snapshot).form('gel capsules').ua[0],'капсула');
 assert.throws(()=>planServingFormEdit(edited.snapshot,{expected,data}),/змінився/);
 assert.throws(()=>planServingFormEdit(initial,{expected,data:data.map((x,i)=>i===0?'99':x)}),/захищені/);
});


test('writer reports missing credentials without revealing the provider error',async()=>{
 const writer=createGlossaryWriter({environment:{GLOSSARY_WRITE_ENABLED:'1',SPREADSHEET_ID_TRANSLATIONS:'1WDVxIN6WYeZjYlcJNWQFeMh92NxymvqOVOKB5kuBtbQ'},authorize:()=>true,getAccessToken:()=>{throw Error('secret provider error')}});
 await assert.rejects(writer({local:true},{action:'editEAdditive'}),error=>error.status===503&&error.message.includes('Service Account')&&!error.message.includes('secret provider error'));
});


test('new notation registries receive new IDs while legacy migration copies are protected',()=>{
 const initial={...fixture(),scientificNames:[INVARIANT_COLUMNS],brandedIngredients:[INVARIANT_COLUMNS]};
 const fixed=planGlossaryMutation(initial,{action:'add',draft:{...draft,category:'brand',names:same}});
 assert.equal(fixed.registry,'BrandedIngredients');
 assert.equal(fixed.entry.registry,'BrandedIngredients');
 const duplicated={...fixed.snapshot,invariants:[INVARIANT_COLUMNS,fixed.row]};
 assert.throws(()=>planGlossaryMutation(duplicated,{action:'delete',id:fixed.id,expected:createGlossary(duplicated).get(fixed.id)}),/Перехідна/);
});

// Tests simulate Google physical column order, with an empty spacer before the ID.
const reverseRegistry=rows=>rows.map(row=>['',...rows[0].map((_,i)=>row[rows[0].length-1-i]??'')]);
const environment={GLOSSARY_WRITE_ENABLED:'1',SPREADSHEET_ID_TRANSLATIONS:'1WDVxIN6WYeZjYlcJNWQFeMh92NxymvqOVOKB5kuBtbQ'};
function mockWriter(sheetRows){
  const writes=[],events=[];
  const activity=createActivityAudit({append:async event=>events.push(event)});
  const writer=createGlossaryWriter({environment,authorize:()=>true,activity,getAccessToken:()=> 'mock-token',fetcher:async(url,options)=>{
    if(options.method==='POST'){writes.push(...JSON.parse(options.body).requests);return {ok:true,json:async()=>({})};}
    const parsed=new URL(url);
    if(parsed.pathname.endsWith('/values:batchGet')){
      return {ok:true,json:async()=>({valueRanges:parsed.searchParams.getAll('ranges').map(name=>({values:sheetRows[name.replaceAll("'",'')]}))})};
    }
    if(parsed.pathname.includes('/values/'))return {ok:true,json:async()=>({values:sheetRows.EAdditives})};
    return {ok:true,json:async()=>({developerMetadata:[]})};
  }});
  return {writer,writes,events};
}
const fullSheets=()=>{
  const initial=fixture();
  return {Terms:initial.terms,Units:initial.units,ServingForms:initial.servingForms,Corrections:initial.corrections,
    ScientificNames:[INVARIANT_COLUMNS],BrandedIngredients:[INVARIANT_COLUMNS],Morphology:[MORPHOLOGY_SHEET_COLUMNS],Connectors:[CONNECTOR_COLUMNS],Normalization:[NORMALIZATION_COLUMNS]};
};
function changedCell(writes,column,rowIndex=1){
  return writes.find(r=>r.updateCells?.start.columnIndex===column&&r.updateCells?.start.rowIndex===rowIndex)?.updateCells?.rows[0].values[0].userEnteredValue;
}
test('EAdditive writer resolves physical columns and preserves stable code and spacers',async()=>{
  const expected=['E100','Куркумін','Куркумин','Curcumin','','','','https://example.com','Барвник','','',''];
  const data=[...expected];data[E_ADDITIVE_COLUMNS.indexOf('name_uk')]='Куркумін новий';
  const raw=reverseRegistry([E_ADDITIVE_COLUMNS,expected]),{writer,writes,events}=mockWriter({EAdditives:raw});
  await writer({id:'editor-1',role:'editor'},{action:'editEAdditive',expected,data});
  assert.deepEqual(events.map(e=>[e.action,e.entity_id,e.status]),[['glossary.e_additive.edit','EAdditives:E100','intent'],['glossary.e_additive.edit','EAdditives:E100','committed']]);
  assert.ok(!JSON.stringify(events).includes('Куркумін'));
  assert.deepEqual(changedCell(writes,raw[0].indexOf('name_uk')),{stringValue:'Куркумін новий'});
  assert.ok(!writes.some(r=>[0,raw[0].indexOf('e_code')].includes(r.updateCells?.start.columnIndex)));
});
test('term and serving form writes map physical header keys rather than positional indexes',async()=>{
  const sheets=fullSheets();
  const expected=createGlossary(fixture()).get('1');
  const expectedForm=createGlossary(fixture()).servingForms[0],form=[...expectedForm];form[FORM_COLUMNS.indexOf('aliases_en')]='gel capsule';
  for(const key of Object.keys(sheets))sheets[key]=reverseRegistry(sheets[key]);
  const term=mockWriter(sheets);
  await term.writer({id:'editor-1',role:'editor'},{action:'edit',id:'1',expected,draft});
  assert.deepEqual(changedCell(term.writes,sheets.Terms[0].indexOf('name_en')),{stringValue:'cocoa'});
  assert.ok(!term.writes.some(r=>[0,sheets.Terms[0].indexOf('local_id')].includes(r.updateCells?.start.columnIndex)));
  const serving=mockWriter(sheets);
  await serving.writer({id:'editor-1',role:'editor'},{action:'editServingForm',expected:expectedForm,data:form});
  assert.deepEqual(changedCell(serving.writes,sheets.ServingForms[0].indexOf('aliases_en')),{stringValue:'gel capsule'});
  assert.ok(!serving.writes.some(r=>[0,sheets.ServingForms[0].indexOf('local_id'),sheets.ServingForms[0].indexOf('system_key')].includes(r.updateCells?.start.columnIndex)));
  const add=mockWriter(sheets);
  await add.writer({id:'editor-1',role:'editor'},{action:'add',draft});
  const cells=add.writes.find(r=>r.appendCells).appendCells.rows[0].values;
  assert.equal(cells[sheets.Terms[0].indexOf('local_id')].userEnteredValue.numberValue,3);
  assert.equal(cells[sheets.Terms[0].indexOf('name_en')].userEnteredValue.stringValue,'cocoa');
  assert.deepEqual(cells[0],{});
  assert.equal(term.events[1].action,'glossary.entry.edit');
  assert.equal(serving.events[1].action,'glossary.form.edit');
  assert.equal(add.events[1].entity_id,'Terms:3');
});
