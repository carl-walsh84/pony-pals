import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
// run against the live site instead: $env:BASE_URL='https://carl-walsh84.github.io/pony-pals/'; npx playwright test
const BASE_URL = process.env.BASE_URL;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL ?? `http://127.0.0.1:${PORT}/`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // the game counts days on the phone's own calendar: fix the timezone so midnight is the same everywhere
    timezoneId: 'Europe/London',
    locale: 'en-GB',
    // watch a run in slow motion: $env:SLOWMO=800; npx playwright test --headed
    launchOptions: { slowMo: Number(process.env.SLOWMO ?? 0) },
  },
  webServer: BASE_URL ? undefined : {
    command: 'node tests/support/server.mjs',
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // the phone layout and touch input: only tests tagged @mobile
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
});
