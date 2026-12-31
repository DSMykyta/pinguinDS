/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TEXT EDITOR WORKSPACE E2E                                                            ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє маршрут, правила й локальну чернетку робочого редактора.                    ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, реєстр маршрутів; Sheets transport замокано.                                ║
 * ║ ПУБЛІЧНИЙ API: Регресійний браузерний тест.                                                         ║
 * ║ ПРИНЦИП: Перевірка не потребує Google-акаунта або зовнішнього доступу.                              ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

const isRulesRequest = url => url.pathname === '/api/sheets-read'
  && url.searchParams.get('source') === 'translationBannedClaims';

const response = {
  rows: [
    ['rule_id', 'level', 'kind', 'language', 'pattern', 'exclude', 'reason', 'source_url', 'source_ref', 'enabled'],
    ['test-claim', 'prohibited', 'phrase', 'ua', 'лікує артрит', '', 'Обіцянка лікування', '', '', 'true'],
    ['test-claim-b', 'prohibited', 'phrase', 'ua', 'лікує застуду', '', 'Обіцянка лікування', '', '', 'true'],
    ['test-review', 'review', 'phrase', 'ua', 'підтримує сон', '', 'Потрібна звірка', '', '', 'true'],
  ],
  potentiallyTruncated: false,
};

test('text editor marks a phrase across formatting and restores the plain draft on reload', async ({ page }) => {
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  await expect(page.getByRole('tab', { name: 'Тексти', exact: true })).toHaveCount(0);
  await expect(page.locator('.pg-shell__local-nav-frame')).toBeHidden();
  await expect(page.getByRole('region', { name: 'Тексти', exact: true })).toBeVisible();
  await expect(page.locator('[data-pg-rule-state="ready"]')).toHaveCount(1);
  const editor = page.getByRole('textbox', { name: 'Опис товару' });
  await editor.evaluate(element => {
    element.innerHTML = '<p>Ця добавка <strong>лікує</strong> артрит.</p>';
    element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  });
  const finding = page.getByRole('button', { name: /Заборонене твердження: лікує артрит/ });
  await page.getByRole('button', { name: 'Відкрити контекстне меню' }).click();
  await expect(finding).toBeVisible();
  await expect.poll(() => page.evaluate(() => CSS.highlights.get('pg-claims-prohibited')?.size ?? 0))
    .toBeGreaterThan(0);
  await expect(editor.locator('strong')).toHaveText('лікує');
  await expect(editor.locator('mark')).toHaveCount(0);

  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('pg:v1:text-editor:draft')))
    .toContain('лікує');
  await page.reload();
  await expect(editor).toContainText('лікує артрит.');
  await page.getByRole('button', { name: 'Відкрити контекстне меню' }).click();
  await expect(finding).toBeVisible();
});

test('text editor stays usable with an unavailable rule sheet and retries the check', async ({ page }) => {
  let fail = true;
  await page.route(isRulesRequest, route => fail
    ? route.fulfill({ status: 403, json: { error: 'unavailable' } })
    : route.fulfill({ json: response }));
  await page.goto('/text-editor');
  await page.getByRole('button', { name: 'Відкрити контекстне меню' }).click();
  await expect(page.locator('[data-pg-rule-state="unavailable"]')).toBeVisible();
  const editor = page.getByRole('textbox', { name: 'Опис товару' });
  await page.keyboard.press('Escape');
  await editor.fill('Лікує артрит.');
  await expect(page.getByRole('button', { name: /Заборонене твердження:/ })).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Оновити правила' }).click();
  await expect(page.locator('[data-pg-rule-state="ready"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Відкрити контекстне меню' }).click();
  await expect(page.getByRole('button', { name: /Заборонене твердження:/ })).toBeVisible();
});

