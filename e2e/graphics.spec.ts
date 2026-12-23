import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const rooms = [
  ['lobby', 'player-office', 'rivals'],
  ['channel-0', 'schedule', 'schedule'],
  ['channel-1', 'archive', 'market'],
  ['studio', 'studio', 'stats'],
  ['sales', 'sales', 'ads'],
  ['channel-2', 'boss-office', 'finance'],
] as const;

async function audit(page: Page) {
  expect(await page.evaluate(() => {
    const main = document.querySelector('main')!;
    return Math.max(main.scrollWidth - main.clientWidth,
      document.documentElement.scrollWidth - innerWidth);
  })).toBeLessThanOrEqual(1);
  expect(await page.locator('button:visible,select:visible').evaluateAll(nodes =>
    nodes.filter(n => {
      const r = n.getBoundingClientRect();
      return r.width < 44 || r.height < 44 || r.left < -1 || r.right > innerWidth + 1;
    }).map(n => n.outerHTML.slice(0, 100)))).toEqual([]);
}

// Hit the painted door, not just the middle of the floor.
async function enter(page: Page, id: string, touch: boolean) {
  const door = page.locator(`[data-door="${id}"]`);
  await door.scrollIntoViewIfNeeded();
  const r = (await door.boundingBox())!;
  const point = [r.x + r.width / 2, r.y + r.height / 2] as const;
  if (touch) await page.touchscreen.tap(...point);
  else await page.mouse.click(...point);
}

test('painted tower, owned rooms, props and exits at actual control sizes', async ({ page }, info) => {
  test.setTimeout(120_000);
  const touch = !!info.project.use.hasTouch;
  const shot = (name: string) => page.screenshot({
    path: `artifacts/tower-focus/${info.project.name}-${name}.png`, scale: 'css',
  });
  const click = (el: Locator) => touch ? el.tap() : el.click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  if (touch) await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await click(page.getByRole('button', { name: 'Pause', exact: true }));
  await expect(page.locator('.app-nav')).toHaveCount(0);
  await expect(page.getByTestId('tower-view')).toBeVisible();
  await expect(page.locator('.crew').first()).toHaveCSS('animation-name', 'none');
  await audit(page);
  await shot('tower');
  await enter(page, 'channel-2', touch);
  await expect(page.getByTestId('room-panel')).toHaveCount(0);
  await expect(page.getByTestId('tower-char')).toHaveAttribute('data-atdoor', 'false');
  const purchase = page.getByRole('button', { name: /Build another channel/ });
  await expect(purchase).toBeInViewport({ ratio: 0.99 });
  await click(purchase);
  await expect(page.locator('[data-floor-id="channel-2"]')).toBeFocused();
  await expect(page.locator('[data-floor-id="channel-2"]')).toContainText('Boss office');
  for (const [id, room] of rooms) {
    await enter(page, id, touch);
    await expect(page.getByTestId('room-view')).toHaveAttribute('data-room', room);
    await audit(page);
    await expect(page.getByTestId('room-view')).toBeInViewport({ ratio: 0.99 });
    await shot(room);
    for (const object of await page.locator('.room-object').all()) {
      const name = await object.innerText();
      await click(object);
      await expect(page.getByRole('main')).toHaveAccessibleName(name);
      if (room === 'schedule' && name === 'Schedule') await shot('planner');
      await click(page.getByTestId('workflow-back'));
      await expect(page.getByTestId('room-view')).toHaveAttribute('data-room', room);
    }
    const props = page.locator('[data-gimmick]');
    await expect(props).toHaveCount(2);
    for (const prop of await props.all()) {
      const key = await prop.getAttribute('data-gimmick');
      const target = (await prop.boundingBox())!;
      const art = (await page.locator(`[data-prop="${key}"]`).boundingBox())!;
      expect(Math.abs(target.x + target.width/2 - art.x - art.width/2)).toBeLessThan(target.width/5);
      expect(Math.abs(target.y + target.height/2 - art.y - art.height/2)).toBeLessThan(target.height/5);
      await click(prop);
      await expect(prop).toHaveAttribute('aria-pressed', 'true');
      await click(prop);
      await expect(prop).toHaveAttribute('aria-pressed', 'false');
    }
    await click(page.getByTestId('room-exit'));
    await expect(page.getByTestId('tower-char')).toHaveAttribute('data-atdoor', 'true');
  }
  if (touch) {
    await page.setViewportSize({ width: 844, height: 390 });
    await audit(page);
    await shot('landscape');
    await enter(page, 'studio', touch);
    await expect(page.getByTestId('room-view')).toHaveAttribute('data-room', 'studio');
    await audit(page);
    await expect(page.getByTestId('room-view')).toBeInViewport({ ratio: 0.99 });
    await shot('landscape-studio');
  }
});

