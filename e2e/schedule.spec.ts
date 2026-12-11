import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

test('shows the retro schedule board with daypart band and meter', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.goto('/');

  await expect(page.getByTestId('sched-board')).toBeVisible();
  await expect(page.locator('.daypart')).toHaveCount(4);
  await expect(page.locator('.daypart-row')).toContainText('Prime Time');
  await expect(page.locator('.daypart-row')).toContainText('Spätababend');
  // A fresh station has no airtime yet, so the meter shows the required shortfall.
  await expect(page.locator('.meter')).toContainText('Pflicht-Sendezeit');

  await page.screenshot({ path: `${SHOT_DIR}/schedule-mobile.png` });
});

test('places a free programme from the market and opens its sheet', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Lizenzen' }).click();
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

  await page.getByRole('button', { name: 'Schließen' }).click();
  await expect(page.locator('.sheet')).toHaveCount(0);
});

test('captures a desktop-size screenshot of the schedule board', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  await expect(page.getByTestId('sched-board')).toBeVisible();
  await page.screenshot({ path: `${SHOT_DIR}/schedule-desktop.png`, fullPage: true });
});

test('keeps the schedule board scrollable without page overflow at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');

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