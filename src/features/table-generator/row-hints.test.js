/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE ROW HINTS TESTS                                                                         ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка маси, EAA, контексту та вимикачів.                                                    ║
 * ║ ЗАЛЕЖНОСТІ: Node test, Mass, Row Hints, Capabilities, Model, Magic Parser.                                   ║
 * ║ ПУБЛІЧНИЙ API: node --test.                                                                                  ║
 * ║ ПРИНЦИП: Тести похідних даних без DOM.                                                                       ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMassGrams, parseServingMassGrams } from './mass.js';
import { isEssentialAminoAcid } from './essential-amino-acids.js';
import { getTableRowHints } from './row-hints.js';
import { resolveTableCapabilities } from './capabilities.js';
import { createTableModel } from './model.js';
import { parseMagicSource } from './magic-parser.js';
import { assessSugarIngredients, getSugarClaim, hasIngredientText } from './sugar-claims.js';

test('SI mass, decimal comma and explicit serving total', () => {
  assert.equal(parseMassGrams('250 мг'), .25);
  assert.equal(parseMassGrams('1 000 мкг'), .001);
  assert.equal(parseMassGrams('1,5 г'), 1.5);
  assert.equal(parseMassGrams('0.05 kg'), 50);
  assert.equal(parseMassGrams('0 г'), 0);
  assert.equal(parseServingMassGrams('2 капсули (50 г)'), 50);
  for (const value of ['2 капсули', '50 мл', '1,250 г', '<5 г', '5–10 г', '5 г / 10 г', '5 IU', '0 г']) {
    assert.equal(parseServingMassGrams(value), null, value);
  }
});

test('exact EAA aliases, never substrings or group titles', () => {
  for (const name of ['Гістидин', 'Изолейцин', 'L-лейцин', 'lysine', 'Метіонін', 'Фенилаланин', 'Треонін', 'tryptophan', 'Валін']) {
    assert.equal(isEssentialAminoAcid(name), true, name);
  }
  for (const name of ['Гліцин', 'EAA SUPPORT', 'суміш лейцину', 'лейцинова суміш', 'isoleucine blend']) {
    assert.equal(isEssentialAminoAcid(name), false, name);
  }
});

test('uses template aliases and separate sugar quantities; recalculates sections', () => {
  const model = createTableModel();
  const head = model.getSnapshot().entries[0];
  model.updateEntry(head.id, { value: '50 г' });
  const add = (name, value) => model.addEntry({ name, value });
  const protein = add('Білки', '25 г');
  const sugar = add('- сахар', '250 мг');
  const addedSugar = add('Доданий цукор', '125 мг');
  const fat = add('насичені жири', '0 г');
  const calorie = add('Калорії', '25 ккал');
  const amino = add('L-leucine', '500 мг');
  const bad = add('Сіль', '51 г');
  model.addEntry({ kind: 'separator' });
  const withoutServing = add('Білок', '10 г');
  const otherServing = model.addEntry({ kind: 'header', name: 'Харчова цінність', value: '20 г' });
  const carbohydrate = add('Total carbohydrates', '10 г');
  const read = overrides => getTableRowHints(model.getSnapshot().entries, resolveTableCapabilities({ nutritionQualityHints: false, ...overrides }));
  let hints = read();
  assert.equal(hints.get(protein.id).massShare, '50%');
  for (const entry of [sugar, addedSugar, fat]) assert.equal(hints.has(entry.id), false);
  assert.equal(hints.get(amino.id).essential, true);
  assert.equal(hints.get(carbohydrate.id).massShare, '50%');
  for (const entry of [calorie, bad, withoutServing]) assert.equal(hints.has(entry.id), false);
  model.updateEntry(head.id, { value: '2 капсули' });
  model.updateEntry(otherServing.id, { value: '40 г' });
  hints = read();
  assert.equal(hints.has(protein.id), false);
  assert.equal(hints.get(amino.id).essential, true);
  assert.equal(hints.get(carbohydrate.id).massShare, '25%');
  assert.equal(read({ nutrientMassShare: false }).get(amino.id).essential, true);
  assert.equal(read({ essentialAminoAcidHints: false }).has(amino.id), false);
  assert.equal(read({ nutrientMassShare: false, essentialAminoAcidHints: false }).size, 0);
  model.updateEntry(carbohydrate.id, { layout: 'single' });
  assert.equal(read().has(carbohydrate.id), false);
});

