import { test as base, expect } from '@playwright/test';

// Browser UI tests must never touch a real Firebase project. Account and rule
// integration uses the separate localhost emulator suite.
export const test = base.extend<{ blockProductionFirebase: void }>({
  blockProductionFirebase: [
    async ({ context }, use) => {
      await context.route(
        /https:\/\/(?:[^/]*\.firebaseapp\.com|[^/]*\.googleapis\.com|(?:accounts|apis)\.google\.com|[^/]*\.firebaseio\.com)\//,
        (route) => route.abort(),
      );
      await use();
    },
    { auto: true },
  ],
});
export { expect };
