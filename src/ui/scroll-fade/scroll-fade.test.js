/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SCROLL FADE TEST
 * ╠════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Розрахунок країв і обмежень.
 * ║ ЗАЛЕЖНОСТІ: Node test, ScrollFade.
 * ║ ПУБЛІЧНИЙ API: node --test.
 * ║ ПРИНЦИП: Чиста геометрія, незалежна від DOM.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getScrollFadeHeights } from './scroll-fade.js';

test('fade follows distance from both ends and clamps overscroll', () => {
  const read = scrollTop => getScrollFadeHeights({ scrollTop, scrollHeight: 500, clientHeight: 200 });
  assert.deepEqual(read(-12), { top: 0, bottom: 76 });
  assert.deepEqual(read(20), { top: 20, bottom: 76 });
  assert.deepEqual(read(150), { top: 76, bottom: 76 });
  assert.deepEqual(read(280), { top: 76, bottom: 20 });
  assert.deepEqual(read(400), { top: 76, bottom: 0 });
  assert.deepEqual(getScrollFadeHeights({ scrollTop: 0, scrollHeight: 100, clientHeight: 100 }), { top: 0, bottom: 0 });
  assert.deepEqual(getScrollFadeHeights({ scrollTop: 50, scrollHeight: 200, clientHeight: 40 }), { top: 20, bottom: 20 });
});
