import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'e2e',timeout:120_000,workers:1,reporter:'list',
 use:{baseURL:'http://127.0.0.1:4180/can-i-eat/',...devices['iPhone 13'],defaultBrowserType:'chromium',browserName:'chromium',launchOptions:{executablePath:process.env.CHROMIUM_PATH||undefined,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',...(process.env.CHROMIUM_PATH?['--no-sandbox','--disable-dev-shm-usage']:[])]}},
 webServer:{command:'node scripts/serve.mjs',url:'http://127.0.0.1:4180/can-i-eat/',reuseExistingServer:!process.env.CI}
});
