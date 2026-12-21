import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';
const DAY2_HEADER = 'Mittwoch, 2. Januar 1991';

test('shows the empty state before the first day is resolved', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Statistik' }).click();
  await expect(page.getByRole('heading', { name: 'Statistiken' })).toBeVisible();
  await expect(page.getByText('Senderwert')).toBeVisible();
  await expect(page.getByText('Noch keine Tageswerte')).toBeVisible();
  await expect(page.locator('.chart-svg')).toHaveCount(0);
});

test('plots charts after the first resolved day and the range chips toggle', async ({ page }) => {
  await page.goto('./');
  // 4x speed resolves a full game day in ~12 s of wall clock.
  await page.getByRole('button', { name: '4×' }).click();
  await expect(page.locator('.header-date')).toHaveText(DAY2_HEADER, { timeout: 40_000 });

  await page.getByRole('button', { name: 'Statistik' }).click();
  // One data point: markers render, the line appears from day 2 on.
  await expect(
    page.locator('[data-testid="chart-viewers"] .chart-svg circle').first(),
  ).toBeVisible();
  await expect(page.locator('[data-testid="chart-market-share"]')).toBeVisible();
  await expect(page.locator('[data-testid="chart-money"]')).toBeVisible();
  await expect(page.locator('[data-testid="chart-cash"]')).toBeVisible();
  await expect(page.getByText('Noch keine Tageswerte')).toBeHidden();

  // The 90-day range is the default selection.
  await expect(page.getByRole('button', { name: '90 T.' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: '30 T.' }).click();
  await expect(page.getByRole('button', { name: '30 T.' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: '90 T.' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(
    page.locator('[data-testid="chart-cash"] .chart-svg circle').first(),
  ).toBeVisible();
});

test('fits the 320 px viewport with charts rendered', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await page.getByRole('button', { name: '4×' }).click();
  await expect(page.locator('.header-date')).toHaveText(DAY2_HEADER, { timeout: 40_000 });

  await page.getByRole('button', { name: 'Statistik' }).click();
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(fits).toBe(true);
  await page.screenshot({ path: `${SHOT_DIR}/stats-320.png` });
});