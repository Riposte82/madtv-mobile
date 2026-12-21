// Room-entry behaviour required by Simon: selecting a door sends the character
// via walk → lift → walk-to-door, and the illustrated room opens ONLY after the
// door crossing completes. Exiting puts the character back at the doorway.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

interface ObservedWindow extends Window {
  __charPhases?: string[];
}

// Records every data-phase transition of the tower character so the tests can
// assert the exact phase ordering without racing the timers.
function observeCharPhases(): void {
  const win = window as unknown as ObservedWindow;
  const phases: string[] = [];
  win.__charPhases = phases;
  const start = (): void => {
    new MutationObserver((records) => {
      for (const record of records) {
        const value = (record.target as Element).getAttribute('data-phase');
        if (value !== null) phases.push(value);
      }
    }).observe(document.body, {
      attributes: true,
      attributeFilter: ['data-phase'],
      subtree: true,
    });
  };
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
}

async function readCharPhases(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as ObservedWindow).__charPhases ?? []);
}

test('opens the room only after walking to the door and crossing it', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.addInitScript(observeCharPhases);
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  await page.locator('[data-floor-id="channel-0"]').click();

  // While travelling the detail panel shows the travelling hint, not the room.
  await expect(page.locator('.tower-traveling')).toBeVisible();
  await expect(page.getByTestId('room-panel')).toHaveCount(0);

  // Channel 1 (owned) opens the schedule interior once the door is crossed.
  const room = page.getByTestId('room-view');
  await expect(room).toBeVisible({ timeout: 8_000 });
  await expect(room).toHaveAttribute('data-room', 'schedule');
  // The tower section is hidden while the room is open.
  await expect(page.getByTestId('tower-view')).toBeHidden();

  // The full door-crossing sequence ran in order.
  expect(await readCharPhases(page)).toEqual([
    'walkIn',
    'ride',
    'walkToDoor',
    'crossDoor',
    'idle',
  ]);

  await page.screenshot({ path: `${SHOT_DIR}/room-schedule-entered.png` });
});

test('exiting the room leaves the character at the door on the same floor', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  await page.locator('[data-floor-id="channel-0"]').click();
  await expect(page.getByTestId('room-view')).toBeVisible({ timeout: 8_000 });

  await page.getByTestId('room-exit').click();
  await expect(page.getByTestId('room-panel')).toHaveCount(0);
  await expect(page.getByTestId('tower-view')).toBeVisible();

  const character = page.getByTestId('tower-char');
  await expect(character).toHaveAttribute('data-phase', 'idle');
  await expect(character).toHaveAttribute('data-level', '1');
  await expect(character).toHaveAttribute('data-atdoor', 'true');
});

test('re-tapping the floor at the door only crosses the door again', async ({ page }) => {
  await page.addInitScript(observeCharPhases);
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  await page.locator('[data-floor-id="channel-0"]').click();
  await expect(page.getByTestId('room-view')).toBeVisible({ timeout: 8_000 });
  await page.getByTestId('room-exit').click();
  await expect(page.getByTestId('room-panel')).toHaveCount(0);

  // Standing at the door: a re-tap must skip walkIn/ride/walkToDoor.
  await page.locator('[data-floor-id="channel-0"]').click();
  await expect(page.getByTestId('room-view')).toBeVisible({ timeout: 4_000 });

  const phases = await readCharPhases(page);
  expect(phases.slice(-3)).toEqual(['idle', 'crossDoor', 'idle']);
});

test('a locked floor delivers to the lift without a room and ignores re-taps', async ({
  page,
}) => {
  await page.addInitScript(observeCharPhases);
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  // A new game owns two channels; channel-2 is locked and has no room.
  await page.locator('[data-floor-id="channel-2"]').click();

  const character = page.getByTestId('tower-char');
  await expect(character).toHaveAttribute('data-phase', 'idle', { timeout: 6_000 });
  await expect(character).toHaveAttribute('data-level', '3');
  await expect(character).toHaveAttribute('data-atdoor', 'false');
  await expect(page.getByTestId('room-panel')).toHaveCount(0);
  expect(await readCharPhases(page)).toEqual(['walkIn', 'ride', 'idle']);

  // Re-tapping the same locked floor plans nothing at all.
  await page.locator('[data-floor-id="channel-2"]').click();
  await expect(character).toHaveAttribute('data-phase', 'idle');
  await expect(character).toHaveAttribute('data-atdoor', 'false');
  await expect(page.getByTestId('room-panel')).toHaveCount(0);
  expect(await readCharPhases(page)).toEqual(['walkIn', 'ride', 'idle']);
});

test('reduced motion jumps straight into the room', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  await page.locator('[data-floor-id="channel-0"]').click();
  await expect(page.getByTestId('room-view')).toBeVisible({ timeout: 2_000 });

  const character = page.getByTestId('tower-char');
  await expect(character).toHaveAttribute('data-phase', 'idle');
  await expect(character).toHaveAttribute('data-level', '1');
  await expect(character).toHaveAttribute('data-atdoor', 'true');
});

test('the studio opens a dedicated interior while the mast stays outside', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  await page.locator('[data-floor-id="studio"]').click();
  await expect(page.getByTestId('room-view')).toBeVisible({ timeout: 8_000 });
  await expect(page.getByTestId('room-view')).toHaveAttribute('data-room', 'studio');
  await page.getByTestId('room-exit').click();
  await expect(page.getByTestId('room-panel')).toHaveCount(0);

  // The mast is selectable but not walkable: no journey, no room.
  await page.locator('[data-floor-id="mast"]').click();
  const character = page.getByTestId('tower-char');
  await expect(character).toHaveAttribute('data-phase', 'idle');
  await expect(character).toHaveAttribute('data-level', '4');
  await expect(page.getByTestId('room-panel')).toHaveCount(0);
});

test('room gimmicks toggle on and off', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  // Channel 2 (owned) opens the archive interior.
  await page.locator('[data-floor-id="channel-1"]').click();
  await expect(page.getByTestId('room-view')).toBeVisible({ timeout: 8_000 });
  await expect(page.getByTestId('room-view')).toHaveAttribute('data-room', 'archive');

  const gimmick = page.getByTestId('room-gimmick-drawer');
  await expect(gimmick).toHaveAttribute('aria-pressed', 'false');
  await gimmick.click();
  await expect(gimmick).toHaveAttribute('aria-pressed', 'true');
  await expect(gimmick).toHaveClass(/is-on/);
  // The active shake animation keeps the hotspot's bounding box moving, so a
  // second pointer click would wait forever for stability; keyboard activation
  // toggles it just like a second real tap.
  await gimmick.focus();
  await page.keyboard.press('Enter');
  await expect(gimmick).toHaveAttribute('aria-pressed', 'false');
  await expect(gimmick).not.toHaveClass(/is-on/);
});