test('Magic EAA uses the same optional owner without disabling vitamin forms', () => {
  const raw = 'L-leucine 2 мг\nVitamin A (as Retinyl Palmitate) 325 мкг';
  const active = parseMagicSource(raw, 'ua');
  const disabled = parseMagicSource(raw, 'ua', { essentialAminoAcidHints: false });
  assert.ok(active.rows.some(row => row.hints.includes('EAA')));
  assert.ok(!disabled.rows.some(row => row.hints.includes('EAA')));
  assert.ok(disabled.rows.some(row => row.hints.some(hint => hint.includes('пальмітат'))));
});

test('main quality badges are independent of rounded macros and amino badges', () => {
  const model = createTableModel();
  model.updateEntry(model.getSnapshot().entries[0].id, {value:'100 г'});
  const add = (name,value) => model.addEntry({name,value});
  const fat = add('Жири','2,6 г');
  const carb = add('Вуглеводи','20 г');
  const sugar = add('- цукор','250 мг');
  const protein = add('Білок','25,5 г');
  const salt = add('Сіль','100 мг');
  const fiber = add('- харчові волокна','6 г');
  const energy = add('Калорії','210 ккал');
  const vitamin = add('Вітамін C','80 мг');
  const amino = add('Лейцин','500 мг');
  const read = overrides => getTableRowHints(model.getSnapshot().entries, resolveTableCapabilities(overrides));
  const labels = (hints,row) => hints.get(row.id)?.checks.map(h => h.label) ?? [];
  let hints = read();
  assert.equal(hints.get(fat.id).massShare,'3%');
  assert.equal(hints.get(carb.id).massShare,'20%');
  assert.equal(hints.get(protein.id).massShare,'26%');
  assert.equal(hints.get(sugar.id).massShare,'');
  assert.ok(labels(hints,sugar).includes('Sugar Free'));
  assert.ok(labels(hints,fat).includes('Low Fat'));
  assert.ok(labels(hints,salt).includes('Very Low Salt'));
  assert.ok(labels(hints,fiber).includes('High Fiber'));
  assert.ok(labels(hints,protein).includes('High Protein'));
  assert.ok(labels(hints,vitamin).includes('100% NRV'));
  assert.equal(hints.get(amino.id).amino,'BCAA');
  assert.equal(read({nutritionQualityHints:false}).has(sugar.id),false);
  assert.equal(read({nutritionQualityHints:false}).get(protein.id).massShare,'26%');
  assert.equal(read({nutrientMassShare:false,essentialAminoAcidHints:false}).get(sugar.id).checks[0].label,'Sugar Free');
  const onlyP0=read({nutrientMassShare:false,essentialAminoAcidHints:false,nutritionQualityHints:false});
  assert.equal(onlyP0.size,1);
  assert.deepEqual(labels(onlyP0,vitamin),['P0 REVIEW']);
  model.updateEntry(sugar.id,{value:'3 г'});
  assert.ok(labels(read(),sugar).includes('Low Sugar'));
  model.updateEntry(sugar.id,{value:'30 г'});
  assert.ok(labels(read(),sugar).includes('Sugar Error'));
});

test('No Added Sugar is a conditional ingredient screen and respects explicit added sugar', () => {
  const model = createTableModel();
  model.updateEntry(model.getSnapshot().entries[0].id,{value:'100 г'});
  const sugar = model.addEntry({name:'Цукор',value:'8 г'});
  const added = model.addEntry({name:'Доданий цукор',value:'0 г'});
  const block = model.addTemplate('ingredients');
  const field = block.at(-1);
  const read = () => getTableRowHints(model.getSnapshot().entries,resolveTableCapabilities()).get(sugar.id)?.checks.map(h=>h.label) ?? [];
  model.updateEntry(field.id,{name:'Молочний білок, сукралоза'});
  assert.ok(read().includes('No Added Sugar'));
  model.updateEntry(added.id,{value:'1 г'});
  assert.ok(!read().includes('No Added Sugar'));
  model.updateEntry(added.id,{value:'0 г'});
  model.updateEntry(field.id,{name:'Молочний білок, декстроза'});
  assert.ok(!read().includes('No Added Sugar'));
});

