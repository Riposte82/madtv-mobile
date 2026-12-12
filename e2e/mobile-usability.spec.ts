import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const SHOT_DIR = 'artifacts/visual';

const NAV_BUTTONS = ['Sendeplan', 'Lizenzen', 'Werbung', 'Finanzen', 'Ausbau', 'Rivale', 'Statistik'];

/**
 * Touch-target audit (MASTER_SPEC §19): every rendered button/select must be
 * at least 44×44 CSS px and must not be clipped by the viewport.
 *
 * Documented allowlist:
 * - `.cell` / `.block` — the schedule board is a dense 48-slot grid of
 *   26×32 px cells inside a horizontally scrolling container. Enlarging them
 *   to 44 px would destroy the time-axis layout; selection works via
 *   tap-to-select plus the detail sheet (see MASTER_SPEC §7).
 * - `.room-hotspot` — optional decorative gag props sized to regions of the
 *   room artwork (6–10 % width); they are never required for progression.
 *
 * The clipping check only applies to controls outside horizontally
 * scrollable ancestors (e.g. the filter-chip row): those are reachable by
 * scrolling, so extending past the viewport edge is not a defect.
 */
async function auditTouchTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const allowlist = '.cell, .block, .room-hotspot';
    const problems: string[] = [];
    const els = Array.from(document.querySelectorAll('button, select'));
    for (const el of els) {
      if (el.closest(allowlist) !== null) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const label =
        el.tagName.toLowerCase() +
        (typeof el.className === 'string' && el.className.trim().length > 0
          ? `.${el.className.trim().split(/\s+/).join('.')}`
          : '');
      if (rect.width < 44 || rect.height < 44) {
        problems.push(
          `${label} is ${Math.round(rect.width)}×${Math.round(rect.height)} (minimum 44×44)`,
        );
      }
      if (rect.left < -1 || rect.right > window.innerWidth + 1) {
        let node: HTMLElement | null = el.parentElement;
        let scrollableAncestor = false;
        while (node !== null && node !== document.body) {
          const overflowX = getComputedStyle(node).overflowX;
          if (overflowX === 'auto' || overflowX === 'scroll') {
            scrollableAncestor = true;
            break;
          }
          node = node.parentElement;
        }
        if (!scrollableAncestor) {
          problems.push(`${label} is clipped horizontally`);
        }
      }
    }
    return problems;
  });
}

test('every control meets the 44 px touch minimum on all screens', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.goto('/');

  for (const nav of NAV_BUTTONS) {
    await page.getByRole('button', { name: nav }).click();
    const problems = await auditTouchTargets(page);
    expect(problems, `touch targets on the ${nav} screen`).toEqual([]);
  }

  await page.screenshot({ path: `${SHOT_DIR}/mobile-touch-audit-390.png` });

  // The save menu overlay carries its own action buttons.
  await page.getByTestId('menu-open').click();
  await expect(page.getByTestId('save-menu')).toBeVisible();
  const menuProblems = await auditTouchTargets(page);
  expect(menuProblems, 'touch targets in the save menu').toEqual([]);
  await page.getByTestId('save-menu').getByRole('button', { name: 'Schließen' }).click();
});

test('keeps every screen free of overflow and clipping at 320 px', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');

  for (const nav of NAV_BUTTONS) {
    await page.getByRole('button', { name: nav }).click();
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(fits, `no page overflow on the ${nav} screen`).toBe(true);
    const problems = await auditTouchTargets(page);
    expect(problems, `no clipped or undersized controls on ${nav} at 320 px`).toEqual([]);
  }

  await page.screenshot({ path: `${SHOT_DIR}/mobile-usability-320.png` });
});

test('supports landscape orientation without breaking the layout', async ({ page }) => {
  mkdirSync(SHOT_DIR, { recursive: true });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');

  await expect(page.locator('.app-header')).toBeVisible();
  await expect(page.locator('.app-nav')).toBeVisible();

  for (const nav of NAV_BUTTONS) {
    await page.getByRole('button', { name: nav }).click();
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(fits, `no page overflow in landscape on the ${nav} screen`).toBe(true);
  }

  // Header controls must stay fully reachable in landscape too.
  const problems = await auditTouchTargets(page);
  expect(problems, 'no clipped or undersized controls in landscape').toEqual([]);

  await page.screenshot({ path: `${SHOT_DIR}/mobile-landscape-844x390.png` });
});