test('mobile navigation opens the one-section text editor directly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/login-demo');
  await page.locator('[data-pg-action="mobile-menu-toggle"]').click();
  const sidebar = page.locator('.pg-sidebar');
  await expect(sidebar.getByRole('button', { name: 'Текстовий редактор', exact: true })).toHaveCount(0);
  await expect(sidebar.getByRole('button', { name: 'Тексти', exact: true })).toHaveCount(0);
  await sidebar.getByRole('link', { name: 'Текстовий редактор', exact: true }).click();
  await expect(page).toHaveURL(/\/text-editor$/);
  await expect(page.locator('.pg-shell')).toHaveAttribute('data-pg-mobile-nav', 'closed');
  await expect(page.getByRole('textbox', { name: 'Опис товару' })).toBeVisible();
  await expect(page.locator('.pg-shell__local-nav-frame')).toBeHidden();
  await page.locator('[data-pg-action="mobile-menu-toggle"]').click();
  await expect(sidebar.getByRole('link', { name: 'Текстовий редактор', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(sidebar.getByRole('tablist')).toHaveCount(0);
});

for (const width of [1280, 390]) {
  test(`text editor uses the shared aside and icon-only header refresh at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    let requests = 0;
    await page.route(isRulesRequest, route => {
      requests++;
      return route.fulfill({ json: response });
    });
    await page.goto('/text-editor');
    await expect(page.locator('[data-pg-rule-state="ready"]')).toHaveCount(1);
    const header = page.locator('.pg-shell__header-actions');
    const asideToggle = header.getByRole('button', { name: 'Відкрити контекстне меню' });
    const refresh = header.getByRole('button', { name: 'Оновити правила' });
    await expect(asideToggle).toBeVisible();
    await expect(refresh).toHaveClass(/pg-mini-button/);
    await expect(refresh).toHaveText('');
    await asideToggle.click();
    const aside = page.locator('#pg-aside-panel');
    await expect(aside).toHaveAttribute('aria-hidden', 'false');
    await expect(aside.getByText('Вставте або введіть опис для перевірки.')).toBeVisible();
    await expect(aside.getByRole('link')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(aside).toHaveAttribute('aria-hidden', 'true');
    await refresh.click();
    await expect.poll(() => requests).toBe(2);
    await expect(page.locator('[data-pg-rule-state="ready"]')).toHaveCount(1);
  });
}

for (const width of [1280, 390]) {
  test(`claims move into ordered disclosures with unique-rule counts at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.route(isRulesRequest, route => route.fulfill({ json: response }));
    await page.goto('/text-editor');
    const editor = page.getByRole('textbox', { name: 'Опис товару' });
    await editor.fill('Підтримує сон. Лікує артрит. Лікує артрит. Лікує артрит. Лікує застуду. Лікує застуду.');
    const workspace = page.locator('.pg-text-editor');
    await expect(workspace.locator('[data-pg-claim-group], [data-pg-rule-state], .pg-claim-diagnostics')).toHaveCount(0);
    await page.getByRole('button', { name: 'Відкрити контекстне меню' }).click();
    const aside = page.locator('#pg-aside-panel');
    const red = aside.getByRole('button', { name: 'Заборонено', exact: true });
    const yellow = aside.getByRole('button', { name: 'Потребує перевірки', exact: true });
    await expect(aside.getByRole('heading', { level: 3 })).toHaveText(['Заборонено· 2', 'Потребує перевірки· 1']);
    await expect(red).toHaveAttribute('aria-expanded', 'true');
    await expect(red.locator('.pg-disclosure__count')).toBeHidden();
    await red.click();
    await expect(red).toHaveAttribute('aria-expanded', 'false');
    await expect(red.locator('.pg-disclosure__count')).toBeVisible();
    await expect(red.locator('.pg-disclosure__count')).toHaveText('· 2');
    await yellow.click();
    await expect(yellow.locator('.pg-disclosure__count')).toHaveText('· 1');
    await red.click();
    const repeat = aside.getByRole('button', { name: /Заборонене твердження: Лікує артрит · 3/ });
    await expect(repeat).toHaveClass(/pg-badge--text/);
    await expect(aside.locator('.pg-button--list-item')).toHaveCount(0);
    const idle = await repeat.evaluate(el => getComputedStyle(el).backgroundColor);
    await repeat.hover();
    await expect(repeat).toHaveCSS('background-color', idle);
    await repeat.press('Enter');
    expect(await page.evaluate(() => window.getSelection().toString())).toBe('Лікує артрит');
    await expect(aside.getByText('Обіцянка лікування')).toHaveCount(0);
  });
}