test('each room opens its working department', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  for (const [id, , department] of rooms) {
    if (id === 'channel-2') {
      await enter(page, id, !!info.project.use.hasTouch);
      await page.getByRole('button', { name: /Build another channel/ }).click();
    }
    await enter(page, id, !!info.project.use.hasTouch);
    const route = page.getByTestId('room-go-' + department);
    const label = await route.innerText();
    await route.click();
    await expect(page.getByRole('main')).toHaveAccessibleName(label);
    await page.getByTestId('workflow-back').click();
    await expect(route).toBeVisible();
    await page.getByTestId('room-exit').click();
    await expect(page.locator(`[data-floor-id="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
});

test('lift carries the operator and only the destination door slides open and shuts', async ({ page }, info) => {
  await page.goto('./');
  await expect(page.getByTestId('tower-view')).toBeVisible();
  const car = page.getByTestId('tower-lift');
  const actor = page.getByTestId('tower-char');
  const start = (await car.boundingBox())!;
  const crew = page.locator('.crew');
  await expect(crew).toHaveCount(3);
  const crewPositions = () => crew.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().x));
  const before = await crewPositions();
  await enter(page, 'studio', !!info.project.use.hasTouch);
  await expect(actor).toHaveAttribute('data-phase', 'walkIn');
  await expect(actor).toHaveAttribute('data-phase', 'ride');
  await expect.poll(async () => (await car.boundingBox())!.y).toBeLessThan(start.y - 5);
  expect(await crewPositions()).not.toEqual(before);
  const riding = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const passenger = box('.tower-char'), lift = box('.tower-lift');
    return [passenger.bottom - lift.bottom, passenger.x + passenger.width/2 - lift.x - lift.width/2];
  });
  for (const diff of riding) expect(Math.abs(diff)).toBeLessThan(2);
  const door = page.locator('[data-door="studio"] .door-leaf');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-door="studio"] .door-leaf')!;
    return el.getBoundingClientRect().right <= el.closest('svg')!.getBoundingClientRect().left + 1;
  });
  await expect(page.locator('[data-motion="enter"]')).toHaveCount(1);
  await page.screenshot({ path: `artifacts/tower-focus/${info.project.name}-crossing.png`, scale: 'css' });
  await page.getByTestId('room-exit').click();
  await expect(page.locator('[data-door="studio"]')).toHaveAttribute('data-motion', 'exit');
  await expect(page.locator('[data-door="studio"]')).toHaveAttribute('data-motion', 'closed');
  await expect(door).toHaveCSS('transform', 'none');
  await expect(actor).toHaveAttribute('data-level', '4');
});

test('fresh install opens in English and keeps both language choices with the same save', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const door = page.locator('[data-floor-id="channel-1"]');
  await expect(page.getByRole('main')).toHaveAccessibleName('Tower');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(door).toHaveAccessibleName('Channel 2 · Archive');
  await button('Pause').click();
  await door.click();
  await button('Licences').click();
  await expect(page.getByRole('heading', { name: /Programme library · North Sea TV/ })).toBeVisible();
  const offer = page.getByTestId('market-title').first();
  const title = await offer.locator('.item-title').innerText();
  await page.getByRole('searchbox').fill(title);
  await expect(offer.locator('.item-title')).toHaveText(title);
  await offer.getByRole('button', { name: 'Schedule' }).click();
  await page.locator('button[data-channel="0"][data-cell="0"]').click();
  await expect(page.getByTestId('sched-block')).toHaveText(title);
  await page.getByTestId('workflow-back').click();
  await expect(page.getByTestId('room-view')).toHaveAttribute('data-room', 'archive');
  await button('Deutsch').click();
  await expect(button('Lizenzen')).toBeVisible();
  await page.reload();
  await expect(door).toHaveAccessibleName('Kanal 2 · Archiv');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(button('Pause')).toHaveAttribute('aria-pressed', 'true');
  await door.click();
  await button('Sendeplan').click();
  await expect(page.getByTestId('sched-block')).toHaveCount(1);
  await button('English').click();
  await expect(page.getByTestId('sched-block')).toHaveText(title);
  await page.reload();
  await expect(door).toHaveAccessibleName('Channel 2 · Archive');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.crt-title')).toHaveText(title);
});

test('studio and roof work by keyboard from day one with a locked third channel', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const studio = page.locator('[data-floor-id="studio"]');
  await studio.press('Enter');
  const slate = page.getByTestId('room-go-production');
  await slate.press('Enter');
  await page.getByRole('button', { name: /Small scale/ }).click();
  await expect(page.getByRole('main')).toContainText('ready in 6 days');
  await page.getByTestId('workflow-back').press('Escape');
  await expect(slate).toBeFocused();
  await page.getByTestId('room-exit').press('Enter');
  await expect(studio).toBeFocused();
  const mast = page.locator('[data-floor-id="mast"]');
  await mast.press('Enter');
  await expect(page.getByRole('main')).toHaveAccessibleName('Transmission');
  const cash = await page.locator('.header-cash').innerText();
  await page.getByRole('button', { name: /Expand reach/ }).click();
  await expect(page.locator('.header-cash')).not.toHaveText(cash, { useInnerText: true });
  await page.getByTestId('workflow-back').click();
  await expect(mast).toBeFocused();
  await expect(page.locator('[data-floor-id="channel-2"]')).toHaveAccessibleName(/locked/);
});

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [568, 320], [1280, 720]] as const) {
  test(`fresh launch devotes the viewport to the building and rooms at ${width}x${height}`, async ({ page }, info) => {
    const touch = !!info.project.use.hasTouch;
    await page.setViewportSize({ width, height });
    await page.goto('./');
    const tower = page.getByTestId('tower-view');
    await expect(tower).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const main = page.getByRole('main');
    const usable = (await main.boundingBox())!;
    expect(usable.height).toBeGreaterThan(height * .82);
    const checkStage = async (scene: Locator) => {
      await audit(page);
      const box = (await scene.boundingBox())!;
      expect(box.width).toBeGreaterThan(width * (width > height ? .75 : .94));
      expect(box.height).toBeGreaterThan(usable.height * .85);
      expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      expect(await main.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
      await expect(page.locator('.tower-detail, .card:visible, .app-nav')).toHaveCount(0);
    };
    await checkStage(tower);
    if (width === 320) await expect(page.locator('.header-short')).toHaveText('1 Jan 91');
    await expect(page.locator('[data-floor-id]')).toHaveCount(7);
    expect(await page.locator('[data-door]').evaluateAll(doors => doors.map(door => {
      const r = door.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)
        ?.closest('[data-floor-id]')?.getAttribute('data-floor-id') === door.getAttribute('data-door');
    }))).toEqual(Array(6).fill(true));
    for (const target of await page.locator('[data-floor-id]').all()) {
      await expect(target).toBeInViewport({ ratio: .99 });
    }
    await page.screenshot({ path: `artifacts/tower-focus/${info.project.name}-fresh-${width}x${height}.png`, scale: 'css' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page, 'lobby', touch);
    const office = page.getByTestId('room-view');
    await expect(office).toBeVisible();
    await checkStage(office);
    await expect(page.getByTestId('room-exit')).toBeInViewport({ ratio: .99 });
    const actor = (await page.locator('.foyer-actor').boundingBox())!;
    const exit = (await page.locator('.corridor-door svg').boundingBox())!;
    expect(actor.x + actor.width / 2).toBeLessThan(exit.x);
    const desk = (await page.locator('.room-art').boundingBox())!;
    expect(desk.width).toBeGreaterThan(width * (width > height ? .51 : .94));
    expect(desk.width / desk.height).toBeCloseTo(5/3, 2);
    await page.getByTestId('room-go-finance').click();
    await expect(main).toHaveAccessibleName('Finance');
    await page.getByTestId('workflow-back').click();
    await expect(office).toBeVisible();
    await page.getByTestId('room-exit').click();
    await expect(tower).toBeVisible();
  });
}

test('walk from film rights to scheduling to advertising, book a campaign and exit', async ({ page }, info) => {
  test.setTimeout(90_000);
  const touch = !!info.project.use.hasTouch;
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const leave = async (room: string, door: string) => {
    await page.getByTestId('workflow-back').click();
    await expect(page.getByTestId('room-view')).toHaveAttribute('data-room', room);
    await page.getByTestId('room-exit').click();
    await expect(page.locator(`[data-floor-id="${door}"]`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(`[data-door="${door}"]`)).toHaveAttribute('data-motion', 'closed');
  };
  await page.goto('./');
  await button('Pause').click();
  const wallet = page.getByTestId('hud-cash');
  const start = await wallet.innerText();
  await enter(page, 'channel-1', touch);
  await page.getByTestId('room-go-market').click();
  await button('Films').click();
  const film = page.getByTestId('market-title').first();
  const title = await film.locator('.item-title').innerText();
  await film.getByRole('button', { name: 'Buy' }).click();
  await expect(wallet).not.toHaveText(start, { useInnerText: true });
  await expect(page.locator('.placing-banner')).toContainText(title);
  // Decline immediate placement. Carry the licence back to the planner in the tower.
  await leave('archive', 'channel-1');

  await enter(page, 'channel-0', touch);
  await page.getByTestId('room-go-schedule').click();
  await button('Choose title').click();
  await button('Mine').click();
  await page.getByTestId('market-title').filter({ hasText: title }).getByRole('button', { name: 'Schedule' }).click();
  await page.locator('button[data-channel="0"][data-cell="32"]').click();
  await expect(page.getByTestId('sched-block')).toHaveText(title);
  await leave('schedule', 'channel-0');

  await enter(page, 'sales', touch);
  await page.getByTestId('room-go-ads').click();
  await expect(page.getByText('Comet Corner')).toBeVisible();
  await button('Sign').click();
  await expect(page.getByTestId('active-contract')).toContainText('0/4');
  await leave('sales', 'sales');
  await expect(page.getByTestId('tower-char')).toHaveAttribute('data-level', '5');
  await expect(page.locator('[data-floor-id="channel-2"]')).toHaveAccessibleName(/locked/);
  await enter(page, 'channel-0', touch);
  await page.getByTestId('room-go-schedule').click();
  await expect(page.getByTestId('sched-block')).toHaveAttribute('data-ads', '1');
  await leave('schedule', 'channel-0');
});

test('the 1× minute stays synchronized inside a room and freezes on pause', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.locator('[data-floor-id="lobby"]').click();
  await expect(page.getByTestId('room-view')).toBeVisible();
  const clocks = () => page.locator('.header-clock, [data-testid="hud-clock"]').allTextContents();
  const [start] = await clocks();
  await expect.poll(clocks).not.toEqual([start, start]);
  const [minute, broadcast] = await clocks();
  expect(minute).toBe(broadcast);
  expect(Number(minute!.slice(-2))).toBe(Number(start!.slice(-2)) + 1);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const frozen = await clocks();
  await page.getByTestId('room-exit').click();
  await page.waitForTimeout(1200);
  expect(await clocks()).toEqual(frozen);
});
