/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PRODUCT SAFETY TESTS                                        ║
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Регресії внутрішнього P0.                                      ║
 * ║ ЗАЛЕЖНОСТІ: Node test, Claim Rules, Table Export.                           ║
 * ║ ПУБЛІЧНИЙ API: node --test tests/product-safety.test.js                     ║
 * ║ ПРИНЦИП: Синтетичні дані, без реального запису Sheets.                      ║
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {scanProductSafety,getSafetyIssue,scanSafetyWithClaims,safetyRows,safetyVisibleText} from '../src/core/product-safety.js';
import {parseClaimRules} from '../src/core/claim-rules.js';
import {getTableResult} from '../src/features/table-generator/export.js';
import {getTableRowHints} from '../src/features/table-generator/row-hints.js';
import {getCopyIssue} from '../src/features/table-generator/copy-result.js';
const level=text=>getSafetyIssue(text)?.level;
const row=(name,value='',id='a',kind='data')=>({id,name,value,kind,layout:'two',isTemplate:false,bold:false,italic:false});
test('all direct substances and restricted forms take priority in UA/RU/EN',()=>{
  for(const term of ['Йохімбе','Pausinystalia yohimbe','ефедрин','Ephedra','алое-емодин','эмодин','Danthron','Aloe hydroxyanthracene derivatives','екстракт бучу','Agathosma betulina extract','амегдалін','амиґдалин'.replace('ґ','г'),'amygdalin','чистотел','Chelidonium majus','DHEA','прастерон','dehydroepiandrosterone']){
    assert.equal(level('Склад: '+term),'prohibited',term);
  }
  assert.equal(level('DHA omega 3'),undefined);
  assert.equal(level('без DHEA'),'review');
  assert.equal(level('не містить амігдаліну'),'review');
  assert.equal(level('DHEA-S'),'review');
  assert.equal(level('7-keto-DHEA'),'review');
  assert.equal(level('Buchu leaf'),undefined);
  assert.equal(level('Aloe vera'),'review');
});
test('explicit daily and single dose limits; no arbitrary assumption per serving',()=>{
  assert.equal(level('Vitamin D3 5000 IU per day'),'prohibited');
  assert.equal(level('Vitamin D3 4000 IU per day'),undefined);
  assert.equal(level('Вітамін В6 13 мг на добу'),'prohibited');
  assert.equal(level('Кофеїн 250 мг за раз'),'prohibited');
  assert.equal(level('Кофеїн 400 мг на добу'),undefined);
  assert.equal(level('Кофеїн 450 мг на добу'),'prohibited');
  assert.equal(level('Monacolin K 3 mg per day'),'prohibited');
  assert.equal(level('Monacolin K 2.9 mg per day'),undefined);
  assert.equal(level('Гіалуронова кислота 180 мг на добу'),'review');
  assert.equal(level('Вітамін C 1100 мг'),'review');
  assert.equal(level('Вітамін C 80 мг'),undefined);
  assert.ok(scanProductSafety('Vitamin C 80 mg').some(h=>h.level==='review'));
  assert.equal(level('DHEA safety test'), 'prohibited');
});
test('P0 cannot be shadowed by a Sheets claim or removed by optional quality settings',()=>{
  const rules=parseClaimRules([['rule_id','level','kind','language','pattern','exclude','reason','source_url','source_ref','enabled'],['claim','review','phrase','en','DHEA','','Remote claim','','',true]]);
  const hits=scanSafetyWithClaims('DHEA',rules);
  assert.equal(hits.length,1);assert.match(hits[0].ruleId,/^P0-/);
  const entries=[row('Харчова цінність','1 капсула','header','header'),row('DHEA','5 мг','bad')];
  const result=getTableResult({entries,language:'ua'},{nutritionQualityGuard:false,nutritionQualityHints:false});
  assert.ok(result.errors.some(e=>e.code==='product-safety-p0'));
  for(const mode of ['html','br'])assert.match(getCopyIssue(result,mode).message,/P0 BLOCK/);
  assert.equal(getTableRowHints(entries,{nutritionQualityHints:false}).get('bad').checks[0].tone,'danger');
  const clean=entries.map(e=>e.id==='bad'?row('Білок','5 мг','bad'):e);
  assert.equal(getTableResult({entries:clean,language:'ua'},{nutritionQualityGuard:false}).errors.some(e=>e.code==='product-safety-p0'),false);
});
test('structured rows retain identity and daily basis without treating container amount as a daily dose',()=>{
  const entries=[row('Добова доза','','h','heading'),row('Вітамін D3 (холекальциферол)','5000 МО','bad')];
  assert.ok(safetyRows(entries).get('bad').some(h=>h.level==='prohibited'));
  const unknown=[row('Харчова цінність','1 капсула','h','header'),row('Вітамін D3','5000 МО','bad')];
  assert.ok(safetyRows(unknown).get('bad').some(h=>h.level==='review'&&h.blocking));
});
test('server checks visible markup, including encoded characters and inline formatting',()=>{
  assert.equal(level(safetyVisibleText('<p>D<strong>H</strong>EA</p>')),'prohibited');
  assert.equal(level(safetyVisibleText('<p>&#68;HEA</p>')),'prohibited');
  assert.equal(level(safetyVisibleText('<a href="/DHEA">Білок</a>')) ,undefined);
});
