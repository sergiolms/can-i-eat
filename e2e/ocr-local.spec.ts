import { test, expect, expectDishes, enterMenu } from './fixtures';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import type { BrowserContext, Page } from '@playwright/test';
const fixture = (name: string) => fileURLToPath(new URL('./fixtures/' + name, import.meta.url));
test.use({ serviceWorkers: 'block' });

// Observe attempted requests even when blocked; never send real traffic to a
// provider during these tests (including a future, accidental OCR CDN).
async function guardLocalRequests(context: BrowserContext, baseURL: string) {
  const origin = new URL(baseURL).origin;
  const external: string[] = [];
  context.on('request', (req) => {
    const url = new URL(req.url());
    if (/^https?:$/.test(url.protocol) && url.origin !== origin) {
      external.push(url.origin);
    }
  });
  await context.route(/^https?:\/\//, (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
  );
  return external;
}

async function openReadyGuestAccount(page: Page) {
  await page.getByRole('button', { name: 'Configurar perfil' }).click();
  await page.getByRole('button', { name: 'Cuenta y datos' }).click();
  await expect(page.getByRole('heading', { name: 'Modo invitado' })).toBeVisible();
  const login = page.getByRole('button', { name: 'Iniciar sesión con Google' });
  await expect(login.or(page.getByText(/Las cuentas no están configuradas/))).toBeVisible();
  return login;
}

test('OCR neuronal local: modelos bajo el mismo origen, imagen y PDF escaneado, sin fallback', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(180_000);
  const external = await guardLocalRequests(context, baseURL!);
  const assets = new Set<string>(),
    fallback: string[] = [];
  context.on('request', (req) => {
    const url = new URL(req.url());
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      if (url.pathname.includes('paddle-ocr-v1/')) assets.add(url.pathname.split('/').at(-1)!);
      if (url.pathname.includes('ocr-assets/')) fallback.push(url.pathname);
    }
  });
  page.on('console', (message) => {
    if (message.text().includes('Lector avanzado no disponible')) fallback.push(message.text());
  });
  await page.goto('./');
  await openReadyGuestAccount(page);
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  expect(external).toEqual([]);
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  expect(assets.size).toBe(0);
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.pdf'));
  await expectDishes(page, ['Queso fresco', 'Solomillo con vino']);
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  expect(assets.size).toBe(0);
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expectDishes(page, [/Jam[oó]n serrano/i, /At[uú]n rojo/i]);
  expect(fallback).toEqual([]);
  expect(assets.has('worker.js')).toBeTruthy();
  expect(assets.has('latin_PP-OCRv5_mobile_rec_onnx_infer.tar')).toBeTruthy();
  expect(assets.has('PP-OCRv5_mobile_det_onnx_infer.tar')).toBeTruthy();
  expect(assets.has('ort-wasm-simd-threaded.jsep.wasm')).toBeTruthy();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await page
    .locator('input[aria-label="Archivos de la carta"]')
    .setInputFiles(fixture('scanned-menu.pdf'));
  await expect(page.getByRole('button', { name: 'Cancelar', exact: true })).toHaveCount(0, {
    timeout: 100_000,
  });
  await expectDishes(page, [/Jam[oó]n serrano/i, /At[uú]n rojo/i]);
  expect(external).toEqual([]);
  expect(fallback).toEqual([]);
});

