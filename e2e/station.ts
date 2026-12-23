import { expect, type Page } from '@playwright/test';

// Exercise the real language switch. A reload in the same context must keep it.
export async function german(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Deutsch', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
}

const departments: Record<string, [string, string]> = {
  Sendeplan: ['channel-0', 'schedule'],
  Lizenzen: ['channel-1', 'market'],
  Werbung: ['sales', 'ads'],
  Finanzen: ['lobby', 'finance'],
  Rivale: ['lobby', 'rivals'],
  Statistik: ['lobby', 'stats'],
  Produktion: ['studio', 'production'],
};

export async function visit(page: Page, name: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByTestId('building-screen')).toBeAttached();
  const back = page.getByTestId('workflow-back');
  if (await back.isVisible()) await back.click();
  const exit = page.getByTestId('room-exit');
  if (await exit.isVisible()) await exit.click();
  await expect(page.getByTestId('tower-view')).toBeVisible();
  if (name === 'Ausbau') return;
  const [floor, action] = departments[name]!;
  await page.locator(`[data-floor-id="${floor}"]`).click();
  await page.getByTestId('room-go-' + action).click();
  await expect(page.getByRole('main')).toHaveAccessibleName(name);
}
