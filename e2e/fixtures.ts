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

export async function enterMenu(page: import('@playwright/test').Page, lines: string[]) {
  await page.getByRole('button', { name: 'Introducir platos a mano' }).click();
  const dialog = page.getByRole('dialog', { name: 'Añadir platos' });
  for (const [i, line] of lines.entries()) {
    if (i) await dialog.getByRole('button', { name: 'Añadir plato', exact: true }).click();
    await dialog.getByRole('textbox', { name: 'Plato ' + (i + 1), exact: true }).fill(line);
  }
  await dialog.getByRole('button', { name: 'Ver resultados' }).click();
  await expect(page.getByRole('heading', { name: 'Tu carta', level: 1 })).toBeVisible();
}
export async function expectDishes(page: import('@playwright/test').Page, names: (string | RegExp)[]) {
  await expect(page.getByRole('heading', { name: 'Tu carta', level: 1 })).toBeVisible({ timeout: 100_000 });
  await expect(page.locator('textarea')).toHaveCount(0);
  for (const name of names) await expect(page.getByRole('heading', { name, exact: typeof name === 'string', level: 3 })).toBeVisible();
}
