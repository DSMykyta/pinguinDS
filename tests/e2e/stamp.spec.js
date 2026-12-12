/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — STAMP E2E
 * ╠════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка рамки та незалежного вмісту.
 * ║ ЗАЛЕЖНОСТІ: Playwright, /tools.
 * ║ ПУБЛІЧНИЙ API: Browser tests.
 * ║ ПРИНЦИП: Не активує четвертий режим колекції.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { test, expect } from '@playwright/test';
test('stamp is a themed static frame in elements', async ({ page }) => {
  await page.goto('/tools');
  await page.getByRole('tab', { name: 'Елементи', exact: true }).click();
  const stamp = page.locator('.pg-tools-stamp-demo .pg-stamp');
  await expect(stamp).toBeVisible();
  await expect(stamp.locator('.pg-stamp__surface')).toHaveCSS('clip-path', /polygon\(/);
  await expect(stamp.getByText('PINGUIN')).toBeVisible();
  const box = await stamp.boundingBox();
  expect(box.width / box.height).toBeCloseTo(.8, 1);
});
