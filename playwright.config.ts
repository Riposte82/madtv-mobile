import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    headless: true,
    hasTouch: true,
    isMobile: true,
    locale: 'de-DE',
  },
  projects: [
    {
      name: 'mobile-chromium',
      use: {
        ...devices['iPhone 12'],
        // iPhone descriptors default to WebKit; this project runs system Chromium.
        defaultBrowserType: 'chromium',
        viewport: { width: 390, height: 844 },
        launchOptions: {
          executablePath: process.env.E2E_EXECUTABLE ?? '/usr/bin/chromium',
          args: ['--no-sandbox', '--disable-dev-shm-usage'],
        },
      },
    },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port ' + PORT,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});