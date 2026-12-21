import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

test('shows the tower, HUD and lobby details on the building screen', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  await expect(page.getByTestId('building-screen')).toBeVisible();
  await expect(page.getByTestId('tower-view')).toBeVisible();

  // Six floors: lobby, three channel floors, studio, mast.
  await expect(page.locator('.tower-floor')).toHaveCount(6);

  // The lobby is selected by default and the detail panel describes it.
  await expect(page.locator('[data-floor-id="lobby"]')).toHaveAttribute(
    'data-selected',
    'true',
  );
  await expect(page.getByTestId('tower-detail')).toContainText('Foyer');
  await expect(page.getByTestId('tower-detail')).toContainText('Tägliche Kosten');

  // HUD shows cash and the day-1 "no data yet" viewer fallback.
  await expect(page.getByTestId('hud-cash')).toContainText('€');
  await expect(page.getByTestId('hud-viewers')).toHaveText('noch keine Daten');
  await expect(page.getByTestId('hud-clock')).toHaveText(/\S+/);

  await page.screenshot({ path: `${SHOT_DIR}/building-initial.png` });
});

test('selecting a floor moves the character and updates the detail panel', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();
  const character = page.getByTestId('tower-char');
  await expect(character).toHaveAttribute('data-level', '0');

  await page.locator('[data-floor-id="studio"]').click();
  await expect(page.locator('[data-floor-id="studio"]')).toHaveAttribute(
    'data-selected',
    'true',
  );
  await expect(page.getByTestId('tower-detail')).toContainText('Studio');
  // walkIn → ride → walk-to-door → door crossing; the character ends on the
  // studio floor (level 4) and the office interior opens after the crossing.
  await expect(character).toHaveAttribute('data-level', '4', { timeout: 5_000 });
  await expect(page.getByTestId('room-view')).toBeVisible({ timeout: 5_000 });
  await page.getByTestId('room-exit').click();
  await expect(page.getByTestId('room-panel')).toHaveCount(0);

  await page.locator('[data-floor-id="channel-0"]').click();
  await expect(page.locator('[data-floor-id="channel-0"]')).toHaveAttribute(
    'data-selected',
    'true',
  );
  await expect(page.getByTestId('tower-detail')).toContainText('Kanal 1');
  await expect(character).toHaveAttribute('data-level', '1', { timeout: 5_000 });
  // Channel 1 opens its schedule interior; step back out to the tower.
  await expect(page.getByTestId('room-view')).toBeVisible({ timeout: 5_000 });
  await page.getByTestId('room-exit').click();
  await expect(page.getByTestId('room-panel')).toHaveCount(0);

  // Keyboard activation works as well (Enter on the mast).
  await page.locator('[data-floor-id="mast"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-floor-id="mast"]')).toHaveAttribute(
    'data-selected',
    'true',
  );

  await page.screenshot({ path: `${SHOT_DIR}/building-studio-selected.png` });
});

test('every floor tap target is at least 44 px tall on a phone viewport', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();
  const floors = page.locator('.tower-floor');
  await expect(floors).toHaveCount(6);
  const heights = await floors.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().height),
  );
  for (const height of heights) {
    expect(height).toBeGreaterThanOrEqual(44);
  }
});

test('captures a desktop-size screenshot for visual comparison', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  await expect(page.getByTestId('tower-view')).toBeVisible();
  await page.screenshot({ path: `${SHOT_DIR}/building-desktop.png`, fullPage: true });
});

test('keeps the tower layout usable at a 320 px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  await expect(page.getByTestId('tower-view')).toBeVisible();
  await expect(page.getByTestId('tower-hud')).toBeVisible();
  // The artwork scales down with the panel instead of overflowing horizontally.
  const art = page.locator('.tower-art');
  const box = await art.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width).toBeLessThanOrEqual(320);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(overflow).toBe(true);

  await page.screenshot({ path: `${SHOT_DIR}/building-320px.png` });
});
// Both live clocks must show the exact same minute, not a half-hour block.
test('keeps the tower HUD and header synchronized minute by minute', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Ausbau' }).click();
  const header = page.locator('.header-clock');
  const hud = page.getByTestId('hud-clock');
  const before = await header.innerText();
  await expect(hud).toHaveText(before);
  expect(before).toMatch(/^\d{2}:\d{2}$/);
  const [hours = 0, minutes = 0] = before.split(':').map(Number);
  const next = (hours * 60 + minutes + 1) % 1440;
  const nextText = `${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`;
  await page.getByRole('button', { name: '1×', exact: true }).click();
  await expect(header).toHaveText(nextText, { timeout: 5000 });
  await expect(hud).toHaveText(nextText, { timeout: 5000 });
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const stopped = await header.innerText();
  await expect(hud).toHaveText(stopped);
  await page.waitForTimeout(1200);
  await expect(header).toHaveText(stopped);
  await expect(hud).toHaveText(stopped);
});
