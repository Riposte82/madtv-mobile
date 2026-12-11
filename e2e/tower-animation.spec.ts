import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

test('the lobby shows the receptionist NPC colleague', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ausbau' }).click();

  const npc = page.getByTestId('tower-npc');
  await expect(npc).toHaveCount(1);
  await expect(npc).toBeVisible();

  // The NPC shares the employee sprite: it blinks while idle.
  await expect(npc.locator('.tower-emp-eye')).toHaveCSS('animation-name', 'emp-blink');

  await page.screenshot({ path: `${SHOT_DIR}/tower-npc-lobby.png` });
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

  // Studio is four floors up: walkIn, ride, walkOut.
  await page.locator('[data-floor-id="studio"]').click();

  // During walkIn/walkOut the walking class activates the leg/arm cycle.
  await expect(page.locator('.tower-char-walking')).toHaveCount(1, { timeout: 5_000 });
  await page.screenshot({ path: `${SHOT_DIR}/tower-walk-cycle.png` });

  const leg = character.locator('.tower-emp-leg-l');
  await expect
    .poll(() => leg.evaluate((el) => getComputedStyle(el).animationName), { timeout: 5_000 })
    .toBe('emp-step-l');

  // The journey finishes back at idle with no walk cycle.
  await expect(character).toHaveAttribute('data-phase', 'idle', { timeout: 6_000 });
  await expect(page.locator('.tower-char-walking')).toHaveCount(0);
});