/**
 * ╔ PINGUIN NEXT — ACCESS POLICY TESTS
 * ╠ ПРИЗНАЧЕННЯ: Перевіряє рольові дозволи й URL Google Sheets.
 * ║ ЗАЛЕЖНОСТІ: Node test, access-policy.
 * ║ ПУБЛІЧНИЙ API: npm test.
 * ║ ПРИНЦИП: Viewer без мутацій і переходів до Google Sheets.
 * ╚
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {accessForRole,canMutate,canOpenSource} from './access-policy.js';
test('viewer cannot mutate or navigate to Google Sheets; other source links remain available',()=>{
  const viewer=accessForRole('viewer');
  assert.equal(viewer.readOnly,true);
  assert.equal(canMutate('viewer'),false);
  assert.equal(canMutate('admin'),true);
  assert.equal(canMutate('editor'),true);
  for(const url of ['https://docs.google.com/spreadsheets/d/abc/edit','https://docs.google.com/a/example.com/spreadsheets/d/abc','https://sheets.google.com/','https://sheets.googleapis.com/v4/spreadsheets/a','https://docs.google.com/%73preadsheets/d/a']){
    assert.equal(canOpenSource(url,viewer),false);
    assert.equal(canOpenSource(url,accessForRole('editor')),true);
  }
  assert.equal(canOpenSource('https://docs.google.com/document/d/abc/edit',viewer),true);
  assert.equal(canOpenSource('https://example.com/',viewer),true);
});
