/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SCROLL FADE DEMO
 * ╠════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Демонстрація градієнтних країв.
 * ║ ЗАЛЕЖНОСТІ: ScrollFade, Scrollbar.
 * ║ ПУБЛІЧНИЙ API: createScrollFadeDemo().
 * ║ ПРИНЦИП: Демо компонує спільний шарм.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { mountScrollFade } from '../../ui/scroll-fade/scroll-fade.js';

export function createScrollFadeDemo() {
  const element = document.createElement('section');
  element.className = 'pg-tools-scroll-fade-demo';
  const heading = document.createElement('h3');
  heading.textContent = 'Scroll Fade — градієнтні краї';
  const frame = document.createElement('div');
  frame.className = 'pg-tools-scroll-fade-demo__frame';
  const scroller = document.createElement('div');
  scroller.className = 'pg-tools-scroll-fade-demo__scroll pg-scrollbar';
  scroller.tabIndex = 0;
  scroller.setAttribute('role', 'region');
  scroller.setAttribute('aria-label', 'Демонстраційний список Scroll Fade');
  const list = document.createElement('ol');
  for (let i = 1; i <= 24; i++) {
    const item = document.createElement('li');
    item.textContent = 'Елемент ' + i;
    list.append(item);
  }
  scroller.append(list);
  frame.append(scroller);
  element.append(heading, frame);
  const fade = mountScrollFade(frame, { scrollers: [scroller] });
  return { element, destroy() { fade.destroy(); element.remove(); } };
}
