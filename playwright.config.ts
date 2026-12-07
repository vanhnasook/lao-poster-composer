import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4197'
const desktopViewport = { width: 1440, height: 900 }
const desktopExportSpecs = ['**/export.spec.ts', '**/parity.spec.ts', '**/delivery.spec.ts', '**/upload.spec.ts', '**/storage.spec.ts', '**/prompt.spec.ts']

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './node_modules/.cache/lao-poster-composer/playwright-results',
  timeout: 45_000,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL,
    acceptDownloads: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: process.env.E2E_USE_DIST === '1'
      ? 'npm run preview -- --host 127.0.0.1 --port 4197 --strictPort'
      : 'npm run build:e2e && npm run preview:e2e',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: desktopViewport },
      testIgnore: '**/mobile.spec.ts',
    },
    {
      name: 'firefox-desktop',
      use: { ...devices['Desktop Firefox'], viewport: desktopViewport },
      testMatch: desktopExportSpecs,
    },
    {
      name: 'webkit-desktop',
      use: { ...devices['Desktop Safari'], viewport: desktopViewport },
      testMatch: desktopExportSpecs,
    },
    { name: 'android-chrome', use: devices['Pixel 7'], testMatch: '**/mobile.spec.ts' },
    { name: 'ios-webkit', use: devices['iPhone 14'], testMatch: '**/mobile.spec.ts' },
  ],
})
