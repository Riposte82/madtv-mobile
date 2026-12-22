import { existsSync } from 'node:fs';
import { defineConfig, devices, webkit } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${port}/madtv-mobile/`;
const launchOptions = {
  executablePath: process.env.E2E_EXECUTABLE ??
    (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--disable-dev-shm-usage'],
};

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: { baseURL, headless: true, locale: 'de-DE' },
  projects: [
    {
      name: 'mobile-chromium',
      use: { ...devices['iPhone 12'], defaultBrowserType: 'chromium', launchOptions },
    },
    {
      name: 'desktop-chromium',
      testMatch: ['**/release.spec.ts', '**/graphics.spec.ts'],
      use: { ...devices['Desktop Chrome'], launchOptions },
    },
    ...(existsSync(webkit.executablePath()) ? [{
      name: 'mobile-webkit',
      testMatch: ['**/release.spec.ts', '**/graphics.spec.ts'],
      use: { ...devices['iPhone 12'] },
    }] : []),
  ],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort --base /madtv-mobile/`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
