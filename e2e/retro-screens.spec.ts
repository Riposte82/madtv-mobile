import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

// Warm retro palette shared with the tower v2 panel and the schedule board.
const PANEL = 'rgb(36, 29, 21)'; // #241d15
const BACKDROP = 'rgb(20, 16, 12)'; // #14100c
const GOLD = 'rgb(255, 211, 94)'; // #ffd35e
const BRASS = 'rgb(74, 64, 52)'; // #4a4034

test('restyles the app shell with the retro palette', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.goto('./');

  await expect(page.locator('.app-nav')).toHaveCSS('background-color', PANEL);
  await expect(page.locator('.app-header')).toHaveCSS('border-bottom-color', BRASS);
  await expect(page.locator('.header-clock')).toHaveCSS('background-color', BACKDROP);
  await expect(page.locator('.header-cash')).toHaveCSS('background-color', BACKDROP);
  await expect(page.locator('.nav-btn.active')).toHaveCSS('color', GOLD);

  await page.screenshot({ path: `${SHOT_DIR}/retro-shell-mobile.png` });
});

test('market screen rows use the retro panel treatment', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Lizenzen' }).click();

  await expect(page.locator('.filter-chip')).not.toHaveCount(0);
  await expect(page.locator('.item-row').first()).toBeVisible();
  await expect(page.locator('.item-row').first()).toHaveCSS('background-color', PANEL);

  await page.screenshot({ path: `${SHOT_DIR}/retro-market-mobile.png` });
});

test('ads and finance screens render with the retro palette', async ({ page }) => {
  await page.goto('./');

  await page.getByRole('button', { name: 'Werbung' }).click();
  await expect(page.getByText('Vertragsangebote')).toBeVisible();
  await page.screenshot({ path: `${SHOT_DIR}/retro-ads-mobile.png` });

  await page.getByRole('button', { name: 'Finanzen' }).click();
  await expect(page.getByText('Kassenbestand')).toBeVisible();
  await expect(page.locator('.card').first()).toHaveCSS('background-color', PANEL);
  await page.screenshot({ path: `${SHOT_DIR}/retro-finance-mobile.png` });
});

test('rivals screen shows retro station cards and badges', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Rivale' }).click();

  await expect(page.getByText('Marktübersicht')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nachrichten' })).toBeVisible();
  await expect(page.locator('.station-card').first()).toBeVisible();
  await expect(page.locator('.badge.you')).toBeVisible();
  await expect(page.locator('.station-card').first()).toHaveCSS('background-color', PANEL);

  await page.screenshot({ path: `${SHOT_DIR}/retro-rivals-mobile.png` });
});

test('keeps every retro-restyled screen free of page overflow at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('./');

  for (const nav of ['Lizenzen', 'Werbung', 'Finanzen', 'Rivale']) {
    await page.getByRole('button', { name: nav }).click();
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(fits, `no page overflow on the ${nav} screen`).toBe(true);
  }

  await page.screenshot({ path: `${SHOT_DIR}/retro-320px.png` });
});

test('captures a desktop-size screenshot of the retro shell', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Lizenzen' }).click();

  await expect(page.locator('.item-row').first()).toBeVisible();
  await page.screenshot({ path: `${SHOT_DIR}/retro-desktop.png`, fullPage: true });
});