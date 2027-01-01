import { defineConfig, devices } from '@playwright/test';

// Real WebKit engine with a mobile viewport; not a physical iOS PWA.
export default defineConfig({
  testDir: 'e2e',
  testMatch: ['ocr-local.spec.ts', 'ocr-offline.spec.ts', 'menu-links.spec.ts'],
  timeout: 180_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4180/can-i-eat/',
    ...devices['iPhone 13'],
    browserName: 'webkit',
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    url: 'http://127.0.0.1:4180/can-i-eat/',
    reuseExistingServer: !process.env.CI,
  },
});
