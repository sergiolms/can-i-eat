import { test, expect } from './fixtures';
import { fileURLToPath } from 'node:url';
const photo = fileURLToPath(new URL('./fixtures/menu.png', import.meta.url));
test('OCR avanzado funciona sin conexión después de la primera lectura', async ({
  page,
  context,
}) => {
  const fallback: string[] = [];
  page.on('console', (m) => {
    if (m.text().includes('Lector avanzado no disponible')) fallback.push(m.text());
  });
  await page.goto('./');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(photo);
  await expect(page.locator('#menu-text')).toHaveValue(/Jam[oó]n serrano[\s\S]*At[uú]n rojo/, {
    timeout: 100_000,
  });
  await expect
    .poll(async () =>
      page.evaluate(
        async () => (await (await caches.open('can-i-eat-paddle-ocr-v1')).keys()).length
      )
    )
    .toBeGreaterThanOrEqual(4);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(photo);
  await expect(page.locator('#menu-text')).toHaveValue(/Jam[oó]n serrano[\s\S]*At[uú]n rojo/, {
    timeout: 90_000,
  });
  expect(fallback).toEqual([]);
});