test('Google Auth solo contacta al proveedor cuando se solicita iniciar sesión', async ({
  page,
  context,
  baseURL,
}) => {
  const external = await guardLocalRequests(context, baseURL!);
  await page.goto('./');
  const login = await openReadyGuestAccount(page);
  expect(external).toEqual([]);
  // PR builds without Firebase configuration intentionally have no login.
  if (!(await login.isVisible())) return;
  await expect(login).toBeEnabled();
  await login.click();
  // These attempts are blocked by the test. The emulator suite covers real
  // credential persistence, user isolation and Firestore synchronization.
  await expect.poll(() => external.some(url =>
    url === 'https://apis.google.com' || url.endsWith('.firebaseapp.com')
  )).toBe(true);
  expect(external.every(url => !url.includes('firestore.googleapis.com'))).toBe(true);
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
  await expectDishes(page, [/At[uú]n rojo/i]);
  expect(fallback.length).toBeGreaterThan(0);
  // Rendering and OCR confidence vary between Chromium and WebKit. A spelling
  // ambiguity in a risk-bearing ingredient must never silently become apto.
  const exact = page.getByRole('heading', { name: /Jam[oó]n serrano/i, level: 3 });
  const uncertain = page.locator('.dish-item').filter({ has: page.getByText('¿Podría ser «Jamón serrano»?') });
  await expect(exact.or(uncertain)).toBeVisible();
  if (!(await exact.isVisible())) {
    await expect(uncertain.locator('.dish')).not.toHaveClass(/\bok\b/);
    await uncertain.getByRole('button', { name: /^Modificar / }).click();
    const dialog = page.getByRole('dialog', { name: 'Confirmar plato' });
    await dialog.getByRole('button', { name: 'Usar «Jamón serrano»' }).click();
    await dialog.getByRole('button', { name: 'Confirmar y actualizar' }).click();
  }
  await expectDishes(page, [/Jam[oó]n serrano/i, /At[uú]n rojo/i]);
  await expect(page.locator('.dish-item').filter({ has: exact }).locator('.dish')).toHaveClass(/\bavoid\b/);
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
  await expectDishes(page, [/Jam[oó]n serrano/i, /Queso sin pasteurizar/i, /Pollo asado/i, /At[uú]n rojo/i, /Carne poco hecha/i, /Salsa con vino/i]);
  await page.getByRole('button', { name: 'Reajustar carta' }).click();
  const fields = await page.getByRole('dialog').getByRole('textbox').all();
  expect(await Promise.all(fields.map(f => f.inputValue()))).toEqual(['Jamón serrano','Queso sin pasteurizar','Pollo asado','Atún rojo','Carne poco hecha','Salsa con vino']);
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  expect(fallback).toEqual([]);
});

test('cancelación de la primera descarga no publica resultados y permite volver a leer', async ({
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
  await enterMenu(page, ['Pollo asado']);
  await page.getByRole('button', { name: 'Volver', exact: true }).click();
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expect.poll(() => waiting).toBe(true);
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Leer carta' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tu carta' })).toHaveCount(0);
  release();
  await context.unroute('**/paddle-ocr-v1/worker.js');
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expectDishes(page, [/Jam[oó]n serrano/i, /At[uú]n rojo/i]);
});

// A small text PDF with a realistic typo, no network/mocks of the scanner.
function textPdf(lines: string[]) {
  const stream = 'BT /F1 20 Tf 40 740 Td ' + lines.map((line, i) =>
    (i ? '0 -32 Td ' : '') + '(' + line + ') Tj'
  ).join('\n') + ' ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [i, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += (i + 1) + ' 0 obj\n' + object + '\nendobj\n';
  }
  const xref = Buffer.byteLength(pdf);
  pdf += 'xref\n0 6\n0000000000 65535 f \n' +
    offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  return Buffer.from(pdf);
}
test('corrige automáticamente y permite confirmar solo el plato dudoso', async ({page}) => {
  await page.goto('./');
  await page.getByRole('button', {name:/^Leer carta/}).click();
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles({
    name:'dudas.pdf', mimeType:'application/pdf', buffer:textPdf(['Jaman serrano','Berenena con cebolia','Pollo asado']),
  });
  await expectDishes(page,['Jaman serrano','Berenjena con cebolla','Pollo asado']);
  const doubtful = page.locator('.dish-item').filter({has:page.getByRole('heading',{name:'Jaman serrano',exact:true})});
  await expect(doubtful.locator('.dish-uncertain')).toContainText('Jamón serrano');
  await expect(doubtful.locator('.dish')).not.toHaveClass(/\bok\b/);
  const pollo = page.locator('.dish-item').filter({has:page.getByRole('heading',{name:'Pollo asado',exact:true})});
  await expect(pollo.locator('.dish-uncertain')).toHaveCount(0);
  await doubtful.getByRole('button',{name:'Modificar Jaman serrano'}).click();
  const dialog = page.getByRole('dialog',{name:'Confirmar plato'});
  await expect(dialog.getByRole('textbox')).toHaveCount(1);
  await dialog.getByRole('button',{name:'Usar «Jamón serrano»'}).click();
  await dialog.getByRole('button',{name:'Confirmar y actualizar'}).click();
  await expectDishes(page,['Jamón serrano','Berenjena con cebolla','Pollo asado']);
  const corrected = page.locator('.dish-item').filter({has:page.getByRole('heading',{name:'Jamón serrano',exact:true})});
  await expect(corrected.locator('.dish')).toHaveClass(/\bavoid\b/);
  await expect(corrected.locator('.dish-uncertain')).toHaveCount(0);
});

