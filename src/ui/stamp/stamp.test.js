/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — STAMP TEST
 * ╠════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка перфорованої геометрії.
 * ║ ЗАЛЕЖНОСТІ: Node test, Stamp.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Чиста функція без DOM.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getStampClipPath } from './stamp.js';
test('stamp contains four perforated edges and closes the perimeter', () => {
  const path = getStampClipPath();
  assert.equal(path.slice(8, -1).split(', ').length, 217);
  for (const point of ['4.167% 2.400%', '97.600% 3.333%', '95.833% 97.600%', '2.400% 96.667%']) assert.ok(path.includes(point));
  assert.ok(path.endsWith('0.000% 0.000%)'));
  assert.equal(getStampClipPath({horizontalPerforations:0,verticalPerforations:0}).slice(8,-1).split(', ').length,65);
  assert.throws(() => getStampClipPath({perforationDepth:NaN}), TypeError);
});
