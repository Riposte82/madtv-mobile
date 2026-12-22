import { german, visit } from './station';
import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

test('shows the retro schedule board with daypart band and meter', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await german(page);
  await visit(page, 'Sendeplan');

  await expect(page.getByTestId('sched-board')).toBeVisible();
  await expect(page.locator('.daypart')).toHaveCount(4);
  await expect(page.locator('.daypart-row')).toContainText('Prime Time');
  await expect(page.locator('.daypart-row')).toContainText('Spätabend');
  // A fresh station has no airtime yet, so the meter shows the required shortfall.
  await expect(page.locator('.meter')).toContainText('Pflicht-Sendezeit');

  await page.screenshot({ path: `${SHOT_DIR}/schedule-mobile.png` });
});

test('places a free programme from the market and opens its sheet', async ({ page }) => {
  await german(page);
  await visit(page, 'Lizenzen');
  await page.getByRole('button', { name: 'Gratis' }).click();
  await page.getByRole('button', { name: 'Planen' }).first().click();

  // The app switched back to the schedule screen with the placing banner active.
  await expect(page.locator('.placing-banner')).toBeVisible();
  await expect(page.locator('.grid-track')).toHaveClass(/placing/);

  await page.locator('button.cell').first().click();
  const block = page.getByTestId('sched-block');
  await expect(block).toBeVisible();
  await expect(block).toHaveAttribute('data-owned', 'false');

  await block.click();
  await expect(page.locator('.sheet')).toBeVisible();
  await expect(page.locator('.sheet')).toContainText('Qualität');
  await page.screenshot({ path: `${SHOT_DIR}/schedule-sheet.png` });

  await page.locator('.sheet').getByRole('button', { name: 'Schließen', exact: true }).click();
  await expect(page.locator('.sheet')).toHaveCount(0);
});

test('marks scheduled blocks with an ad-slot badge attribute', async ({ page }) => {
  await german(page);
  await visit(page, 'Lizenzen');
  await page.getByRole('button', { name: 'Gratis' }).click();
  await page.getByRole('button', { name: 'Planen' }).first().click();

  await page.locator('button.cell').first().click();
  // The data-ads attribute is always present; which contracts qualify depends
  // on random offer thresholds and is covered by the unit tests.
  await expect(page.getByTestId('sched-block')).toHaveAttribute('data-ads', /\d+/);
});

test('previews signed ad contracts on the schedule screen', async ({ page }) => {
  test.setTimeout(120_000);
  await german(page);
  await visit(page, 'Sendeplan');
  for (let day = 0; day < 3; day++) await page.getByTestId('finish-day').click();
  // Regular contract offers appear on day 4 (nextContractDay = 3, refreshed at day end).
  await expect(page.locator('.header-date')).toHaveText('Freitag, 4. Januar 1991', {
    timeout: 90_000,
  });
  await page.getByRole('button', { name: 'Pause' }).click();

  await visit(page, 'Werbung');
  const offerRow = page.locator('.item-row').first();
  await expect(offerRow).toBeVisible();
  const advertiser = await offerRow.locator('.item-title').textContent();
  expect(advertiser).toBeTruthy();
  await page.getByRole('button', { name: 'Kontrahieren' }).first().click();

  await visit(page, 'Sendeplan');
  const strip = page.getByTestId('sched-ad-plan');
  await expect(strip).toBeVisible();
  await expect(strip).toContainText(advertiser ?? '');
  await expect(strip).toContainText('Frist');
  await expect(strip).toContainText('0/');
  await page.screenshot({ path: `${SHOT_DIR}/schedule-ads.png` });
});

test('captures a desktop-size screenshot of the schedule board', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await german(page);
  await visit(page, 'Sendeplan');

  await expect(page.getByTestId('sched-board')).toBeVisible();
  await page.screenshot({ path: `${SHOT_DIR}/schedule-desktop.png`, fullPage: true });
});

test('keeps the schedule board scrollable without page overflow at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await german(page);
  await visit(page, 'Sendeplan');

  const board = page.getByTestId('sched-board');
  await expect(board).toBeVisible();
  // The 48-cell track is wider than the viewport and scrolls inside the board frame.
  const scrolls = await board.evaluate((node) => node.scrollWidth > node.clientWidth);
  expect(scrolls).toBe(true);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(overflow).toBe(true);

  await page.screenshot({ path: `${SHOT_DIR}/schedule-320px.png` });
});
