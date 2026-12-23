// Optional upgrade regression. Keep the unmodified 6170c5a production build
// under artifacts/tower-focus/base-6170c5a and build the candidate into dist.
// Run separately from Playwright's server. Both builds use the same local scope.
import { preview } from 'vite';
import { chromium, expect } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';

const base = '/madtv-mobile/';
const port = Number(process.env.E2E_PORT ?? 4174);
const url = `http://127.0.0.1:${port}${base}`;
const previous = 'artifacts/tower-focus/base-6170c5a';
const revision = dir => readFileSync(dir + '/sw.js', 'utf8').match(/prefix \+ '([a-f0-9]{20})'/)[1];
expect(revision(previous)).not.toBe(revision('dist'));
mkdirSync('artifacts/tower-focus', { recursive: true });
const launch = outDir => preview({ configFile: false, base, build: { outDir },
  preview: { host: '127.0.0.1', port, strictPort: true, open: false } });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true,
  isMobile: true, locale: 'de-DE', reducedMotion: 'reduce' });
let server;
try {
  server = await launch(previous);
  const old = await context.newPage();
  await old.goto(url);
  await old.waitForFunction(() => !!navigator.serviceWorker.controller);
  await expect(old.locator('.tower-detail')).toBeVisible();
  await old.getByRole('button', { name: 'Deutsch', exact: true }).tap();
  await old.locator('[data-floor-id="channel-0"]').tap();
  await old.getByTestId('room-go-schedule').tap();
  await old.getByRole('button', { name: 'Kostenlos auffüllen' }).tap();
  await expect(old.locator('.header-clock')).not.toHaveText('00:00');
  await old.getByRole('button', { name: 'Pause', exact: true }).tap();
  const time = await old.locator('.header-clock').innerText();
  const wallet = await old.locator('.header-cash').innerText();
  const lineup = await old.getByTestId('sched-block').allTextContents();
  expect(lineup.length).toBeGreaterThan(0);
  await old.getByTestId('menu-open').tap();
  await old.getByTestId('save-slot').tap();
  await expect(old.locator('[data-slot-key^="save-"]')).toHaveCount(1);
  await old.getByTestId('save-menu').getByRole('button', { name: 'Schließen', exact: true }).tap();
  const keys = page => page.evaluate(() => caches.keys());
  const name = dir => 'senderhaus:' + url + ':' + revision(dir);
  expect(await keys(old)).toEqual([name(previous)]);
  await server.close();
  server = await launch('dist');
  await old.evaluate(async () => { const r = await navigator.serviceWorker.ready; await r.update(); });
  await old.waitForFunction(async () => (await navigator.serviceWorker.ready).waiting?.state === 'installed');
  expect(await keys(old)).toEqual(expect.arrayContaining([name(previous), name('dist')]));
  await expect(old.getByTestId('sched-block')).toHaveText(lineup);
  console.log('Update waiting, original client still active', revision(previous), revision('dist'));
  // Releasing the last old client lets the waiting worker activate.
  await old.close();
  await context.setOffline(true);
  const page = await context.newPage();
  await page.clock.install();
  await page.goto(url);
  await expect(page.getByTestId('tower-view')).toBeVisible();
  await expect(page.locator('.tower-detail')).toHaveCount(0);
  await expect(page.locator('[data-floor-id="sales"]')).toBeVisible();
  expect(await keys(page)).toEqual([name('dist')]);
  // Both the automatic restore and loading a manual slot must land in the tower.
  const checkSave = async () => {
    await expect(page.getByTestId('tower-view')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pause', exact: true})).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.header-clock')).toHaveText(time);
    await expect(page.locator('.header-cash')).toHaveText(wallet, { useInnerText: true });
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await page.locator('[data-floor-id="channel-0"]').tap();
    await page.getByTestId('room-go-schedule').tap();
    await expect(page.getByTestId('sched-block')).toHaveText(lineup);
  };
  await checkSave();
  console.log('Offline launch of new build from previous autosave', time, lineup.length, 'blocks');
  await page.getByTestId('finish-day').tap();
  await expect(page.locator('.header-clock')).not.toHaveText(time);
  await page.getByTestId('menu-open').tap();
  await page.locator('[data-slot-key^="save-"]').getByRole('button', { name: 'Laden' }).tap();
  await checkSave();
  await page.screenshot({ path: 'artifacts/tower-focus/offline-restored.png' });
  await page.getByTestId('workflow-back').tap();
  await page.screenshot({ path: 'artifacts/tower-focus/offline-board.png' });
  await page.getByTestId('room-exit').tap();
  await expect(page.getByTestId('hud-clock')).toHaveText(time);
  await page.screenshot({ path: 'artifacts/tower-focus/offline-tower.png' });

  console.log('Old manual slot loaded, wallet, clock, lineup and illustrated navigation verified offline');
  await page.getByRole('button', { name: 'English' }).tap();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('button', { name: '8×', exact: true }).tap();
  // Advance 432 game minutes through sunrise without a seven-minute wall-clock wait.
  await page.clock.runFor(54_000);
  await page.getByRole('button', { name: 'Pause', exact: true }).tap();
  const dayTime = await page.locator('.header-clock').innerText();
  await expect(page.getByTestId('hud-clock')).toHaveText(dayTime);
  expect(Number(dayTime.slice(0, 2))).toBeGreaterThanOrEqual(7);
  await page.screenshot({ path: 'artifacts/tower-focus/offline-day.png' });
  console.log('English daylight scene at 8x then paused, synchronized at', dayTime);
} finally {
  await browser.close();
  await server?.close();
}