test('claim badges leave HTML and Markdown selection independent', async ({ page }) => {
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  const root = page.locator('.pg-text-editor .pg-rich-text-editor');
  const footer = root.locator('.pg-rich-text-editor__format-menu');
  const trigger = footer.locator('.pg-menu__trigger');
  const html = footer.getByRole('menuitemcheckbox', { name: 'HTML', exact: true });
  const markdown = footer.getByRole('menuitemcheckbox', { name: 'Markdown', exact: true });
  await page.getByRole('textbox', { name: 'Опис товару' }).fill('Лікує артрит.');
  await expect.poll(() => page.evaluate(() => CSS.highlights.get('pg-claims-prohibited')?.size ?? 0)).toBe(1);
  const point = await page.evaluate(() => {
    const range = [...CSS.highlights.get('pg-claims-prohibited')][0];
    const rect = range.getClientRects()[0];
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });
  await page.mouse.move(point.x, point.y);
  const tooltip = page.locator('[data-pg-claim-tooltip]');
  await expect(tooltip).toBeVisible();
  await trigger.click();
  await expect(tooltip).toHaveCount(0);
  await expect(html).toHaveAttribute('aria-checked', 'true');
  await expect(markdown).toHaveAttribute('aria-checked', 'false');
  await markdown.click();
  await expect(root).toHaveAttribute('data-pg-format', 'markdown');
  await trigger.click();
  await expect(html).toHaveAttribute('aria-checked', 'false');
  await expect(markdown).toHaveAttribute('aria-checked', 'true');
  await html.click();
  await expect(root).toHaveAttribute('data-pg-format', 'html');
  await expect(page.getByRole('textbox', { name: 'Опис товару' })).toHaveText('Лікує артрит.');
});

test('source syntax paints both formats without modifying the textarea draft or scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  const root = page.locator('.pg-text-editor .pg-rich-text-editor');
  const codeMode = root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label').nth(1);
  await codeMode.click();
  const html = root.getByRole('textbox', { name: 'HTML-код тексту' });
  const mirror = root.locator('.pg-rich-text-editor__syntax');
  const source = '<p class="made-up">Опис &amp; текст</p>\n'.repeat(100);
  await html.fill(source);
  await expect(mirror).toHaveAttribute('aria-hidden', 'true');
  await expect(mirror.locator('[data-pg-syntax-token="attribute"]').first()).toHaveText('class');
  await expect(mirror.locator('[data-pg-syntax-token="value"]').first()).toHaveText('"made-up"');
  await expect(mirror.locator('p')).toHaveCount(0);
  await expect(html).toHaveValue(source);
  await html.evaluate(el => { el.scrollTop = 400; el.dispatchEvent(new Event('scroll')); });
  await expect.poll(() => mirror.evaluate(el => el.scrollTop)).toBe(400);
  const format = root.locator('.pg-rich-text-editor__format-menu');
  await format.locator('.pg-menu__trigger').click();
  await format.getByRole('menuitemcheckbox', { name: 'Markdown', exact: true }).click();
  const markdown = root.getByRole('textbox', { name: 'Markdown-код тексту' });
  await markdown.fill('## Склад\n\n- **Кальцій**');
  const markers = mirror.locator('[data-pg-syntax-token="marker"]');
  await expect(markers).toHaveText(['##', '-', '**', '**']);
  expect(await markers.first().evaluate(el => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--pg-tone-secondary-base)';
    el.append(probe);
    const matches = getComputedStyle(el).color === getComputedStyle(probe).color;
    probe.remove();
    return matches;
  })).toBe(true);
  await expect(markdown).toHaveValue('## Склад\n\n- **Кальцій**');
  await expect(markdown).toBeFocused();
  await expect(mirror).toHaveCSS('pointer-events', 'none');
});

