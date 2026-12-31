import { test, expect, expectDishes, enterMenu } from './fixtures';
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
  await expectDishes(page, [/Jam[oó]n serrano/i, /At[uú]n rojo/i]);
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
  await expectDishes(page, [/Jam[oó]n serrano/i, /At[uú]n rojo/i]);
  expect(fallback).toEqual([]);
});

test('la PWA precarga lectores y conserva módulos inmutables de la versión anterior', async ({page}) => {
  await page.goto('./');
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const assets = await page.evaluate(async () => {
    const current=(await caches.keys()).find(key => key.startsWith('can-i-eat-shell-'))!;
    return (await (await caches.open(current)).keys()).map(request=>new URL(request.url).pathname);
  });
  expect(assets.some(path=>/\/ocr-[\w-]+\.js$/.test(path))).toBe(true);
  expect(assets.some(path=>/\/tesseract-[\w-]+\.js$/.test(path))).toBe(true);
  expect(assets.some(path=>/\/pdf\.worker\.min-[\w-]+\.mjs$/.test(path))).toBe(true);
  expect(assets.some(path=>/\/interpret\.worker-[\w-]+\.js$/.test(path))).toBe(true);
  expect(assets.some(path=>path.endsWith('.wasm'))).toBe(false);
  const old = await page.evaluate(async()=>{
    const cache=await caches.open('can-i-eat-shell-test-previous');
    const url=new URL('./assets/ocr-a1234567.js',document.baseURI).href;
    await cache.put(url,new Response('export const old = true;', {headers:{'Content-Type':'text/javascript'}}));
    return (await fetch(url)).text();
  });
  expect(old).toBe('export const old = true;');
});
