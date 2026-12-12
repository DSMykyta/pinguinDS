/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — HOLD TO CONFIRM E2E                                           ║
 * ╠══════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє утримання, скасування та альтернативне підтвердження.   ║
 * ║ ЗАЛЕЖНОСТІ: Playwright, /tools, Button.                                      ║
 * ║ ПУБЛІЧНИЙ API: Browser regression tests.                                     ║
 * ║ ПРИНЦИП: Дія виконується лише після явного підтвердження.                     ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи' }).click();
});

test('short click and leaving cancel; full hold confirms only on release', async ({ page }) => {
  const button = page.locator('[data-pg-action="button-hold-confirm-demo"]');
  const status = page.locator('.pg-tools-button-demo__status');
  await button.click();
  await expect(button).toHaveAttribute('data-pg-hold-confirm', 'idle');
  await expect(status).not.toContainText('дію підтверджено');
  await button.hover();
  await page.mouse.down();
  await expect(button).toHaveAttribute('data-pg-hold-confirm', 'holding');
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await expect(button).toHaveAttribute('data-pg-hold-confirm', 'idle');
  await button.hover();
  await page.mouse.down();
  await expect(button).toHaveAttribute('data-pg-hold-confirm', 'ready', { timeout: 3500 });
  await expect(status).not.toContainText('дію підтверджено');
  await page.mouse.up();
  await expect(status).toContainText('дію підтверджено');
  await expect(button).toHaveAttribute('data-pg-hold-confirm', 'confirmed');
});

test('keyboard uses existing confirm dialog without timed input', async ({ page }) => {
  const button = page.locator('[data-pg-action="button-hold-confirm-demo"]');
  const status = page.locator('.pg-tools-button-demo__status');
  await button.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Скасувати' }).click();
  await expect(button).toHaveAttribute('data-pg-hold-confirm', 'idle');
  await expect(status).not.toContainText('дію підтверджено');
  await button.focus();
  await page.keyboard.press('Space');
  await dialog.getByRole('button', { name: 'Підтвердити' }).click();
  await expect(status).toContainText('дію підтверджено');
});

test('loading cancels active gesture, destroy restores original state', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { mountButtonHoldConfirm, setButtonLoading } = await import('/src/ui/button/button.js');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pg-button';
    button.textContent = 'Test';
    document.body.append(button);
    let calls = 0;
    const handle = mountButtonHoldConfirm(button, { duration: 20,
      onConfirm: () => calls++, confirmAlternative: () => false });
    const rect = button.getBoundingClientRect();
    button.dispatchEvent(new PointerEvent('pointerdown', {
      pointerId: 1, isPrimary: true, button: 0, clientX: rect.x + 2, clientY: rect.y + 2,
    }));
    setButtonLoading(button, true);
    await new Promise(resolve => setTimeout(resolve, 50));
    const state = button.dataset.pgHoldConfirm;
    setButtonLoading(button, false);
    handle.destroy();
    const restored = !button.hasAttribute('data-pg-hold-confirm') && !button.hasAttribute('aria-description');
    button.remove();
    return { state, calls, restored };
  });
  expect(result).toEqual({ state: 'idle', calls: 0, restored: true });
});

test('touch hold prevents context menu without confirming before release', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { mountButtonHoldConfirm } = await import('/src/ui/button/button.js');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pg-button';
    button.textContent = 'Touch';
    document.body.append(button);
    let calls = 0;
    const handle = mountButtonHoldConfirm(button, { duration: 25,
      onConfirm: () => calls++, confirmAlternative: () => false });
    const rect = button.getBoundingClientRect();
    const props = { pointerId: 2, pointerType: 'touch', isPrimary: true,
      button: 0, clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2 };
    button.dispatchEvent(new PointerEvent('pointerdown', props));
    const menu = new MouseEvent('contextmenu', { cancelable: true });
    button.dispatchEvent(menu);
    await new Promise(resolve => setTimeout(resolve, 70));
    const beforeRelease = calls;
    button.dispatchEvent(new PointerEvent('pointerup', props));
    const afterRelease = calls;
    handle.destroy();
    button.remove();
    return { menuPrevented: menu.defaultPrevented, beforeRelease, afterRelease };
  });
  expect(result).toEqual({ menuPrevented: true, beforeRelease: 0, afterRelease: 1 });
});
