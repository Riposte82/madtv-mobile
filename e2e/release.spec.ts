import { german, visit } from './station';
import { expect, test } from '@playwright/test';

test('buy, place, book a campaign, collect cash and reopen the same day', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await german(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('Pause').click();
  const wallet = page.locator('.header-cash');
  const start = await wallet.innerText();
  await visit(page, 'Lizenzen');
  await button('Spielfilme').click();
  const offer = page.getByTestId('market-title').first();
  await expect(offer).toContainText(/(90|120) Min/);
  const title = await offer.locator('.item-title').innerText();
  await offer.getByRole('button', { name: 'Kaufen' }).click();
  await expect(wallet).not.toHaveText(start, { useInnerText: true });
  await expect(page.locator('.placing-banner')).toContainText(title);
  await page.locator('button[data-channel="0"][data-cell="32"]').click();
  const block = page.locator('[data-owned="true"][data-cell="32"]');
  await expect(block).toContainText(title);
  const before = await wallet.innerText();
  await page.getByTestId('workflow-back').click();
  await expect(page.getByTestId('room-view')).toHaveAttribute('data-room', 'archive');

  await visit(page, 'Werbung');
  await expect(page.getByText('Kiosk Komet')).toBeVisible();
  await expect(page.getByText('im Plan passend: 1')).toBeVisible();
  await button('Kontrahieren').click();
  await expect(page.getByTestId('active-contract')).toContainText('0/4');
  await visit(page, 'Sendeplan');
  await expect(block).toHaveAttribute('data-ads', '1');
  await page.getByTestId('finish-day').click();
  await expect(page.getByTestId('last-result')).toContainText('950');
  await expect(page.getByTestId('sched-ad-row')).toContainText('1/4');
  const amount = (text: string) => Number(text.replace(/[^0-9]/g, ''));
  const paid = await wallet.innerText();
  expect(amount(paid)).toBeGreaterThan(amount(before));
  await visit(page, 'Finanzen');
  await expect(page.getByText(/Werbung Kiosk Komet/)).toBeVisible();
  await expect(page.getByText(/Lizenz ·/)).toBeVisible();

  await page.reload();
  await visit(page, 'Sendeplan');
  await expect(wallet).toHaveText(paid, { useInnerText: true });
  await expect(button('Pause')).toHaveAttribute('aria-pressed', 'true');
  await expect(block).toContainText(title);
  await expect(page.getByTestId('sched-ad-row')).toContainText('1/4');
  await button('Kostenlos auffüllen').click();
  await expect(page.locator('.meter')).toContainText('erfüllt');
  await page.getByTestId('finish-day').click();
  await expect(page.getByTestId('last-result')).toContainText(/2[.\s]?850/);
  await expect(page.getByTestId('sched-ad-row')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('pick slots in landscape and keep the time axis aligned through removal', async ({ page }, info) => {
  const mobile = !!info.project.use.hasTouch;
  if (mobile) await page.setViewportSize({ width: 844, height: 390 });
  await german(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  await visit(page, 'Sendeplan');
  for (const cell of [0, 5]) {
    const slot = page.locator(`[data-channel="0"][data-cell="${cell}"]`);
    if (mobile) await slot.tap();
    else { await slot.focus(); await page.keyboard.press('Enter'); }
    await page.getByRole('button', { name: 'Gratis', exact: true }).click();
    await page.getByRole('button', { name: 'Planen', exact: true }).first().click();
    const block = page.locator(`[data-testid="sched-block"][data-cell="${cell}"]`);
    await expect(block).toBeVisible();
    const time = page.locator('.time-row .cell').nth(cell);
    expect((await block.boundingBox())!.x).toBeCloseTo((await time.boundingBox())!.x, 0);
    expect((await block.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  }
  await page.getByTestId('sched-block').first().click();
  await page.getByRole('button', { name: 'Entfernen' }).click();
  await expect(page.getByTestId('sched-block')).toHaveCount(1);
  await expect(page.getByTestId('sched-block')).toHaveAttribute('data-cell', '5');
  await page.getByTestId('menu-open').click();
  await expect(page.getByTestId('save-slot')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('save-menu')).toHaveCount(0);
});

test('scoped shell, install icons, offline reload and department navigation', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await german(page);
  await expect(page.locator('.app-name')).toBeVisible();
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(new URL(scope).pathname).toBe('/madtv-mobile/');
  const manifest = await page.evaluate(async () => (await fetch('./manifest.webmanifest')).json());
  expect(new URL(manifest.start_url, scope).href).toBe(scope);
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  await page.getByRole('button', { name: 'Pause' }).click();
  await visit(page, 'Sendeplan');
  await page.getByRole('button', { name: 'Kostenlos auffüllen' }).click();
  await page.getByTestId('finish-day').click();
  await expect(page.getByTestId('last-result')).toBeVisible();
  await context.setOffline(true);
  try {
    await page.reload();
    await visit(page, 'Sendeplan');
    await expect(page.locator('.meter')).toContainText('erfüllt');
    await visit(page, 'Ausbau');
    await page.locator('[data-floor-id="channel-1"]').click();
    await expect(page.getByTestId('room-view')).toHaveAttribute('data-room', 'archive');
    await page.getByTestId('room-go-market').click();
    await expect(page.getByTestId('market-title').first()).toBeVisible();
    await visit(page, 'Ausbau');
    await page.locator('[data-floor-id="lobby"]').click();
    await page.getByTestId('room-go-ads').click();
    await page.getByRole('button', { name: 'Kontrahieren' }).first().click();
    await page.reload();
    await visit(page, 'Sendeplan');
    await expect(page.getByTestId('sched-ad-row')).toContainText('Kiosk Komet');
    expect(await page.evaluate(async () => {
      const icon = new Image();
      icon.src = './apple-touch-icon.png';
      await icon.decode();
      return icon.naturalWidth;
    })).toBe(180);
  } finally {
    await context.setOffline(false);
  }
});