test('un módulo de lectura que falta ofrece actualizar sin mostrar el error de Safari', async ({page,context}) => {
  await context.route('**/assets/ocr-*.js', route=>route.abort());
  await page.goto('./');
  await page.getByRole('button',{name:/^Leer carta/}).click();
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expect(page.getByRole('alert')).toContainText('No se ha podido cargar el lector');
  const update=page.getByRole('button',{name:'Actualizar aplicación'});
  await expect(update).toBeVisible();
  await context.unroute('**/assets/ocr-*.js');
  await Promise.all([page.waitForEvent('load'),update.click()]);
  const open=page.getByRole('button',{name:/^Leer carta/});
  if(await open.isVisible())await open.click();
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expectDishes(page,[/Jam[oó]n serrano/i,/At[uú]n rojo/i]);
});

test('en PWA iOS prepara Google Auth antes de la pulsación, sin contactar Firestore', async ({page,context,baseURL}) => {
  const external=await guardLocalRequests(context,baseURL!);
  await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
  await page.goto('./');
  const login=await openReadyGuestAccount(page);
  if(!(await login.isVisible()))return; // guest build, no Firebase configured
  await expect.poll(()=>external.some(origin=>origin==='https://apis.google.com' || origin.endsWith('.firebaseapp.com'))).toBe(true);
  expect(external.every(origin=>!origin.includes('firestore.googleapis.com'))).toBe(true);
  // Even when Auth cannot reach Google, consulting the guide is available.
  await page.getByRole('button',{name:'Cerrar',exact:true}).click();
  await page.getByRole('button',{name:'Guía',exact:true}).click();
  await expect(page.getByRole('heading',{name:/Guía/i}).first()).toBeVisible();
  expect(external.every(origin=>!origin.includes('firestore.googleapis.com'))).toBe(true);
});

// JPEG pixels are stored rotated, as on a camera; the EXIF orientation needs
// to be honoured before recognition. No personal photo or metadata is used.
test('una foto JPEG girada con orientación EXIF se lee en vertical', async ({page}) => {
  await page.goto('./');
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  const rotated = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.height; canvas.height = image.width;
    const ctx = canvas.getContext('2d')!;
    ctx.translate(0, canvas.height);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(image, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.94).split(',')[1];
  }, readFileSync(fixture('menu.png')).toString('base64'));
  const jpeg = Buffer.from(rotated, 'base64');
  // EXIF APP1 / little-endian TIFF, IFD0 Orientation=6 (90° clockwise).
  const exif = Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000', 'hex');
  const oriented = Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]);
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles({
    name: 'carta-movil.jpg', mimeType: 'image/jpeg', buffer: oriented,
  });
  await expectDishes(page, [/Jam[oó]n serrano/i, /At[uú]n rojo/i]);
});

test('la lectura no se queda bloqueada si tampoco se puede descargar el idioma de respaldo', async ({page,context}) => {
  await context.route('**/paddle-ocr-v1/**', route => route.abort());
  await context.route('**/ocr-assets/*.traineddata.gz', route => route.fulfill({ status: 503, body: '' }));
  await page.goto('./');
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expect(page.getByRole('alert')).toContainText('lector alternativo', {timeout: 15_000});
  await expect(page.getByRole('button', {name:'Cancelar',exact:true})).toHaveCount(0);
  await expect(page.getByRole('heading', {name:'Tu carta'})).toHaveCount(0);
  await context.unroute('**/paddle-ocr-v1/**');
  await context.unroute('**/ocr-assets/*.traineddata.gz');
  await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
  await expectDishes(page, [/Jam[oó]n serrano/i, /At[uú]n rojo/i]);
});
