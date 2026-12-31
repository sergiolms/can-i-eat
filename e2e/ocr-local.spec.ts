import { test, expect } from './fixtures';
import { fileURLToPath } from 'node:url';
const fixture = (name: string) => fileURLToPath(new URL('./fixtures/' + name, import.meta.url));
test.use({ serviceWorkers: 'block' });
test('OCR neuronal local: modelos bajo el mismo origen, imagen y PDF escaneado, sin fallback', async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  const external: string[] = [],
    assets = new Set<string>(),
    fallback: string[] = [];
  context.on('request', (req) => {
    const url = new URL(req.url());
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      if (url.origin !== 'http://127.0.0.1:4180') external.push(url.origin);
      if (url.pathname.includes('paddle-ocr-v1/')) assets.add(url.pathname.split('/').at(-1)!);
      if (url.pathname.includes('ocr-assets/')) fallback.push(url.pathname);
    }
  });
  page.on('console', (message) => {
    if (message.text().includes('Lector avanzado no disponible')) fallback.push(message.text());
  });
  await page.goto('./');
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  expect(assets.size).toBe(0);
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.pdf'));
  await expect(page.locator('#menu-text')).toHaveValue(/Queso fresco[\s\S]*Solomillo con vino/);
  expect(assets.size).toBe(0);
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expect(page.locator('#menu-text')).toHaveValue(/Jam[oó]n serrano[\s\S]*At[uú]n rojo/, {
    timeout: 100_000,
  });
  expect(fallback).toEqual([]);
  expect(assets.has('worker.js')).toBeTruthy();
  expect(assets.has('latin_PP-OCRv5_mobile_rec_onnx_infer.tar')).toBeTruthy();
  expect(assets.has('PP-OCRv5_mobile_det_onnx_infer.tar')).toBeTruthy();
  expect(assets.has('ort-wasm-simd-threaded.jsep.wasm')).toBeTruthy();
  await page
    .locator('input[aria-label="Archivos de la carta"]')
    .setInputFiles(fixture('scanned-menu.pdf'));
  await expect(page.getByRole('button', { name: 'Cancelar', exact: true })).toHaveCount(0, {
    timeout: 100_000,
  });
  await expect(page.locator('#menu-text')).toHaveValue(/Jam[oó]n serrano[\s\S]*At[uú]n rojo/, {
    timeout: 100_000,
  });
  expect(external).toEqual([]);
  expect(fallback).toEqual([]);
});

test('si falta el modelo, Tesseract local sigue leyendo imágenes', async ({ page, context }) => {
  const fallback: string[] = [];
  context.on('request', (req) => {
    if (req.url().includes('/ocr-assets/')) fallback.push(req.url());
  });
  await context.route('**/paddle-ocr-v1/**', (r) => r.abort());
  await page.goto('./');
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expect(page.locator('#menu-text')).toHaveValue(/Jam[oó]n serrano[\s\S]*At[uú]n rojo/, {
    timeout: 90_000,
  });
  expect(fallback.length).toBeGreaterThan(0);
});

test('carta a dos columnas: conserva platos y palabras de riesgo', async ({ page }) => {
  const fallback: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Lector avanzado no disponible')) fallback.push(message.text());
  });
  await page.goto('./');
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 1400;
    c.height = 800;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fffbec';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#163a30';
    g.font = 'bold 54px Arial';
    g.fillText('CARTA DE TEMPORADA', 350, 90);
    g.font = '42px Arial';
    ['Jamón serrano', 'Queso sin pasteurizar', 'Pollo asado'].forEach((t, i) =>
      g.fillText(t, 40, 230 + i * 125)
    );
    ['Atún rojo', 'Carne poco hecha', 'Salsa con vino'].forEach((t, i) =>
      g.fillText(t, 810, 230 + i * 125)
    );
    return c.toDataURL('image/png').split(',')[1];
  });
  await page
    .locator('input[aria-label="Archivos de la carta"]')
    .setInputFiles({
      name: 'columnas.png',
      mimeType: 'image/png',
      buffer: Buffer.from(base64, 'base64'),
    });
  await expect(page.locator('#menu-text')).toHaveValue(
    /Jam[oó]n serrano[\s\S]*Queso sin pasteurizar[\s\S]*Pollo asado[\s\S]*At[uú]n rojo[\s\S]*Carne poco hecha[\s\S]*Salsa con vino/i,
    { timeout: 100_000 }
  );
  expect(fallback).toEqual([]);
});

test('cancelación de la primera descarga conserva el borrador y permite volver a leer', async ({
  page,
  context,
}) => {
  let release!: () => void;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  let waiting = false;
  await context.route('**/paddle-ocr-v1/worker.js', async (route) => {
    waiting = true;
    await gate;
    await route.continue().catch(() => {});
  });
  await page.goto('./');
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  await page.locator('#menu-text').fill('Pollo asado');
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expect.poll(() => waiting).toBe(true);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.locator('#menu-text')).toHaveValue('Pollo asado');
  release();
  await context.unroute('**/paddle-ocr-v1/worker.js');
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expect(page.locator('#menu-text')).toHaveValue(/Jam[oó]n serrano[\s\S]*At[uú]n rojo/, {
    timeout: 100_000,
  });
});