test('HTML paints unmatched tags red and normal tags secondary without editing the draft', async ({ page }) => {
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  const root = page.locator('.pg-text-editor .pg-rich-text-editor');
  await root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label').nth(1).click();
  const source = root.getByRole('textbox', { name: 'HTML-код тексту' });
  const mirror = root.locator('.pg-rich-text-editor__syntax');
  const errors = mirror.locator('[data-pg-syntax-token="error"]');
  const broken = '<p><strong>Опис</p><br></em>';
  await source.fill(broken);
  await expect(errors).toHaveText(['<strong>', '</em>']);
  const br = mirror.locator('[data-pg-syntax-token="tag"]').getByText('<br', { exact: true });
  await expect(br).toBeVisible();
  const tokenColor = async (locator, name) => locator.evaluate((el, token) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(' + token + ')';
    el.append(probe);
    const styles = [getComputedStyle(el).color, getComputedStyle(probe).color];
    probe.remove();
    return styles[0] === styles[1];
  }, name);
  expect(await tokenColor(errors.first(), '--pg-tone-danger-base')).toBe(true);
  expect(await tokenColor(br, '--pg-tone-secondary-base')).toBe(true);
  await expect(source).toHaveValue(broken);
  await source.fill('<p><strong>Опис</strong></p><br>');
  await expect(errors).toHaveCount(0);
  await expect(source).toBeFocused();
});

test('HTML flags a repeated opening li or p at the end of the previous line', async ({ page }) => {
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  const root = page.locator('.pg-text-editor .pg-rich-text-editor');
  await root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label').nth(1).click();
  const source = root.getByRole('textbox', { name: 'HTML-код тексту' });
  const errors = root.locator('[data-pg-syntax-token="error"]');
  const html = '<ul>\n<li>Нормалізація психоемоційного стану.<li>\n<li>Стабілізація функціонування ЦНС.</li>\n</ul>'
    + '\n<p>Проконсультуйтеся з лікарем.<p>\n<p>Протипоказання.</p>';
  await source.fill(html);
  await expect(errors).toHaveText(['<li>', '<p>']);
  await expect(source).toHaveValue(html);
  await source.fill(html.replace('стану.<li>', 'стану.</li>').replace('лікарем.<p>', 'лікарем.</p>'));
  await expect(errors).toHaveCount(0);
});

test('round-trips list items without reintroducing single paragraph wrappers', async ({ page }) => {
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  const root = page.locator('.pg-text-editor .pg-rich-text-editor');
  await root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label').nth(1).click();
  const html = root.getByRole('textbox', { name: 'HTML-код тексту' });
  const markdown = root.getByRole('textbox', { name: 'Markdown-код тексту' });
  const menu = root.locator('.pg-rich-text-editor__format-menu');
  async function to(name) {
    await menu.locator('.pg-menu__trigger').click();
    await menu.getByRole('menuitemcheckbox', { name, exact: true }).click();
  }
  await html.fill('<h3>Призначення Olimp Menopauzin</h3><ul><li>Перший</li><li>Другий</li></ul>');
  await to('Markdown');
  await markdown.fill('# Призначення Olimp Menopauzin\n\n- **Перший**\n\n- Другий\n\n  Додатковий абзац.');
  for (let i = 0; i < 3; i++) {
    await to('HTML');
    await expect(html).toHaveValue(/<li><strong>Перший<\/strong><\/li>/);
    await expect(html).toHaveValue(/<li><p>Другий<\/p>\s*<p>Додатковий абзац\.<\/p>\s*<\/li>/);
    await to('Markdown');
  }
});