test('sugar screen distinguishes additives and uncertain foods', () => {
  for (const value of ['Молочний білок, мальтитол, стевіоглікозиди, сорбіт', 'Milk powder, erythritol, sucralose', 'Сироватка молочна суха']) {
    assert.equal(assessSugarIngredients(value).state, 'eligible', value);
  }
  for (const value of ['пюре яблучне пастеризоване','яблучне пюре','apple purée','фруктова паста','родзинки','malt extract','ізомальтоолігосахариди','isomaltooligosaccharides','фруктоолігосахариди']) {
    assert.equal(assessSugarIngredients(value).state, 'review', value);
    assert.equal(hasIngredientText(value), true);
  }
  for (const value of ['декстроза','глюкозний сироп','мед','концентрат яблучного соку','sugar','lactose']) {
    assert.equal(assessSugarIngredients(value).state, 'blocked', value);
    assert.equal(hasIngredientText(value), true);
  }
  assert.equal(assessSugarIngredients('не зазначено').state, 'missing');
});

test('bar composition: fibre remains independent and ambiguous ingredients prevent No Added Sugar', () => {
  const model = createTableModel();
  model.updateEntry(model.getSnapshot().entries[0].id,{value:'50 г'});
  const carb = model.addEntry({name:'Вуглеводи',value:'4,84 г'});
  const sugar = model.addEntry({name:'- цукор',value:'4 г'});
  const fiber = model.addEntry({name:'Харчові волокна',value:'10,69 г'});
  const block = model.addTemplate('ingredients');
  model.updateEntry(block.at(-1).id,{name:'Суміш молочних білків (концентрат сироваткового білка, концентрат молочного білка) – 25%, глазур кондитерська з підсолоджувачами (жир кокосовий, полідекстроза, сироватка молочна суха, підсолоджувачі мальтитол, стевіоглікозиди, молоко сухе -порошок зі зниженим вмістом жиру 10–12%, емульгатор соєвий лецитин) 24%, харчові волокна ізомальтоолігосахариди, вологовмісні агенти (гліцерин, сорбіт), жир кокосовий, пюре яблучне пастеризоване, ароматизатори, барвники, алкалізований (для шоколадних смаків), хрусткі кульки (рисове борошно, какао-порошок, сіль), антиоксидант токоферолу ацетат, регулятор кислотності – лимонна кислота, сіль кухонна.'});
  const read = () => getTableRowHints(model.getSnapshot().entries,resolveTableCapabilities());
  assert.deepEqual(read().get(sugar.id).checks.map(h=>h.label),['Sugar Check']);
  assert.equal(read().get(sugar.id).checks[0].tone,'warning');
  assert.equal(read().get(fiber.id).checks[0].label,'High Fiber');
  assert.ok(!read().get(carb.id).checks.some(h=>h.label==='Carb Error'));
  model.updateEntry(sugar.id,{value:'2 г'});
  assert.deepEqual(read().get(sugar.id).checks.map(h=>h.label),['Low Sugar','Sugar Check']);
  model.updateEntry(block.at(-1).id,{name:'Молочний білок, мальтитол, сорбіт'});
  assert.deepEqual(read().get(sugar.id).checks.map(h=>h.label),['No Added Sugar']);
});

test('sugar thresholds and impossible quantities', () => {
  const basis = {type:'mass',n:100};
  const liquid = {type:'volume',n:100};
  const ingredients = [{text:'Молочний білок, яблучне пюре'}];
  const read = (grams,b= basis,extra={}) => getSugarClaim({basis:b,grams,ingredientBlocks:ingredients,...extra});
  assert.equal(read(.5),'Sugar Free');
  assert.equal(read(.5001),'Low Sugar');
  assert.equal(read(5),'Low Sugar');
  assert.equal(read(5.0001),null);
  assert.equal(read(2.5,liquid),'Low Sugar');
  assert.equal(read(2.5001,liquid),null);
  assert.equal(read(101),null);
  assert.equal(read(.2,basis,{addedSugarDeclared:true,addedSugar:2}),null);
});
