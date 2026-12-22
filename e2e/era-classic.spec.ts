import { german } from './station';
import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

test('the header shows the current era badge', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await german(page);

  const badge = page.getByTestId('era-badge');
  await expect(badge).toBeVisible();
  await expect(badge).toHaveText('Analog · 90er');

  await page.screenshot({ path: `${SHOT_DIR}/era-badge-mobile.png` });
});

test('classic mode starts a permanent 1990s game', async ({ page }) => {
  await german(page);
  await page.getByTestId('menu-open').click();
  await expect(page.getByTestId('save-menu')).toBeVisible();

  await page.getByTestId('classic-toggle').check();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByTestId('new-game').click();
  await expect(page.getByTestId('save-menu')).toBeHidden();

  await expect(page.getByTestId('era-badge')).toHaveText('Klassik · 90er');
  await expect(page.locator('.header-date')).toHaveText('Dienstag, 1. Januar 1991');
  await page.screenshot({ path: `${SHOT_DIR}/era-classic-mobile.png` });
});

test('keeps the header free of page overflow at 320 px with the era badge', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.setViewportSize({ width: 320, height: 700 });
  await german(page);

  await expect(page.getByTestId('era-badge')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    )
    .toBe(true);
  await page.screenshot({ path: `${SHOT_DIR}/era-badge-320px.png` });
});
