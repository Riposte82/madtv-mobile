import { german, visit } from './station';
import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

// Department panels and the tower use different trim.
const PANEL = 'rgb(36, 29, 21)'; // #241d15
const GOLD = 'rgb(255, 211, 94)'; // #ffd35e
const TRIM = 'rgb(73, 72, 117)';

test('restyles the app shell with the retro palette', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await german(page);

  await expect(page.locator('.harbour')).toBeVisible();
  await expect(page.locator('.tower-panel')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(page.locator('.app-header')).toHaveCSS('border-bottom-color', TRIM);
  await expect(page.locator('.header-clock')).toHaveCSS('background-color', 'rgb(16, 17, 37)');
  await expect(page.locator('.header-cash')).toHaveCSS('background-color', 'rgb(16, 17, 37)');
  await expect(page.locator('.app-name')).toHaveCSS('color', GOLD);

  await page.screenshot({ path: `${SHOT_DIR}/retro-shell-mobile.png` });
});

test('market screen rows use the retro panel treatment', async ({ page }) => {
  await german(page);
  await visit(page, 'Lizenzen');

  await expect(page.locator('.filter-chip')).not.toHaveCount(0);
  await expect(page.locator('.item-row').first()).toBeVisible();
  await expect(page.locator('.item-row').first()).toHaveCSS('background-color', PANEL);

  await page.screenshot({ path: `${SHOT_DIR}/retro-market-mobile.png` });
});

test('ads and finance screens render with the retro palette', async ({ page }) => {
  await german(page);

  await visit(page, 'Werbung');
  await expect(page.getByText('Vertragsangebote')).toBeVisible();
  await page.screenshot({ path: `${SHOT_DIR}/retro-ads-mobile.png` });

  await visit(page, 'Finanzen');
  await expect(page.getByText('Kassenbestand')).toBeVisible();
  await expect(page.locator('.card:visible').first()).toHaveCSS('background-color', PANEL);
  await page.screenshot({ path: `${SHOT_DIR}/retro-finance-mobile.png` });
});

test('rivals screen shows retro station cards and badges', async ({ page }) => {
  await german(page);
  await visit(page, 'Rivale');

  await expect(page.getByText('Marktübersicht')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nachrichten' })).toBeVisible();
  await expect(page.locator('.station-card').first()).toBeVisible();
  await expect(page.locator('.badge.you')).toBeVisible();
  await expect(page.locator('.station-card').first()).toHaveCSS('background-color', PANEL);

  await page.screenshot({ path: `${SHOT_DIR}/retro-rivals-mobile.png` });
});

test('keeps every retro-restyled screen free of page overflow at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await german(page);

  for (const nav of ['Lizenzen', 'Werbung', 'Finanzen', 'Rivale']) {
    await visit(page, nav);
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(fits, `no page overflow on the ${nav} screen`).toBe(true);
  }

  await page.screenshot({ path: `${SHOT_DIR}/retro-320px.png` });
});

test('captures a desktop-size screenshot of the retro shell', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await german(page);
  await visit(page, 'Lizenzen');

  await expect(page.locator('.item-row').first()).toBeVisible();
  await page.screenshot({ path: `${SHOT_DIR}/retro-desktop.png`, fullPage: true });
});
