// @ts-check
const { defineConfig, devices } = require('@playwright/test');
const BASE = process.env.BASE_URL || 'http://localhost:4173';
module.exports = defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['junit', { outputFile: 'test-results/e2e-junit.xml' }], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : 'list',
  use: { baseURL: BASE, trace: 'retain-on-failure', screenshot: 'only-on-failure', locale: 'en-GB', timezoneId: 'Europe/London' },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || undefined } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: process.env.PW_CHANNEL || undefined }, grep: /@mobile/ }
  ],
  webServer: process.env.BASE_URL ? undefined : { command: 'node scripts/serve.js', url: BASE, reuseExistingServer: !process.env.CI }
});