test('repairing a mistyped closing li on leaving HTML does not add an empty item', async ({ page }) => {
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  const root = page.locator('.pg-text-editor .pg-rich-text-editor');
  const labels = root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label');
  await labels.nth(1).click();
  const html = root.getByRole('textbox', { name: 'HTML-код тексту' });
  const malformed = '<ul><li>Антиоксидантний захист клітин<li>\n<li>Витривалість</li><li>&nbsp;<br></li><li><ul><li>Вкладений пункт</li></ul></li></ul>';
  await html.fill(malformed);
  await expect(root.locator('[data-pg-syntax-token="error"]')).toHaveText('<li>');
  await expect(html).toHaveValue(malformed);
  await labels.nth(0).click();
  const editor = root.getByRole('textbox', { name: 'Опис товару' });
  await expect(editor.locator(':scope > ul > li')).toHaveCount(3);
  await labels.nth(1).click();
  await expect(html).toHaveValue('<ul><li>Антиоксидантний захист клітин</li>\n<li>Витривалість</li><li><ul><li>Вкладений пункт</li></ul></li></ul>');
});

test('normalization copies closed tags without duplicate headings, emphasis or list items', async ({ page }) => {
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  const root = page.locator('.pg-text-editor .pg-rich-text-editor');
  const labels = root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label');
  await labels.nth(1).click();
  const html = root.getByRole('textbox', { name: 'HTML-код тексту' });
  const malformed = '<h3>Склад<h3>\n<p><strong>Кальцій<strong></p>\n<ul><li>Перший<li>\n<li>Другий</li></ul>';
  const repaired = '<h3>Склад</h3>\n<p><strong>Кальцій</strong></p>\n<ul><li>Перший</li>\n<li>Другий</li></ul>';
  await html.fill(malformed);
  await expect(root.locator('[data-pg-syntax-token="error"]')).toHaveText(['<h3>', '<strong>', '<li>']);
  await expect(html).toHaveValue(malformed);
  await labels.nth(0).click();
  const editor = root.getByRole('textbox', { name: 'Опис товару' });
  const clipboard = await editor.evaluate(node => {
    const selection = node.ownerDocument.getSelection();
    const range = node.ownerDocument.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
    const data = new DataTransfer();
    node.dispatchEvent(new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: data }));
    return data.getData('text/plain');
  });
  expect(clipboard).toBe(repaired);
  await labels.nth(1).click();
  await expect(html).toHaveValue(repaired);
});

test('editor confirms copied formats and shows the actual shortcuts beside refresh', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async value => { window.__lastCopied = value; },
    } });
  });
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  const editor = page.getByRole('textbox', { name: 'Опис товару' });
  await editor.fill('Тест копіювання.');
  await editor.evaluate(node => {
    const sel = node.ownerDocument.getSelection();
    const range = node.ownerDocument.createRange();
    range.selectNodeContents(node);
    sel.removeAllRanges();
    sel.addRange(range);
    node.dispatchEvent(new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: new DataTransfer() }));
  });
  const toasts = page.locator('.pg-toast__message');
  await expect(toasts.filter({ hasText: 'Скопійовано як HTML' })).toHaveCount(1);
  await editor.press('Control+Alt+m');
  await expect(toasts.filter({ hasText: 'Скопійовано як Markdown' })).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.__lastCopied)).toBe('Тест копіювання.');
  await editor.press('Control+Alt+c');
  await expect(toasts.filter({ hasText: 'Скопійовано як простий текст' })).toHaveCount(1);

  const info = page.getByRole('button', { name: 'Інформація про копіювання' });
  await expect(info).toHaveClass(/pg-mini-button/);
  await expect(info.locator('xpath=preceding-sibling::button[1]')).toHaveAttribute('aria-label', 'Оновити правила');
  await info.click();
  const dialog = page.getByRole('dialog', { name: 'Як копіювати текст' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('kbd')).toHaveText(['Ctrl+C (⌘C на Mac)', 'Ctrl+Alt+C', 'Ctrl+Alt+H', 'Ctrl+Alt+M']);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(info).toBeFocused();
});

