import {test, expect} from '@playwright/test';
import {fileURLToPath} from 'node:url';
const fixture=(name:string)=>fileURLToPath(new URL('./fixtures/'+name,import.meta.url));
test('guía, perfil, favoritos e historial persisten',async({page})=>{
 await page.goto('./');
 await expect(page.getByRole('heading',{name:'¿Puedo comerlo?'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.getByRole('button',{name:'Jamón serrano',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Mejor evitar',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Guardar',exact:true}).click();
 await page.getByRole('button',{name:'Guardados',exact:true}).click();
 await expect(page.getByRole('button',{name:/^Jamón serrano/})).toBeVisible();
 await page.getByRole('button',{name:'Configurar perfil'}).click();
 await page.getByPlaceholder('Tu nombre').fill('Usuario de prueba');
 await page.getByRole('button',{name:'Fecha prevista',exact:true}).click();
 await page.locator('input[type=date]').fill('2031-08-10');
 await page.getByRole('button',{name:/Alergia a la leche/}).click();
 await page.getByRole('button',{name:'Guardar preferencias'}).click();
 await page.reload();
 await page.getByRole('button',{name:'Configurar perfil'}).click();
 await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('Usuario de prueba');
 await expect(page.getByRole('button',{name:/Alergia a la leche/})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Cerrar',exact:true}).click();
 await page.getByRole('button',{name:'Guardados',exact:true}).click();
 await page.getByRole('button',{name:/Historial/}).click();
 await expect(page.getByRole('button',{name:/^Jamón serrano/})).toBeVisible();
});
test.describe('productos con API simulada',()=>{
 test.use({serviceWorkers:'block'});
 test('búsqueda, detalle, código manual y foto de código',async({page,context})=>{
  const product={code:'8412345678905',product_name_es:'Queso de prueba',brands:'Marca test',ingredients_text_es:'leche pasteurizada, sal',allergens_tags:['en:milk'],traces_tags:[],categories_tags:['en:cheeses']};
  const fulfill=async(route:import('@playwright/test').Route)=>route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, OPTIONS'},json:route.request().url().includes('/product/')?{product,status:'success'}:{hits:[product],page_count:1,count:1}});
  await context.route('https://world.openfoodfacts.org/**',fulfill);await context.route('https://search.openfoodfacts.org/**',fulfill);
  await page.goto('./');
  await page.getByRole('button',{name:'Buscar por marca o producto'}).click();
  await page.getByRole('searchbox',{name:'Producto o marca'}).fill('queso');
  await page.getByRole('button',{name:'Buscar producto'}).click();
  await page.getByRole('button',{name:/Queso de prueba/}).click();
  await expect(page.getByRole('heading',{name:'Queso de prueba',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Comprueba antes',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Inicio',exact:true}).click();
  await page.getByRole('button',{name:'Introducir código manualmente'}).click();
  await page.getByRole('textbox',{name:'Código de barras'}).fill('8412345678905');
  await page.getByRole('button',{name:'Buscar código'}).click();
  await expect(page.getByRole('heading',{name:'Queso de prueba',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Inicio',exact:true}).click();
  await page.locator('.home-page input[aria-label="Foto del código de barras"]').setInputFiles(fixture('barcode.png'));
  await expect(page.getByRole('heading',{name:'Queso de prueba',exact:true})).toBeVisible({timeout:25_000});
 });
});
test('carta manual, PDF y OCR de imagen',async({page})=>{
 await page.goto('./');
 await page.getByRole('button',{name:'Escribir platos manualmente'}).click();
 await page.locator('#menu-text').fill('Atún rojo\nQueso frito con confitura de tomate\nEspecial de la casa');
 await page.getByRole('button',{name:'Analizar 3 platos'}).click();
 await expect(page.getByText('Atún rojo',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'1 Sin datos'}).click();
 await expect(page.getByText('Especial de la casa',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Volver',exact:true}).click();
 await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.pdf'));
 await expect(page.locator('#menu-text')).toHaveValue(/Queso fresco[\s\S]*Solomillo con vino/,{timeout:30_000});
 await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.png'));
 await expect(page.locator('#menu-text')).toHaveValue(/Jam[oó]n serrano[\s\S]*At[uú]n rojo/,{timeout:90_000});
 await page.locator('#menu-text').fill('');
 await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('scanned-menu.pdf'));
 await expect(page.locator('#menu-text')).toHaveValue(/Jam[oó]n serrano[\s\S]*At[uú]n rojo/,{timeout:90_000});
});
test('guía sin conexión y diseño de escritorio',async({page,context})=>{
 await page.setViewportSize({width:1280,height:900});
 await page.goto('./');
 await expect(page.getByRole('heading',{name:'¿Puedo comerlo?'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:20_000});
 await context.setOffline(true);
 await page.reload();
 await page.getByRole('button',{name:'Miel',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Apto con precauciones',exact:true})).toBeVisible();
});
test('la cámara virtual abre el escáner y se libera al cerrar',async({page,context})=>{
 await context.grantPermissions(['camera']);
 await page.goto('./');
 await page.getByRole('button',{name:'Abrir cámara'}).click();
 await page.waitForFunction(()=>{const video=document.querySelector('video');return !!video&&video.videoWidth>0&&video.readyState>=2},{timeout:20000});
 await expect(page.getByRole('button',{name:'Cerrar cámara'})).toBeVisible();
 await page.getByRole('button',{name:'Cerrar cámara'}).click();
 await expect(page.getByRole('button',{name:'Abrir cámara'})).toBeVisible();
 expect(await page.locator('video').evaluate(video=>(video as HTMLVideoElement).srcObject)).toBeNull();
});

test('navegación móvil: conserva búsqueda, posición y borrador; atrás del navegador',async({page})=>{
 await page.goto('./');
 const search=page.getByRole('combobox',{name:'Buscar alimento'});
 await search.fill('Miel');
 await page.getByRole('button',{name:'Consultar',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Miel',exact:true,level:1})).toBeVisible();
 await page.getByRole('button',{name:'Volver'}).click();
 await expect(search).toHaveValue('Miel');
 await search.fill('');
 await page.getByRole('button',{name:'Guía',exact:true}).click();
 await page.getByRole('button',{name:'Ver más alimentos'}).click();
 const food=page.locator('.food-card').nth(19);await food.scrollIntoViewIfNeeded();
 const y=await page.evaluate(()=>window.scrollY);await food.click();
 await expect(page.locator('.result-intro h1')).toBeVisible();
 await page.goBack();await expect(food).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeGreaterThanOrEqual(Math.max(0,y-25));
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await page.getByRole('button',{name:'Escribir platos manualmente'}).click();
 await page.locator('#menu-text').fill('Atún rojo\nMiel\nEspecial de la casa');
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await page.getByRole('button',{name:'Escribir platos manualmente'}).click();
 await expect(page.locator('#menu-text')).toHaveValue('Atún rojo\nMiel\nEspecial de la casa');
 await page.getByRole('button',{name:'Analizar 3 platos'}).click();
 const dish=page.locator('.dish').filter({hasText:'Atún rojo'});
 await expect(dish.locator('summary')).toBeVisible();
 await expect(dish).not.toHaveAttribute('open','');
 await dish.locator('summary').click();
 await expect(dish.locator('.source-link').first()).toBeVisible();
 await page.getByRole('button',{name:'1 Sin datos'}).click();
 await expect(page.getByRole('button',{name:'1 Sin datos'})).toHaveAttribute('aria-pressed','true');
 await expect(page.getByText('Especial de la casa',{exact:true})).toBeVisible();
 await page.goBack();await expect(page.locator('#menu-text')).toHaveValue('Atún rojo\nMiel\nEspecial de la casa');
});

test('mobile-first: controles de 16px, zoom accesible, paneles sin desbordamiento',async({page})=>{
 const noOverflow=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
 const checkFields=async()=>{
  const fields=page.locator('input:not([type=checkbox]):not([type=file]):visible,textarea:visible,select:visible');
  for(const field of await fields.all()){
   expect(await field.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
   await field.focus();expect(await page.evaluate(()=>visualViewport?.scale||1)).toBe(1);
  }
 };
 await page.setViewportSize({width:320,height:680});await page.goto('./');
 await noOverflow();await checkFields();
 expect(await page.locator('meta[name=viewport]').getAttribute('content')).not.toMatch(/user-scalable\s*=\s*no|maximum-scale\s*=/i);
 await expect(page.locator('.home-page .viewfinder')).toBeHidden();await checkFields();await noOverflow();
 await page.getByRole('button',{name:'Introducir código manualmente'}).click();
 await expect(page.getByRole('textbox',{name:'Código de barras'})).toBeVisible();await checkFields();await noOverflow();
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await page.getByRole('button',{name:'Escribir platos manualmente'}).click();await checkFields();await noOverflow();
 await page.getByRole('button',{name:'Configurar perfil'}).click();
 await expect(page.getByRole('button',{name:'Cerrar',exact:true})).toBeFocused();
 await checkFields();await page.getByRole('button',{name:'Fecha prevista',exact:true}).click();await checkFields();await noOverflow();
 await expect(page.getByRole('button',{name:'Guardar preferencias'})).toBeInViewport();
 await page.getByRole('button',{name:'Cerrar',exact:true}).click();
 await expect(page.getByRole('button',{name:'Configurar perfil'})).toBeFocused();
 await page.getByRole('button',{name:'Guardados',exact:true}).click();await noOverflow();
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await page.getByRole('button',{name:'Jamón serrano',exact:true}).click();await noOverflow();
 for(const width of [375,390,430,768,1024,1440]){
  await page.setViewportSize({width,height:900});await noOverflow();
 }
});

test('inicio centrado en acciones: escáner, carta y fuzzy finder explícito',async({page})=>{
 await page.goto('./');
 await expect(page.getByRole('heading',{name:'¿Puedo comerlo?'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Abrir cámara'})).toBeInViewport();
 await expect(page.getByRole('button',{name:'Hacer una foto'})).toBeInViewport();
 await expect(page.getByRole('button',{name:'Fotos o PDF',exact:true})).toBeInViewport();
 await expect(page.getByRole('button',{name:'Ver más alimentos'})).toHaveCount(0);
 const finder=page.getByRole('combobox',{name:'Buscar alimento'});
 await finder.fill('atun rjo');
 await expect(page.getByRole('listbox',{name:'Coincidencias de alimentos'})).toBeVisible();
 await expect(page.getByRole('option').first()).toContainText('Atún rojo');
 await expect(page.locator('.result-intro')).toHaveCount(0);
 await finder.press('ArrowDown');await expect(page.getByRole('option').first()).toHaveAttribute('aria-selected','true');await finder.press('Enter');
 await expect(page.getByRole('heading',{name:'Atún rojo',level:1})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Mejor evitar',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Volver',exact:true}).click();await expect(finder).toHaveValue('atun rjo');
 await finder.fill('queso cabr');await page.getByRole('option',{name:/Queso de cabra/}).click();
 await expect(page.getByRole('heading',{name:'Queso de cabra',level:1})).toBeVisible();
 await page.getByRole('button',{name:'Volver',exact:true}).click();await finder.fill('');
 await page.locator('input[aria-label="Archivos de carta desde inicio"]').setInputFiles(fixture('menu.pdf'));
 await expect(page.getByRole('heading',{name:'Analizar una carta'})).toBeVisible();
 await expect(page.locator('#menu-text')).toHaveValue(/Queso fresco[\s\S]*Solomillo con vino/,{timeout:30_000});
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await page.getByRole('button',{name:'Guía',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Guía de alimentos',level:1})).toBeVisible();
 await expect(page.getByRole('button',{name:'Ver más alimentos'})).toBeVisible();
 await page.getByRole('searchbox',{name:'Buscar en la guía'}).fill('jmaon serrano');
 await expect(page.locator('.food-card:visible').first()).toContainText('Jamón curado');
});

test('código y búsqueda de marca directamente desde el inicio',async({page,context})=>{
 const product={code:'8412345678905',product_name_es:'Queso de prueba',brands:'Marca test',ingredients_text_es:'leche pasteurizada, sal',allergens_tags:[],traces_tags:[],categories_tags:['en:cheeses']};
 const fulfill=async(route:import('@playwright/test').Route)=>route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, OPTIONS'},json:route.request().url().includes('/product/')?{product,status:'success'}:{hits:[product],page_count:1,count:1}});
 await context.route('https://world.openfoodfacts.org/**',fulfill);await context.route('https://search.openfoodfacts.org/**',fulfill);
 await page.goto('./');const finder=page.getByRole('combobox',{name:'Buscar alimento'});
 await finder.fill('8412345678905');await page.getByRole('button',{name:'Consultar',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Queso de prueba',level:1})).toBeVisible();
 await page.getByRole('button',{name:'Volver',exact:true}).click();await finder.fill('Marca test');
 await page.getByRole('button',{name:'Buscar productos «Marca test»'}).click();
 await expect(page.getByRole('searchbox',{name:'Producto o marca'})).toHaveValue('Marca test');
 await expect(page.getByRole('button',{name:/Queso de prueba/})).toBeVisible();
});

test('la carta distingue aptos con indicaciones, comprobación y evitar',async({page})=>{
 await page.goto('./');
 await page.getByRole('button',{name:'Escribir platos manualmente'}).click();
 await page.locator('#menu-text').fill('Hamburguesa Angus\nCroquetas de sepia\nPollo a la plancha\nTabla de quesos\nEntrecot poco hecho\nEspecial de la casa');
 await page.getByRole('button',{name:'Analizar 6 platos'}).click();
 await expect(page.getByRole('button',{name:'3 Apto'})).toBeVisible();
 await expect(page.getByRole('button',{name:'1 Comprobar'})).toBeVisible();
 await expect(page.getByRole('button',{name:'1 Evitar'})).toBeVisible();
 await expect(page.getByRole('button',{name:'1 Sin datos'})).toBeVisible();
 await page.getByRole('button',{name:'3 Apto'}).click();
 const dish=page.locator('.dish').filter({hasText:'Hamburguesa Angus'});
 await expect(dish.locator('.dish-quick-question')).toContainText('completamente hecho');
 await expect(dish.locator('.dish-quick-question')).toBeVisible();
 await dish.locator('summary').click();
 await expect(dish.locator('.finding.ok')).toBeVisible();
 await expect(dish.locator('.question')).toContainText('completamente hecho');
 await expect(page.getByText('Entrecot poco hecho',{exact:true})).toBeHidden();
});

test('catálogo ampliado: kiwi, búsqueda fuzzy y términos sin ficha',async({page})=>{
 await page.goto('./');
 const finder=page.getByRole('combobox',{name:'Buscar alimento'});
 await finder.fill('kiwwi');
 await expect(page.getByRole('option').first()).toContainText('Kiwi');
 await page.getByRole('option').first().click();
 await expect(page.getByRole('heading',{name:'Kiwi',level:1})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Apto con precauciones',exact:true})).toBeVisible();
 await expect(page.getByText(/Lava la superficie antes de pelar/)).toBeVisible();
 await page.getByRole('button',{name:'Volver',exact:true}).click();
 await finder.fill('hidroximetilbutirato');
 await expect(page.getByRole('option').first()).toContainText('Hidroximetilbutirato');
 await page.getByRole('option').first().click();
 await expect(page.getByRole('heading',{name:'Información insuficiente',exact:true})).toBeVisible();
 await expect(page.getByText('Nombre en el catálogo, sin ficha específica')).toBeVisible();
 await page.getByRole('button',{name:'Guía',exact:true}).click();
 await page.getByRole('combobox',{name:'Categoría de alimentos'}).selectOption('Catálogo adicional');
 await expect(page.getByRole('region',{name:'Guía de alimentos'}).locator('.food-card').first()).toBeVisible();
});
