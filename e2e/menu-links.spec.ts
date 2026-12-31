import { test, expect, expectDishes, enterMenu } from './fixtures';
import { readFile } from 'node:fs/promises';

test.use({ serviceWorkers: 'block' });
async function openLink(page: import('@playwright/test').Page, url: string) {
  await page.getByRole('button', { name: /^Leer carta/ }).click();
  await page.getByRole('button', { name: 'Pegar enlace' }).click();
  const input = page.getByRole('textbox', { name: 'Enlace de la carta' });
  await expect(input).toHaveCSS('font-size', '16px');
  await input.fill(url);
  await page.getByRole('button', { name: 'Analizar enlace' }).click();
}
test('reads web structured menu without executing scripts or loading media', async ({page}) => {
  let leaked = false;
  await page.route('https://restaurant.example/pixel.png', route => { leaked = true; return route.abort(); });
  await page.route('https://restaurant.example/menu', route => route.fulfill({
    contentType:'text/html', headers:{'access-control-allow-origin':'*'},
    body:'<html><script>window.pwned=1</script><img src="https://restaurant.example/pixel.png"><script type="application/ld+json">'+JSON.stringify({'@type':'Menu','hasMenuSection':[{hasMenuItem:[{'@type':'MenuItem',name:'Pollo asado'},{'@type':'MenuItem',name:'Solomillo',description:'con vino'}]}]})+'</script></html>',
  }));
  await page.goto('./');
  await openLink(page, 'https://restaurant.example/menu');
  await expectDishes(page,['Pollo asado','Solomillo: con vino']);
  expect(leaked).toBe(false);
  expect(await page.evaluate(() => (window as unknown as {pwned?: number}).pwned)).toBeUndefined();
});
test('follows a single PDF link and uses the existing local PDF reader', async ({page}) => {
  await page.route('https://restaurant.example/menu', route => route.fulfill({
    contentType:'text/html',headers:{'access-control-allow-origin':'*'},body:'<main><a href="/carta.pdf">Carta</a></main>',
  }));
  await page.route('https://restaurant.example/carta.pdf', async route => route.fulfill({
    contentType:'application/pdf',headers:{'access-control-allow-origin':'*'},body:await readFile(new URL('./fixtures/menu.pdf',import.meta.url)),
  }));
  await page.goto('./');
  await openLink(page, 'https://restaurant.example/menu');
  await expectDishes(page,['Queso fresco','Solomillo con vino']);
});
test('CORS failure preserves alternative ways to read the menu', async ({page}) => {
  await page.route('https://restaurant.example/menu', route => route.abort());
  await page.goto('./');
  await openLink(page,'https://restaurant.example/menu');
  await expect(page.getByRole('alert')).toContainText('Descarga la carta');
  await expect(page.getByRole('button',{name:'Fotos o PDF'})).toBeVisible();
  await enterMenu(page,['Pollo asado']);
  await expectDishes(page,['Pollo asado']);
});
test('AI is opt-in and does not delay menu results; failure leaves the results visible', async ({page}) => {
  await page.route('**/assets/interpret.worker-*.js', route => route.abort());
  await page.goto('./');
  await page.getByRole('button',{name:/^Leer carta/}).click();
  await enterMenu(page,['Pollo asado','Pasta a la carbonara']);
  await page.getByRole('button',{name:'Interpretación con IA local'}).click();
  await expect(page.getByText('Descarga inicial', {exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Interpretar carta'}).click();
  await expect(page.getByRole('status').filter({hasText:'no ha podido completarse'})).toBeVisible({timeout:30000});
  await expectDishes(page,['Pollo asado','Pasta a la carbonara']);
});