test('copying selected raw HTML keeps browser copy native and confirms the format', async ({ page }) => {
  await page.route(isRulesRequest, route => route.fulfill({ json: response }));
  await page.goto('/text-editor');
  const root = page.locator('.pg-text-editor .pg-rich-text-editor');
  await root.locator('.pg-rich-text-editor__mode-switch .pg-segment-switch__label').nth(1).click();
  const source = root.getByRole('textbox', { name: 'HTML-код тексту' });
  await source.fill('<p>HTML</p>');
  const normalCopy = await source.evaluate(node => {
    node.select();
    return node.dispatchEvent(new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: new DataTransfer() }));
  });
  expect(normalCopy).toBe(true);
  await expect(page.locator('.pg-toast__message').filter({ hasText: 'Скопійовано як HTML' })).toHaveCount(1);
  await expect(source).toHaveValue('<p>HTML</p>');
});

test('reset arrow precedes the rules wand and clears the draft only after confirmation', async ({ page }) => {
  let requests = 0;
  await page.route(isRulesRequest, route => {
    requests++;
    return route.fulfill({ json: response });
  });
  await page.goto('/text-editor');
  const reset = page.getByRole('button', { name: 'Очистити текст', exact: true });
  const rules = page.getByRole('button', { name: 'Оновити правила', exact: true });
  await expect(rules.locator('xpath=preceding-sibling::button[1]')).toHaveAttribute('aria-label', 'Очистити текст');
  await expect(reset).toHaveClass(/pg-mini-button/);
  await expect(rules).toHaveClass(/pg-mini-button/);
  await expect(rules.locator('svg path')).toHaveCount(1);
  expect(await rules.locator('svg path').getAttribute('d')).not.toBe(await reset.locator('svg path').getAttribute('d'));
  const editor = page.getByRole('textbox', { name: 'Опис товару' });
  await editor.fill('Чернетка.');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('pg:v1:text-editor:draft'))).toContain('Чернетка');
  await expect(page.locator('[data-pg-rule-state="ready"]')).toHaveCount(1);
  await rules.click();
  await expect.poll(() => requests).toBe(2);
  await expect(editor).toHaveText('Чернетка.');
  await reset.click();
  const dialog = page.getByRole('dialog', { name: 'Очистити редактор?' });
  await dialog.getByRole('button', { name: 'Скасувати', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(editor).toHaveText('Чернетка.');
  await reset.click();
  await dialog.getByRole('button', { name: 'Очистити', exact: true }).click();
  await expect(editor).toBeEmpty();
  await expect(editor).toBeFocused();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('pg:v1:text-editor:draft'))).toBeNull();
});

test('local P0 marks banned ingredients offline and prevents ready-copy through existing editor actions', async ({page})=>{
  await page.route(isRulesRequest,route=>route.fulfill({status:403,json:{error:'unavailable'}}));
  await page.goto('/text-editor');
  const editor=page.getByRole('textbox',{name:'Опис товару'});
  await editor.fill('Склад: DHEA, чистотіл, амігдалін.');
  await page.getByRole('button',{name:'Відкрити контекстне меню'}).click();
  await expect(page.getByRole('button',{name:/Заборонене твердження: DHEA/})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>CSS.highlights.get('pg-claims-prohibited')?.size??0)).toBe(3);
  await page.keyboard.press('Escape');
  await editor.focus();
  await editor.press('Control+A');
  const prevented=await editor.evaluate(el=>!el.dispatchEvent(new ClipboardEvent('copy',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()})));
  expect(prevented).toBe(true);
  await expect(page.getByText(/P0 BLOCK \/ CRITICAL:/)).toBeVisible();
  await editor.fill('Склад: білок.');
  await expect.poll(()=>page.evaluate(()=>CSS.highlights.get('pg-claims-prohibited')?.size??0)).toBe(0);
});
