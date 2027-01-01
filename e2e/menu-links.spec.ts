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

test('Qamarero: lee el enlace dinámico directamente, incluye alérgenos y omite productos ocultos', async ({page}) => {
  const calls: string[] = [];
  await page.route('https://r.qamarero.com/**', route => route.abort());
  await page.route('https://qamarero.stellate.sh/', async route => {
    const request = route.request();
    const headers = {'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type'};
    if (request.method()==='OPTIONS') return route.fulfill({status:204,headers});
    const body = request.postDataJSON();
    calls.push(body.operationName);
    expect(request.headers()['cookie']).toBeUndefined();
    expect(request.headers()['authorization']).toBeUndefined();
    const restaurant = {id:'r1',menu:{id:'m1'},menus:[{id:'m1',operatives:['TABLES_GRID']}]};
    const menu = {
      menu:{id:'m1',categories:['c1','c2']},
      categories:[
        {id:'c1',name:'PIZZAS',visible:true,available:true,menuProducts:['l1','l2','l3'],subcategories:[]},
        {id:'c2',name:'CERVEZAS',visible:true,available:true,menuProducts:['l4'],subcategories:[]}
      ],
      products:[
        {id:'p1',name:'Pizza de prueba',description:'Jamón serrano, tomate',visible:true,available:true,allergens:['LACTOSE','NUTS']},
        {id:'p2',name:'Con tomate',description:'Tomate',visible:true,available:true,allergens:[]},
        {id:'p3',name:'Plato oculto',visible:false,available:true,allergens:[]},
        {id:'p4',name:'Marca de prueba',visible:true,available:true,allergens:[]}
      ],
      menuProducts:[1,2,3,4].map(i=>({id:'l'+i,productId:'p'+i,categoryId:i===4?'c2':'c1',order:i})),
    };
    if (body.operationName==='GetRestaurant') expect(body.variables.input).toEqual({slug:'mariu-pizza-elche'});
    return route.fulfill({contentType:'application/json',headers,body:JSON.stringify({data: body.operationName==='GetRestaurant'?{restaurant}:{getPlainMenu:menu}})});
  });
  await page.goto('./');
  await page.getByRole('button',{name:'Configurar perfil'}).click();
  await page.getByRole('checkbox',{name:'Intolerancia a la lactosa'}).check();
  await page.getByRole('checkbox',{name:'Alergia a frutos secos'}).check();
  await page.getByRole('button',{name:'Guardar preferencias'}).click();
  await openLink(page,'https://r.qamarero.com/mariu-pizza-elche?mode=LOCAL&utm_source=google&utm_medium=gbp&utm_campaign=gbp_menu');
  await expectDishes(page,['Pizza de prueba: Jamón serrano, tomate','Con tomate: Tomate','Marca de prueba']);
  const pizza = page.locator('.dish-item').filter({has:page.getByRole('heading',{name:'Pizza de prueba: Jamón serrano, tomate',exact:true})});
  await expect(pizza).toContainText('Contiene frutos secos');
  await expect(pizza).toContainText('Lactosa declarada en la carta');
  await pizza.locator('details.dish > summary').click();
  await expect(pizza).toContainText('Alérgenos declarados: lactosa, frutos de cáscara');
  await expect(page.getByRole('heading',{name:'Plato oculto',exact:true})).toHaveCount(0);
  expect(calls).toEqual(['GetRestaurant','GetPublicMenu']);
});

test('Qamarero no disponible conserva la alternativa de foto o PDF', async ({page}) => {
  await page.route('https://qamarero.stellate.sh/', route=>route.abort());
  await page.goto('./');
  await openLink(page,'https://r.qamarero.com/mariu-pizza-elche?mode=LOCAL');
  await expect(page.getByRole('alert')).toContainText('Descarga la carta');
  await expect(page.getByRole('button',{name:'Fotos o PDF'})).toBeVisible();
});
