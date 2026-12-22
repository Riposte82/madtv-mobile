import { german, visit } from './station';
import { expect, test } from '@playwright/test';

const DAY2_HEADER = 'Mittwoch, 2. Januar 1991';

test('switches to the German UI and navigates between screens', async ({ page }) => {
  await german(page);
  await expect(page.locator('.app-name')).toHaveText('Broadcast Madness');
  await expect(page.locator('.header-date')).toHaveText('Dienstag, 1. Januar 1991');

  await visit(page, 'Finanzen');
  await expect(page.getByText('Kassenbestand')).toBeVisible();

  await visit(page, 'Rivale');
  await expect(page.getByText('Marktübersicht')).toBeVisible();
});

test('the game clock advances at 1x and freezes on pause', async ({ page }) => {
  await german(page);
  const clock = page.locator('.header-clock');
  const initial = await clock.textContent();
  expect(initial).not.toBeNull();
  await expect(clock).toHaveText('00:01', { timeout: 5_000 });
  await expect(clock).toHaveText('00:02', { timeout: 5_000 });

  await page.getByRole('button', { name: 'Pause' }).click();
  const frozen = (await clock.textContent()) as string;
  await page.waitForTimeout(3_000);
  await expect(clock).toHaveText(frozen);
});

test('saves a slot, reloads and restores the game state', async ({ page }) => {
  await german(page);
  await visit(page, 'Sendeplan');
  await page.getByTestId('finish-day').click();
  await expect(page.locator('.header-date')).toHaveText(DAY2_HEADER, { timeout: 40_000 });

  await page.getByTestId('menu-open').click();
  await page.getByTestId('save-slot').click();
  await expect(page.locator('[data-slot-key^="save-"]')).toBeVisible();
  await page.getByTestId('save-menu').getByRole('button', { name: 'Schließen', exact: true }).click();

  await page.reload();
  await visit(page, 'Sendeplan');
  await expect(page.locator('.header-date')).toHaveText(DAY2_HEADER);
  await page.getByTestId('finish-day').click();
  await expect(page.locator('.header-date')).not.toHaveText(DAY2_HEADER);

  await page.getByTestId('menu-open').click();
  const savedRow = page.locator('[data-slot-key^="save-"]').first();
  await expect(savedRow).toBeVisible();
  await savedRow.getByRole('button', { name: 'Laden' }).click();

  // The menu closes on a successful load; the restored state is on day 2.
  await expect(page.getByTestId('save-menu')).toBeHidden();
  await expect(page.locator('.header-date')).toHaveText(DAY2_HEADER);
});

test('the app keeps working offline via the service worker', async ({ page, context }) => {
  await german(page);
  await expect(page.locator('.app-name')).toHaveText('Broadcast Madness');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    './manifest.webmanifest',
  );

  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
    timeout: 20_000,
  });

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.app-name')).toHaveText('Broadcast Madness');
  await context.setOffline(false);
});
test('shows the new independent branding without clipping on a 320px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await german(page);
  await expect(page).toHaveTitle('Broadcast Madness — TV Management Simulator');
  const name = page.locator('.app-name');
  await expect(name).toHaveText('Broadcast Madness');
  await expect.poll(() => name.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.getByTestId('menu-open').click();
  const about = page.getByTestId('game-about');
  await expect(about).toContainText('An independent homage to the golden age of TV management games, inspired by Mad TV (1991).');
  await expect(about).toContainText('Keine Verbindung');
});
