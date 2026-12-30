import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'e2e',timeout:120_000,workers:1,reporter:'list',
 use:{baseURL:'http://127.0.0.1:4180/Can-i-eat/',...devices['iPhone 13'],defaultBrowserType:'chromium',browserName:'chromium',launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:undefined},
 webServer:{command:'node scripts/serve.mjs',url:'http://127.0.0.1:4180/Can-i-eat/',reuseExistingServer:!process.env.CI}
});
