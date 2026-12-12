/**
 * ╔═════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — E2E RICH TEXT EDITOR                                                                 ║
 * ╠═════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: E2E: перевіряє rich text editor у браузері через Playwright.                           ║
 * ║ ЗАЛЕЖНОСТІ: @playwright/test                                                                        ║
 * ║ ПУБЛІЧНИЙ API: npx playwright test tests/e2e/rich-text-editor.spec.js.                              ║
 * ║ ПРИНЦИП: Перевіряє спостережувану поведінку; production-компоненти не змінюються.                   ║
 * ╚═════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Тексти' }).click();
});

function getEditor(page) {
  const root = page.locator('#pg-tools-panel-texts .pg-rich-text-editor');
  return {
    root,
    visual: root.getByRole('textbox', { name: 'Редактор тексту' }),
    code: root.getByRole('textbox', { name: 'HTML-код тексту' }),
    editorMode: root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label').nth(0),
    htmlMode: root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label').nth(1),
  };
}

test('one working surface switches from WYSIWYG to editable HTML and back', async ({ page }) => {
  const { root, visual, code, editorMode, htmlMode } = getEditor(page);
  await expect(visual).toBeVisible();
  await expect(code).toBeHidden();
  await expect(root.locator('.pg-rich-text-editor__mirror')).toHaveCount(0);
  await root.locator('[data-pg-action="toggle-formatting"]').click();
  await expect(root.getByRole('radio',{name:'Редактор',exact:true})).toBeChecked();
  await htmlMode.click();
  await expect(visual).toBeHidden();
  await expect(code).toBeVisible();
  await expect(code).toBeEditable();
  await expect(code).toBeFocused();
  await expect(code).toHaveValue(/<h2>Опис товару<\/h2>/);
  await expect(root.locator('[data-pg-action="bold"]')).toBeDisabled();
  await expect(root.locator('[data-pg-action="toggle-formatting"]')).toBeHidden();
  await expect(root.locator('.pg-rich-text-editor__toolbar')).toBeHidden();
  await code.fill('<h1>Новий заголовок</h1><p>Опис <strong>оновлено</strong></p>');
  await editorMode.click();
  // Tooltip intentionally removes native title attributes on first hover.
  // Never use [title] as an interaction hook: label text and radio identity persist.
  await expect(root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label')).toHaveCount(2);
  await expect(code).toBeHidden();
  await expect(visual).toBeVisible();
  await expect(visual.locator('h1')).toHaveText('Новий заголовок');
  await expect(visual.locator('strong')).toHaveText('оновлено');
  await root.locator('[data-pg-action="toggle-formatting"]').click();
  await expect(root.getByRole('button', { name: /Жирний/ })).toBeEnabled();
  await htmlMode.click();
  await expect(code).toHaveValue('<h1>Новий заголовок</h1><p>Опис <strong>оновлено</strong></p>');
});

test('edits in source mode stay raw while typing, but export and commit are sanitized', async ({ page }) => {
  const { root, visual, code, editorMode, htmlMode } = getEditor(page);
  await htmlMode.click();
  const risky = '<p>Текст<img src=x onerror="alert(1)"><a href="javascript:alert(1)">link</a><script>alert(2)</script></p>';
  await code.fill(risky);
  await expect(code).toHaveValue(risky);
  const sanitized = await root.evaluate(async element => {
    const { createRichTextEditor } = await import('/src/ui/rich-text-editor/rich-text-editor.js');
    const instance = createRichTextEditor({ content: '<p></p>', toolbar: false, stats: false });
    element.after(instance.element);
    instance.setMode('html');
    instance.source.value = '<p><img src=x onerror="alert(1)"><script>alert(2)</script>текст</p>';
    const output = instance.getHTML();
    instance.destroy();
    return output;
  });
  expect(sanitized).not.toMatch(/<img|<script|onerror/);
  await editorMode.click();
  await expect(visual).toContainText('Текст');
  await expect(visual.locator('img, script')).toHaveCount(0);
  await expect(root.locator('.pg-rich-text-editor__notice')).toBeVisible();
  await htmlMode.click();
  await expect(code).not.toHaveValue(/onerror|javascript:|<script/);
});

test('HTML changes are undoable after returning to editor; WYSIWYG formatting works', async ({ page }) => {
  const { root, visual, code, editorMode, htmlMode } = getEditor(page);
  await htmlMode.click();
  await code.fill('<p>Нова версія</p>');
  await editorMode.click();
  await expect(visual).toContainText('Нова версія');
  await root.locator('[data-pg-action="toggle-formatting"]').click();
  await root.getByRole('button', { name: /Скасувати/ }).click();
  await expect(visual).toContainText('Опис товару');
  await root.getByRole('button', { name: /Повторити/ }).click();
  await expect(visual).toContainText('Нова версія');
  await visual.evaluate(node => {
    const text = node.querySelector('p').firstChild;
    const selection = node.ownerDocument.getSelection();
    const range = node.ownerDocument.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 4);
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await root.getByRole('button', { name: /Жирний/ }).click();
  await expect(visual.locator('strong')).toContainText('Нова');
  await htmlMode.click();
  await expect(code).toHaveValue(/<strong>Нова<\/strong>/);
});

test('HTML is optional, source and visual honor readonly, instances are isolated', async ({ page }) => {
  const { visual, code, editorMode, htmlMode } = getEditor(page);
  await expect(visual).toBeVisible();
  const result = await page.evaluate(async () => {
    const { createRichTextEditor } = await import('/src/ui/rich-text-editor/rich-text-editor.js');
    const first = createRichTextEditor({ content: '<p>Перший</p>', toolbar: false, stats: false });
    const second = createRichTextEditor({ content: '<p>Другий</p>', toolbar: false, code: false, stats: false });
    document.body.append(first.element, second.element);
    first.setMode('html');
    first.source.value = '<p>Змінено</p>';
    first.source.dispatchEvent(new Event('input', { bubbles: true }));
    const values = [first.getHTML(), second.getHTML()];
    first.setEditable(false);
    const readonly = first.source.readOnly;
    first.destroy();
    const alive = second.element.isConnected;
    const noSwitch = second.element.querySelectorAll('.pg-rich-text-editor__mode-switch').length === 0;
    second.destroy();
    return { values, readonly, alive, noSwitch };
  });
  expect(result).toEqual({ values: ['<p>Змінено</p>', '<p>Другий</p>'], readonly: true, alive: true, noSwitch: true });
  await htmlMode.click();
  await expect(code).toBeEditable();
  await editorMode.click();
  await expect(visual).toBeVisible();
});

test('editor and source use same full-width workspace on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { root, visual, code, htmlMode } = getEditor(page);
  await expect(visual).toBeVisible();
  await htmlMode.click();
  await expect(code).toBeVisible();
  const dimensions = await root.evaluate(node => {
    const root = node.getBoundingClientRect();
    const source = node.querySelector('.pg-rich-text-editor__source').getBoundingClientRect();
    return {
      root: root.width,
      window: document.documentElement.clientWidth,
      source: source.width,
    };
  });
  expect(dimensions.root).toBeLessThanOrEqual(dimensions.window);
  expect(dimensions.source).toBeLessThanOrEqual(dimensions.root);
});

test('both editor modes fill the same still frame and scroll only their own document', async ({ page }) => {
  const { root, visual, code, editorMode, htmlMode } = getEditor(page);
  const measure = () => root.evaluate(node => {
    const panel = node.closest('.pg-tabs__panel');
    const main = node.querySelector('.pg-rich-text-editor__main');
    const header = node.querySelector('.pg-rich-text-editor__header');
    const stats = node.querySelector('.pg-rich-text-editor__stats');
    const input = node.dataset.pgMode === 'html'
      ? node.querySelector('.pg-rich-text-editor__source')
      : node.querySelector('.pg-rich-text-editor__input');
    const rect = element => element.getBoundingClientRect();
    return {
      panelScroll: panel.scrollTop,
      panelOverflow: getComputedStyle(panel).overflowY,
      mainHeight: rect(main).height,
      panelHeight: rect(panel).height,
      editorHeight: rect(input).height,
      docHeight: input.scrollHeight,
      headerTop: rect(header).top,
      statsBottom: rect(stats).bottom,
      scrollTop: input.scrollTop,
      overflow: getComputedStyle(input).overflowY,
      resize: getComputedStyle(node.querySelector('.pg-rich-text-editor__source')).resize,
    };
  });
  const initial = await measure();
  expect(initial.panelOverflow).toBe('hidden');
  expect(initial.mainHeight).toBeCloseTo(initial.panelHeight, 0);
  await visual.evaluate(node => {
    node.insertAdjacentHTML('beforeend', '<p>Великий документ для перевірки внутрішнього прокручування.</p>'.repeat(100));
  });
  const visualLong = await measure();
  expect(visualLong.editorHeight).toBeCloseTo(initial.editorHeight, 0);
  expect(visualLong.docHeight).toBeGreaterThan(visualLong.editorHeight);
  await visual.evaluate(node => { node.scrollTop = 220; });
  const visualScrolled = await measure();
  expect(visualScrolled.scrollTop).toBeGreaterThan(0);
  expect(visualScrolled.panelScroll).toBe(0);
  expect(visualScrolled.headerTop).toBeCloseTo(initial.headerTop, 0);
  expect(visualScrolled.statsBottom).toBeCloseTo(initial.statsBottom, 0);

  await htmlMode.click();
  const codeStart = await measure();
  expect(codeStart.editorHeight).toBeCloseTo(initial.editorHeight, 0);
  expect(codeStart.resize).toBe('none');
  expect(codeStart.overflow).toBe('auto');
  const longHTML = Array.from({ length: 90 }, (_, i) => '<p>Рядок ' + i + '</p>').join('\n');
  await code.fill(longHTML);
  await code.evaluate(node => { node.scrollTop = 250; });
  const codeLong = await measure();
  expect(codeLong.docHeight).toBeGreaterThan(codeLong.editorHeight);
  expect(codeLong.scrollTop).toBeGreaterThan(0);
  expect(codeLong.editorHeight).toBeCloseTo(initial.editorHeight, 0);
  expect(codeLong.mainHeight).toBeCloseTo(initial.mainHeight, 0);
  expect(codeLong.panelScroll).toBe(0);
  expect(codeLong.headerTop).toBeCloseTo(initial.headerTop, 0);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await measure();
  expect(mobile.mainHeight).toBeCloseTo(mobile.panelHeight, 0);
  expect(mobile.docHeight).toBeGreaterThan(mobile.editorHeight);
  await editorMode.click();
  expect((await measure()).panelScroll).toBe(0);
});

test('stats count the same visible words and characters in HTML and WYSIWYG', async ({ page }) => {
  const { root, visual, code, editorMode, htmlMode } = getEditor(page);
  const stats = root.locator('.pg-rich-text-editor__stats');
  const html = '<h2>Заголовок</h2><p>Перше <strong>жирне</strong> слово.</p><ul><li>Другий</li><li>Третій</li></ul>';

  await htmlMode.click();
  await code.fill(html);
  const htmlStats = await stats.textContent();
  const normalized = await page.evaluate(async () => {
    const { getEditorDocumentText, getEditorTextStats } = await import('/src/ui/rich-text-editor/stats.js');
    const holder = document.createElement('div');
    holder.innerHTML = '<h2>Заголовок</h2><p>Перше <strong>жирне</strong> слово.</p><ul><li>Другий</li><li>Третій</li></ul>';
    const text = getEditorDocumentText(holder);
    return { text, ...getEditorTextStats(text) };
  });
  expect(normalized.text).toBe('Заголовок\nПерше жирне слово.\nДругий\nТретій');
  expect(normalized.words).toBe(6);
  expect(htmlStats).toBe(normalized.characters + ' символів · ' + normalized.words + ' слів');

  await editorMode.click();
  await expect(visual.locator('strong')).toContainText('жирне');
  await expect(stats).toHaveText(htmlStats);
  await htmlMode.click();
  await expect(stats).toHaveText(htmlStats);

  // Unsaved HTML stays a draft but its meaningful text is counted immediately.
  await code.fill('<p>Новий абзац</p><p>Два слова</p>');
  const draftCount = await stats.textContent();
  await editorMode.click();
  await expect(stats).toHaveText(draftCount);
});

test('the bottom stats glass softens the top edge and stays put when the document scrolls', async ({ page }) => {
  const { root, visual, code, htmlMode } = getEditor(page);
  const read = () => root.evaluate(node => {
    const footer = node.querySelector('.pg-rich-text-editor__stats-host');
    const panel = node.closest('.pg-tabs__panel');
    const glass = getComputedStyle(footer, '::before');
    const rect = footer.getBoundingClientRect();
    return {
      top: rect.top,
      bottom: rect.bottom,
      backdrop: glass.backdropFilter,
      mask: glass.backgroundImage,
      tint: glass.backgroundColor,
      panelScroll: panel.scrollTop,
    };
  });
  const first = await read();
  expect(first.backdrop).toBe('none');
  expect(first.mask).toContain('linear-gradient(');
  expect(first.mask).toMatch(/transparent|rgba\(0, 0, 0, 0\)/);

  await visual.evaluate(node => {
    node.insertAdjacentHTML('beforeend', '<p>Прокручування під нижнім склом</p>'.repeat(80));
    node.scrollTop = 400;
  });
  const after = await read();
  expect(after.top).toBeCloseTo(first.top, 0);
  expect(after.bottom).toBeCloseTo(first.bottom, 0);
  expect(after.panelScroll).toBe(0);
  await htmlMode.click();
  await code.fill('<p>Темний режим скляного підвалу</p>');
  const darkGlass = await read();
  expect(darkGlass.backdrop).toBe('none');
  expect(darkGlass.mask).toContain('linear-gradient(');
  expect(darkGlass.top).toBeCloseTo(first.top, 0);
});

test('floating formatting toolbar has no clipped corner shadow', async ({ page }) => {
  const { root } = getEditor(page);
  await root.locator('[data-pg-action="toggle-formatting"]').click();
  const toolbar = root.getByRole('toolbar', { name: 'Форматування тексту' });
  await expect(toolbar).toBeVisible();
  await expect(toolbar).toHaveCSS('box-shadow', 'none');
  await expect(toolbar).toHaveAttribute('data-pg-variant', 'floating');
});

test('plain WYSIWYG typing and keyboard undo remain available', async ({ page }) => {
  const { visual, htmlMode, code } = getEditor(page);
  await visual.click();
  await visual.press('ControlOrMeta+End');
  await visual.press('End');
  await visual.pressSequentially(' Тест');
  await expect(visual).toContainText('Тест');
  await visual.press('ControlOrMeta+z');
  await expect(visual).not.toContainText('Тест');
  await htmlMode.click();
  await expect(code).not.toHaveValue(/ Тест/);
});

test('rich HTML paste uses allowlist without executing content', async ({ page }) => {
  const { visual, htmlMode, code } = getEditor(page);
  await visual.click();
  const result = await visual.evaluate(element => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/html', '<strong>Вставлено</strong><img src=x onerror="alert(1)"><script>alert(2)</script>');
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    return element.innerHTML;
  });
  expect(result).toContain('<strong>Вставлено</strong>');
  expect(result).not.toMatch(/onerror|<script|<img/);
  await htmlMode.click();
  await expect(code).toHaveValue(/<strong>Вставлено<\/strong>/);
});


test('HTML source pasted as plain text becomes formatted WYSIWYG', async ({ page }) => {
  const { visual, htmlMode, code } = getEditor(page);
  const html = '<p><strong>Sport Magnesium</strong> — опис</p>\n<h3>Особливості</h3>\n<ul><li>Магній</li><li>Цинк</li></ul>';
  await visual.evaluate((element, plain) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', plain);
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  }, html);
  await expect(visual.locator('strong')).toContainText('Sport Magnesium');
  await expect(visual.locator('h3')).toHaveText('Особливості');
  await expect(visual.locator('li')).toHaveCount(2);
  await expect(visual).not.toContainText('<p>');
  await htmlMode.click();
  await expect(code).toHaveValue(/<strong>Sport Magnesium<\/strong>/);
});

test('code wrapper rich clipboard renders HTML and unsafe markup is removed', async ({ page }) => {
  const { visual } = getEditor(page);
  await visual.evaluate(element => {
    const selection = document.getSelection();
    const range = document.createRange();
    range.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(range);
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', '<p><strong>Вставлено</strong><img src=x onerror="alert(1)"><script>alert(2)</script></p>');
    clipboardData.setData('text/html', '<pre><code>&lt;p&gt;&lt;strong&gt;Вставлено&lt;/strong&gt;&lt;img src=x onerror="alert(1)"&gt;&lt;script&gt;alert(2)&lt;/script&gt;&lt;/p&gt;</code></pre>');
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  await expect(visual.locator('strong')).toContainText('Вставлено');
  await expect(visual.locator('img,script')).toHaveCount(0);
  await expect(visual).not.toContainText('alert(2)');
  await visual.press('ControlOrMeta+z');
  await expect(visual).not.toContainText('Вставлено');
});

test('plain text with incomplete HTML stays literal in visual mode', async ({ page }) => {
  const { visual } = getEditor(page);
  await visual.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'Ціна < 10; незакритий <strong> тег');
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  await expect(visual).toContainText('незакритий <strong> тег');
});

test('icon switch and expandable formatting share one outer border', async ({ page }) => {
  const { root, visual, code, htmlMode } = getEditor(page);
  const trigger = root.locator('[data-pg-action="toggle-formatting"]');
  const toolbar = root.getByRole('toolbar', { name: 'Форматування тексту' });

  await expect(root.locator('.pg-rich-text-editor__mode-switch svg')).toHaveCount(2);
  await expect(trigger.locator('svg')).toHaveCount(1);
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(root.locator('.pg-rich-text-editor__toolbar')).toBeHidden();
  await expect(root.locator('.pg-rich-text-editor__header')).toHaveCSS('border-bottom-width', '0px');
  await expect(root.locator('.pg-rich-text-editor__main')).toHaveCSS('border-top-width', '1px');
  await expect(root.locator('.pg-rich-text-editor__stats')).toBeVisible();

  const collapsedArrow = await trigger.boundingBox();
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(toolbar).toBeVisible();
  const expandedArrow = await trigger.boundingBox();
  expect(expandedArrow.x).toBeCloseTo(collapsedArrow.x, 1);
  const order = await root.locator('.pg-rich-text-editor__header').evaluate(header =>
    [...header.children].map(child => child.className));
  expect(order).toEqual([
    'pg-rich-text-editor__mode-host',
    'pg-rich-text-editor__toolbar-toggle-host',
    'pg-rich-text-editor__tools-host',
    'pg-rich-text-editor__header-note',
  ]);
  await expect(toolbar.locator('button.pg-mini-button')).toHaveCount(12);
  await expect(toolbar.locator('button svg')).toHaveCount(12);
  await htmlMode.click();
  await expect(code).toBeVisible();
  await expect(trigger).toBeHidden();
  await expect(toolbar).toBeHidden();
  await expect(root.locator('[data-pg-action="bold"]')).toBeDisabled();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(visual).toBeHidden();
  await expect(root.locator('.pg-rich-text-editor__stats')).toBeVisible();
});

test('compact expanded toolbar fits the editor on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { root } = getEditor(page);
  await root.locator('[data-pg-action="toggle-formatting"]').click();
  await expect(root.getByRole('toolbar', { name: 'Форматування тексту' })).toBeVisible();
  const widths = await root.evaluate(node => {
    const editor = node.getBoundingClientRect();
    const header = node.querySelector('.pg-rich-text-editor__header').getBoundingClientRect();
    return { editor: editor.width, header: header.width, viewport: document.documentElement.clientWidth };
  });
  expect(widths.editor).toBeLessThanOrEqual(widths.viewport);
  expect(widths.header).toBeLessThanOrEqual(widths.editor);
  const layout = await root.evaluate(node => {
    const bounds = selector => node.querySelector(selector).getBoundingClientRect();
    const mode = bounds('.pg-rich-text-editor__mode-host');
    const tools = bounds('.pg-rich-text-editor__tools-host');
    const arrow = bounds('.pg-rich-text-editor__toolbar-toggle-host');
    return { modeRight: mode.right, arrowLeft: arrow.left, arrowRight: arrow.right,
      toolsLeft: tools.left, sameRow: Math.abs((tools.top + tools.bottom) / 2 - (arrow.top + arrow.bottom) / 2) < 2 };
  });
  expect(layout.modeRight).toBeLessThanOrEqual(layout.arrowLeft);
  expect(layout.arrowRight).toBeLessThanOrEqual(layout.toolsLeft);
  expect(layout.sameRow).toBe(true);
});

test('toolbar arrows navigate one enabled action group', async ({ page }) => {
  const { root } = getEditor(page);
  await root.locator('[data-pg-action="toggle-formatting"]').click();
  const bold = root.locator('[data-pg-action="bold"]');
  const italic = root.locator('[data-pg-action="italic"]');
  await bold.focus();
  await bold.press('ArrowRight');
  await expect(italic).toBeFocused();
  await italic.press('Home');
  await expect(bold).toBeFocused();
});

test('Material floating toolbar and filled slider retain one field outline without focus recolor', async ({ page }) => {
  const { root, visual, htmlMode } = getEditor(page);
  const main = root.locator('.pg-rich-text-editor__main');
  const trigger = root.locator('[data-pg-action="toggle-formatting"]');
  const mode = root.locator('.pg-rich-text-editor__mode-switch');
  const idleBorder = await main.evaluate(node => getComputedStyle(node).borderColor);

  await visual.focus();
  await expect(main).toHaveCSS('border-color', idleBorder);
  await expect(mode).toHaveAttribute('data-pg-variant', 'filled');
  await expect(trigger).toHaveAttribute('data-pg-disclosure', 'true');
  const animation = await trigger.locator('svg').evaluate(icon => getComputedStyle(icon).transitionDuration);
  expect(animation).not.toBe('0s');

  await trigger.click();
  const toolbar = root.getByRole('toolbar', { name: 'Форматування тексту' });
  await expect(toolbar).toBeVisible();
  await expect(toolbar).toHaveClass(/pg-toolbar/);
  await expect(toolbar).toHaveAttribute('data-pg-variant', 'floating');
  await expect(toolbar).toHaveAttribute('data-pg-density', 'compact');
  await expect(toolbar).toHaveCSS('border-radius', /.+/);
  await htmlMode.click();
  await expect(main).not.toHaveCSS('border-color', idleBorder);
  await expect(main).toHaveCSS('background-color', 'rgb(30, 32, 37)');
  await expect(root.locator('.pg-rich-text-editor__source')).toHaveCSS('font-family', /monospace/);
  await expect(trigger).toBeHidden();
});

test('disclosure animation respects reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { root } = getEditor(page);
  const trigger = root.locator('[data-pg-action="toggle-formatting"]');
  const duration = await trigger.locator('svg').evaluate(icon => getComputedStyle(icon).transitionDuration);
  expect(duration).toBe('0s');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
});

test('showing and hiding the floating toolbar never moves the input, stats or frame', async ({ page }) => {
  const { root, visual, htmlMode, code } = getEditor(page);
  const toggle = root.locator('[data-pg-action="toggle-formatting"]');
  const toolbar = root.getByRole('toolbar', { name: 'Форматування тексту' });

  const geometry = () => root.evaluate(editor => {
    const rect = selector => {
      const box = editor.querySelector(selector).getBoundingClientRect();
      return { top: box.top, height: box.height, left: box.left, width: box.width };
    };
    return {
      header: rect('.pg-rich-text-editor__header'),
      visual: rect('.pg-rich-text-editor__input'),
      stats: rect('.pg-rich-text-editor__stats'),
      main: rect('.pg-rich-text-editor__main'),
    };
  });

  for (const width of [1100, 390]) {
    await page.setViewportSize({ width, height: 850 });
    const closed = await geometry();
    await toggle.click();
    await expect(toolbar).toBeVisible();
    expect(await geometry()).toEqual(closed);
    await toggle.click();
    await expect(toolbar).toBeHidden();
    expect(await geometry()).toEqual(closed);

    await htmlMode.click();
    await expect(toggle).toBeHidden();
    await expect(toolbar).toBeHidden();
    const htmlClosed = await geometry();
    expect((await geometry()).main).toEqual(htmlClosed.main);
    await root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label').first().click();
    await expect(toggle).toBeVisible();
    await expect(visual).toBeVisible();
    await expect(code).toBeHidden();
  }
});


test('copying a visual selection exposes literal HTML tags in plain and rich clipboard formats', async ({ page }) => {
  const { visual } = getEditor(page);
  const copied = await visual.evaluate(node => {
    const selection = node.ownerDocument.getSelection();
    const range = node.ownerDocument.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
    const data = new DataTransfer();
    const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: data });
    node.dispatchEvent(event);
    return { plain: data.getData('text/plain'), html: data.getData('text/html'), prevented: event.defaultPrevented };
  });
  expect(copied.prevented).toBe(true);
  expect(copied.plain).toContain('<h2>Опис товару</h2>');
  expect(copied.plain).toContain('<strong>Жирний</strong>');
  expect(copied.plain).toContain('<em>Курсив</em>');
  // A rich destination should see escaped tags, not render the bold/italic nodes.
  const rich = await page.evaluate(html => {
    const holder = document.createElement('div');
    holder.innerHTML = html;
    return { content: holder.textContent, tags: [...holder.querySelectorAll('*')].map(el => el.tagName) };
  }, copied.html);
  expect(rich.content).toBe(copied.plain);
  expect(rich.tags).toEqual(['PRE']);
  expect(copied.html).toContain('&lt;strong&gt;Жирний&lt;/strong&gt;');
});

test('real Ctrl+C pastes literal markup into a separate rich-text target', async ({ page }) => {
  const { visual } = getEditor(page);
  await visual.focus();
  await visual.evaluate(node => {
    const selection = document.getSelection();
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
    // Listen after the editor has handled copy; observe the real keyboard event.
    window.__editorCopyEvidence = null;
    node.addEventListener('copy', event => {
      window.__editorCopyEvidence = {
        plain: event.clipboardData?.getData('text/plain'),
        rich: event.clipboardData?.getData('text/html'),
        prevented: event.defaultPrevented,
      };
    }, { once: true });
  });
  await page.keyboard.press('ControlOrMeta+c');
  const copied = await page.evaluate(() => window.__editorCopyEvidence);
  expect(copied?.prevented).toBe(true);
  expect(copied.plain).toContain('<strong>Жирний</strong>');
  expect(copied.rich).toContain('&lt;strong&gt;Жирний&lt;/strong&gt;');

  // Chromium's real clipboard must preserve the literal source on a paste
  // into a different contenteditable (not just synthetic clipboard events).
  await page.evaluate(() => {
    const target = document.createElement('div');
    target.id = 'html-copy-destination';
    target.contentEditable = 'true';
    target.setAttribute('aria-label', 'Зовнішній редактор');
    target.style.cssText = 'position:fixed;top:100px;left:50px;z-index:9999;min-width:400px;min-height:50px';
    document.body.append(target);
    target.focus();
  });
  await page.keyboard.press('ControlOrMeta+v');
  const pasted = await page.locator('#html-copy-destination').evaluate(node => ({
    text: node.textContent,
    hasFormatting: Boolean(node.querySelector('strong, em, h2')),
  }));
  expect(pasted.text).toContain('<strong>Жирний</strong>');
  expect(pasted.hasFormatting).toBe(false);
});

test('copying part of a formatted line preserves enclosing paragraph and inline tags', async ({ page }) => {
  const { visual } = getEditor(page);
  const copied = await visual.evaluate(node => {
    const text = node.querySelector('strong').firstChild;
    const range = node.ownerDocument.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 3);
    const selection = node.ownerDocument.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const data = new DataTransfer();
    node.dispatchEvent(new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: data }));
    return data.getData('text/plain');
  });
  expect(copied).toBe('<p><strong>Жир</strong></p>');
});

test('source mode keeps native copy and selections outside editor are ignored', async ({ page }) => {
  const { visual, code, htmlMode } = getEditor(page);
  const outside = await visual.evaluate(node => {
    const selection = document.getSelection();
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('.pg-shell__page-name'));
    selection.removeAllRanges();
    selection.addRange(range);
    const data = new DataTransfer();
    const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: data });
    node.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(outside).toBe(false);
  await htmlMode.click();
  const native = await code.evaluate(node => {
    node.select();
    const data = new DataTransfer();
    const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: data });
    node.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(native).toBe(false);
});

test('glass header stays stationary as long text passes beneath it', async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 600 });
  const { root, visual, htmlMode, code } = getEditor(page);
  const before = await root.evaluate(node => {
    const header = node.querySelector('.pg-rich-text-editor__header');
    const panel = node.closest('.pg-tabs__panel');
    const main = node.querySelector('.pg-rich-text-editor__main');
    const input = node.querySelector('.pg-rich-text-editor__input');
    input.insertAdjacentHTML('beforeend', '<p>Текст під скляною панеллю.</p>'.repeat(90));
    const headerStyle = getComputedStyle(header);
    const glass = getComputedStyle(header, '::before');
    return {
      position: headerStyle.position,
      backdrop: glass.backdropFilter,
      mask: glass.backgroundImage,
      background: glass.backgroundColor,
      headerBackground: headerStyle.backgroundColor,
      top: header.getBoundingClientRect().top,
      mainBottom: main.getBoundingClientRect().bottom,
      panelBottom: panel.getBoundingClientRect().bottom,
    };
  });
  expect(before.position).toBe('relative');
  expect(before.backdrop).toBe('none');
  expect(before.mask).toContain('linear-gradient(');
  expect(before.mask).toMatch(/transparent|rgba\(0, 0, 0, 0\)/);
  expect(before.headerBackground).toBe('rgba(0, 0, 0, 0)');
  // The opaque panel uses a gradient extension, not backdrop blur.
  expect(before.mainBottom).toBeCloseTo(before.panelBottom, 0);
  await visual.evaluate(node => { node.scrollTop = 360; });
  const after = await root.evaluate(node => ({
    headerTop: node.querySelector('.pg-rich-text-editor__header').getBoundingClientRect().top,
    panelScroll: node.closest('.pg-tabs__panel').scrollTop,
    inputScroll: node.querySelector('.pg-rich-text-editor__input').scrollTop,
  }));
  expect(after.headerTop).toBeCloseTo(before.top, 0);
  expect(after.panelScroll).toBe(0);
  expect(after.inputScroll).toBeGreaterThan(0);
  await htmlMode.click();
  await code.fill('<p>Скляна шапка і в режимі HTML</p>');
  const htmlHeader = await root.evaluate(node => {
    const header = node.querySelector('.pg-rich-text-editor__header');
    const style = getComputedStyle(header, '::before');
    return { top: header.getBoundingClientRect().top, backdrop: style.backdropFilter,
      mask: style.backgroundImage,
      surface: getComputedStyle(header).getPropertyValue('--pg-rich-editor-header-surface').trim(),
      expected: getComputedStyle(document.documentElement).getPropertyValue('--pg-color-code-surface').trim() };
  });
  expect(htmlHeader.top).toBeCloseTo(before.top, 0);
  expect(htmlHeader.backdrop).toBe('none');
  expect(htmlHeader.mask).toContain('linear-gradient(');
  expect(htmlHeader.surface).toBe(htmlHeader.expected);
});


test('Markdown paste changes format without changing the visual mode, then source round-trips', async ({ page }) => {
  const { root, visual, editorMode, htmlMode } = getEditor(page);
  await visual.fill('');
  await visual.evaluate(node => {
    const data = new DataTransfer();
    data.setData('text/plain', '## Markdown\n\n**Жирний**\n\n- перший\n- другий');
    node.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(root).toHaveAttribute('data-pg-format', 'markdown');
  await expect(root).toHaveAttribute('data-pg-mode', 'editor');
  await expect(visual.locator('h2')).toHaveText('Markdown');
  await expect(root.getByRole('radio', { name: 'Редактор' })).toBeChecked();
  await htmlMode.click();
  const md = root.getByRole('textbox', { name: 'Markdown-код тексту' });
  await expect(md).toHaveValue(/## Markdown/);
  await md.fill('## Новий\n\n**текст**');
  await editorMode.click();
  await expect(visual.locator('strong')).toHaveText('текст');
  await root.getByRole('button', { name: 'Формат документа: Markdown' }).click();
  await root.getByRole('menuitemcheckbox', { name: 'HTML', exact: true }).click();
  await expect(root).toHaveAttribute('data-pg-format', 'html');
  await expect(root).toHaveAttribute('data-pg-mode', 'editor');
  await htmlMode.click();
  await expect(root.getByRole('textbox', { name: 'HTML-код тексту' })).toHaveValue(/<strong>текст<\/strong>/);
});

test('context menu reuses shared menu and exposes all copy formats', async ({ page }) => {
  const { root, visual } = getEditor(page);
  await visual.click({ button: 'right' });
  await expect(root.getByRole('menu', { name: 'Дії з текстом' })).toBeVisible();
  await expect(root.getByRole('menuitem', { name: /Копіювати як Markdown/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(visual).toBeFocused();
});


test('format glyph rolls vertically inside a stationary switch and respects reduced motion', async ({ page }) => {
  const { root, visual } = getEditor(page);
  const reel = root.locator('.pg-rich-text-editor__format-reel');
  const track = reel.locator('.pg-vertical-reel__track');
  const geometry = await reel.boundingBox();
  await expect(track).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -17)');
  await expect(track).toHaveCSS('transition-duration', '0.28s');
  await visual.fill('');
  await visual.evaluate(node => {
    const data = new DataTransfer();
    data.setData('text/plain', '## Markdown');
    node.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(track).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  expect(await reel.boundingBox()).toEqual(geometry);
  await expect(root.getByRole('radio', { name: 'Редактор' })).toBeChecked();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(track).toHaveCSS('transition-duration', '0s');
  await root.getByRole('button', { name: 'Формат документа: Markdown' }).click();
  await root.getByRole('menuitemcheckbox', { name: 'HTML', exact: true }).click();
  await expect(track).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -17)');
  expect(await reel.boundingBox()).toEqual(geometry);
});


test('format menu distinguishes checked format from mouse and keyboard focus', async ({page})=>{
  const {root}=getEditor(page);
  const footer=root.locator('.pg-rich-text-editor__format-menu');
  await footer.locator('.pg-menu__trigger').click();
  await footer.getByRole('menuitemcheckbox',{name:'Markdown',exact:true}).click();
  await footer.locator('.pg-menu__trigger').click();
  const html=footer.getByRole('menuitemcheckbox',{name:'HTML',exact:true});
  const md=footer.getByRole('menuitemcheckbox',{name:'Markdown',exact:true});
  await page.mouse.move(1,1);
  await expect(html).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  await expect(html).toHaveAttribute('aria-checked','false');
  await expect(md).toHaveAttribute('aria-checked','true');
  await md.click();
  await footer.locator('.pg-menu__trigger').click();
  await expect(md).toHaveAttribute('aria-checked','true');
});


test('demo header note is passive, symmetric and stays on the right in either mode', async ({ page }) => {
  const { root, htmlMode } = getEditor(page);
  const note = root.locator('.pg-rich-text-editor__header-note');
  await expect(note).toHaveText('UA/RU');
  const measure = () => root.evaluate(node => {
    const main = node.querySelector('.pg-rich-text-editor__main').getBoundingClientRect();
    const left = node.querySelector('.pg-rich-text-editor__mode-host').getBoundingClientRect();
    const note = node.querySelector('.pg-rich-text-editor__header-note');
    const right = note.getBoundingClientRect();
    return { leftInset: left.left - main.left, rightInset: main.right - right.right,
      leftCenter: left.top + left.height / 2, rightCenter: right.top + right.height / 2,
      leftHeight: left.height, rightHeight: right.height, tabIndex: note.tabIndex, tag: note.tagName };
  });
  for (const width of [1100, 390]) {
    await page.setViewportSize({ width, height: 850 });
    const before = await measure();
    expect(before.leftInset).toBeCloseTo(before.rightInset, 0);
    expect(before.leftCenter).toBeCloseTo(before.rightCenter, 0);
    expect(before.leftHeight).toBeCloseTo(before.rightHeight, 0);
    expect(before.tabIndex).toBe(-1);
    expect(before.tag).toBe('SPAN');
  }
  await htmlMode.click();
  await expect(note).toBeVisible();
  await expect(note).toHaveText('UA/RU');
});

test('HTML paste and source cleanup remove only empty formatting and boundary paragraphs', async ({ page }) => {
  const { visual, htmlMode, editorMode, code } = getEditor(page);
  const dirty = '<p>\n&#x9;<strong></strong></p><p><strong></strong></p>'
    + '<p><strong>Olimp Menopauzin</strong> [storage name="SiteName"]</p>'
    + '<p><br></p><h3>Активні компоненти</h3><ul><li>Кальцій<em></em></li></ul><p></p><p>\n</p>';
  const clean = '<p><strong>Olimp Menopauzin</strong> [storage name="SiteName"]</p>'
    + '<p><br></p><h3>Активні компоненти</h3><ul><li>Кальцій</li></ul>';
  for (const mime of ['text/plain', 'text/html']) {
    await visual.evaluate((element, { mime, dirty }) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const selection = document.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      const clipboardData = new DataTransfer();
      clipboardData.setData(mime, dirty);
      element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    }, { mime, dirty });
    await expect.poll(() => visual.evaluate(element => element.innerHTML)).toBe(clean);
    await htmlMode.click();
    await expect(code).toHaveValue(clean);
    await editorMode.click();
  }
  await htmlMode.click();
  await code.fill(dirty);
  await expect(code).toHaveValue(dirty);
  await editorMode.click();
  await expect.poll(() => visual.evaluate(element => element.innerHTML)).toBe(clean);
});

test('HTML clipboard div wrappers do not flatten nested paragraphs and lists', async ({ page }) => {
  const { visual, htmlMode, code } = getEditor(page);
  await visual.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/html', '<div><strong>Перший</strong></div><div>Другий<div>Третій</div><h3>Склад</h3><ul><li>Кальцій</li></ul>Останній</div>');
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  await htmlMode.click();
  await expect(code).toHaveValue('<p><strong>Перший</strong></p><p>Другий</p><p>Третій</p><h3>Склад</h3><ul><li>Кальцій</li></ul><p>Останній</p>');
});
