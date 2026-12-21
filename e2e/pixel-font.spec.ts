import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

test('the pixel font loads and is applied to display text only', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');

  // The OFL font actually loads (not just a fallback declaration).
  await expect
    .poll(() => page.evaluate(() => document.fonts.check('11px "Press Start 2P"')), {
      timeout: 10_000,
    })
    .toBe(true);

  // Display text uses the pixel font.
  await expect(page.locator('.app-name')).toHaveCSS('font-family', /Press Start 2P/);
  await expect(page.locator('.header-clock')).toHaveCSS('font-family', /Press Start 2P/);
  await expect(page.locator('.header-cash')).toHaveCSS('font-family', /Press Start 2P/);

  // Body copy stays on the readable system stack.
  await expect(page.locator('body')).not.toHaveCSS('font-family', /Press Start 2P/);

  await page.screenshot({ path: `${SHOT_DIR}/pixel-font-mobile.png` });
});

test('the building HUD uses the pixel font without overflow at 320px', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await expect
    .poll(() => page.evaluate(() => document.fonts.check('9px "Press Start 2P"')), {
      timeout: 10_000,
    })
    .toBe(true);
  await page.getByRole('button', { name: 'Ausbau' }).click();

  await expect(page.getByTestId('tower-hud')).toBeVisible();
  await expect(page.locator('.hud-stat').first()).toHaveCSS('font-family', /Press Start 2P/);
  await expect(page.locator('.hud-crt-label')).toHaveCSS('font-family', /Press Start 2P/);

  // Nothing overflows the narrowest supported screen.
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    )
    .toBe(true);

  await page.screenshot({ path: `${SHOT_DIR}/pixel-font-hud-320.png` });
});