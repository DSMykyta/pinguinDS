/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SCROLL FADE E2E
 * ╠════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка scroll, resize, DOM та cleanup.
 * ║ ЗАЛЕЖНОСТІ: Playwright, ScrollFade, /tools.
 * ║ ПУБЛІЧНИЙ API: Browser regression tests.
 * ║ ПРИНЦИП: Реальна прокрутка та зміна документа.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test('plain fade follows real scroll and content changes', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Ефекти', exact: true }).click();
  const frame = page.locator('.pg-tools-scroll-fade-demo__frame');
  const scroll = frame.locator('.pg-scrollbar');
  const heights = () => frame.evaluate(node => {
    const css = getComputedStyle(node);
    return ['top', 'bottom'].map(edge => parseFloat(css.getPropertyValue('--pg-scroll-fade-' + edge)));
  });
  await expect.poll(heights).toEqual([0, 76]);
  await scroll.evaluate(node => { node.scrollTop = 25; });
  await expect.poll(heights).toEqual([25, 76]);
  await scroll.evaluate(node => { node.scrollTop = node.scrollHeight; });
  await expect.poll(heights).toEqual([76, 0]);
  await scroll.evaluate(node => { node.firstElementChild.replaceChildren(); });
  await expect.poll(heights).toEqual([0, 0]);
  expect(await frame.evaluate(node => getComputedStyle(node, '::before').pointerEvents)).toBe('none');
});

test('contained editor shares fade state across visual and source modes', async ({ page }) => {
  await page.goto('/tools');
  const result = await page.evaluate(async () => {
    const { createRichTextEditor } = await import('/src/ui/rich-text-editor/rich-text-editor.js');
    const host = document.createElement('div');
    host.style.height = '400px';
    document.body.append(host);
    const editor = createRichTextEditor({ layout: 'contained', content: '<p>Рядок</p>'.repeat(100) });
    host.append(editor.element);
    const frame = editor.element.querySelector('.pg-rich-text-editor__main');
    const flush = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const read = () => ['top', 'bottom'].map(edge => parseFloat(frame.style.getPropertyValue('--pg-scroll-fade-' + edge)));
    await flush();
    editor.input.scrollTop = 0;
    await flush();
    const first = read();
    editor.input.scrollTop = 100;
    await flush();
    const middle = read();
    editor.setMode('html');
    editor.source.value = '';
    editor.source.dispatchEvent(new Event('input'));
    await flush();
    const empty = read();
    editor.destroy();
    const restored = !frame.hasAttribute('data-pg-scroll-fade');
    host.remove();
    return { first, middle, empty, restored };
  });
  expect(result).toEqual({ first: [0, 22], middle: [22, 22], empty: [0, 0], restored: true });
});

test('existing scrollport fades without wrapper and does not retain old overflow after filtering', async ({ page }) => {
  await page.goto('/tools');
  const result = await page.evaluate(async () => {
    const { mountScrollFade } = await import('/src/ui/scroll-fade/scroll-fade.js');
    const list = document.createElement('div');
    list.style.cssText = 'height:100px;width:220px;overflow:auto';
    const content = document.createElement('div');
    content.style.height = '600px';
    list.append(content);
    document.body.append(list);
    const fade = mountScrollFade(list, { scrollers: [list] });
    const flush = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    list.scrollTop = 400;
    await flush();
    const mid = parseFloat(list.style.getPropertyValue('--pg-scroll-fade-top'));
    content.style.height = '20px';
    await flush();
    await flush();
    const end = [list.scrollHeight, list.clientHeight, parseFloat(list.style.getPropertyValue('--pg-scroll-fade-bottom'))];
    fade.destroy();
    list.remove();
    return { mid, end };
  });
  expect(result.mid).toBe(50);
  expect(result.end).toEqual([100, 100, 0]);
});
