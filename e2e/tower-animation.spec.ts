import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

test('the tower view loads the supplied tower artwork as its backdrop', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  const art = page.locator('.tower-art-bg');
  await expect(art).toBeVisible();
  await expect(art).toHaveAttribute('src', '/assets/generated/tower.webp');
  // The image really decoded (the broken-artwork fallback is not shown).
  await expect
    .poll(() => art.evaluate((el) => (el as HTMLImageElement).naturalWidth), { timeout: 5_000 })
    .toBeGreaterThan(0);

  await page.screenshot({ path: `${SHOT_DIR}/tower-artwork.png` });
});

test('the employee switches to the walk cycle while moving and idles afterwards', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  const character = page.getByTestId('tower-char');
  await expect(character).toHaveAttribute('data-phase', 'idle');
  await expect(page.locator('.tower-char-walking')).toHaveCount(0);

  // Idle employee also blinks.
  await expect(character.locator('.tower-emp-eye')).toHaveCSS('animation-name', 'emp-blink');

  // Studio is four floors up: walkIn, ride, walkToDoor, crossDoor.
  await page.locator('[data-floor-id="studio"]').click();

  // During walkIn/walkToDoor the walking class activates the leg/arm cycle.
  await expect(page.locator('.tower-char-walking')).toHaveCount(1, { timeout: 5_000 });
  await page.screenshot({ path: `${SHOT_DIR}/tower-walk-cycle.png` });

  const leg = character.locator('.tower-emp-leg-l');
  await expect
    .poll(() => leg.evaluate((el) => getComputedStyle(el).animationName), { timeout: 5_000 })
    .toBe('emp-step-l');

  // The journey finishes back at idle with no walk cycle (the office interior
  // opens after the door crossing; room coverage lives in room-entry.spec.ts).
  await expect(character).toHaveAttribute('data-phase', 'idle', { timeout: 6_000 });
  await expect(page.locator('.tower-char-walking')).toHaveCount(0);
});