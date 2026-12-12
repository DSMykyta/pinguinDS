/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — STAMP DEMO
 * ╠════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Зразок статичної марки.
 * ║ ЗАЛЕЖНОСТІ: Stamp.
 * ║ ПУБЛІЧНИЙ API: createStampDemo().
 * ║ ПРИНЦИП: Лише композиція готового механізму.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createStamp } from '../../ui/stamp/stamp.js';
import imageUrl from './photo-charm-fallback.svg';

export function createStampDemo() {
  const element = document.createElement('section');
  element.className = 'pg-tools-stamp-demo';
  const title = document.createElement('h3');
  title.textContent = 'Stamp — поштова марка';
  const stamp = createStamp({ label: 'Pinguin — демонстраційна марка' });
  const body = document.createElement('div');
  body.className = 'pg-tools-stamp-demo__body';
  const image = document.createElement('img');
  image.src = imageUrl;
  image.alt = 'Гірський пейзаж';
  const caption = document.createElement('strong');
  caption.textContent = 'PINGUIN';
  const note = document.createElement('small');
  note.textContent = 'Архів · 01';
  body.append(image, caption, note);
  stamp.content.append(body);
  element.append(title, stamp.element);
  return { element, destroy() { stamp.destroy(); element.remove(); } };
}
