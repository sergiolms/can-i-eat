import {test, expect} from './fixtures';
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
 const slider=page.getByRole('slider',{name:'Trimestre del embarazo'});
 await slider.focus();await slider.press('ArrowRight');await expect(slider).toHaveValue('1');
 await page.getByRole('radio',{name:'Fecha prevista',exact:true}).click();
 await page.locator('input[type=date]').fill('2031-08-10');
 await page.getByRole('checkbox',{name:/Alergia a la leche/}).click();
 await page.getByRole('button',{name:'Guardar preferencias'}).click();
 await page.reload();
 await page.getByRole('button',{name:'Configurar perfil'}).click();
 await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('Usuario de prueba');
 await expect(page.getByRole('checkbox',{name:/Alergia a la leche/})) .toBeChecked();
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
  await page.getByRole('radio',{name:'Productos'}).click();
  await page.getByRole('searchbox',{name:'Producto o marca'}).fill('queso');
  await page.getByRole('button',{name:'Consultar'}).click();
  await page.getByRole('button',{name:/Queso de prueba/}).click();
  await expect(page.getByRole('heading',{name:'Queso de prueba',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Comprueba antes',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Inicio',exact:true}).click();
  await page.getByRole('searchbox',{name:'Producto o marca'}).fill('8412345678905');
  await page.getByRole('button',{name:'Consultar'}).click();
  await expect(page.getByRole('heading',{name:'Queso de prueba',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Inicio',exact:true}).click();
  await page.getByRole('button',{name:'Borrar búsqueda'}).click();
  await page.locator('.home-page input[aria-label="Foto del código de barras"]').setInputFiles(fixture('barcode.png'));
  await expect(page.getByRole('heading',{name:'Queso de prueba',exact:true})).toBeVisible({timeout:25_000});
 });
});
test('carta manual, PDF y OCR de imagen',async({page})=>{
 await page.goto('./');
 await page.getByRole('button',{name:/^Leer carta/}).click();
 await page.locator('#menu-text').fill('Atún rojo\nQueso frito con confitura de tomate\nEspecial de la casa');
 await page.getByRole('button',{name:'Analizar 3 platos'}).click();
 await expect(page.getByText('Atún rojo',{exact:true})).toBeVisible();
 await page.getByRole('radio',{name:'1 Sin datos'}).click();
 await expect(page.getByText('Especial de la casa',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Volver',exact:true}).click();
 await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.pdf'));
 await expect(page.locator('#menu-text')).toHaveValue(/Queso fresco[\s\S]*Solomillo con vino/,{timeout:30_000});
 await expect(page.getByText('Ver texto original',{exact:true})).toBeVisible();
 await page.locator('#menu-text').fill('Jam0n serran0\nP0llo asado');
 await expect(page.getByRole('checkbox',{name:/Jam0n/})).toBeChecked();
 await page.getByRole('button',{name:/Aplicar .* correcciones/}).click();
 await expect(page.locator('#menu-text')).toHaveValue(/Jamón serrano[\s\S]*Pollo asado/);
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
 await page.getByRole('button',{name:/^Escanear código/}).click();
 await page.waitForFunction(()=>{const video=document.querySelector('video');return !!video&&video.videoWidth>0&&video.readyState>=2},{timeout:20000});
 await expect(page.getByRole('button',{name:'Cerrar escáner'})).toBeVisible();
 await page.getByRole('button',{name:'Cerrar escáner'}).click();
 await expect(page.getByRole('button',{name:/^Escanear código/})).toBeVisible();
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
 await page.getByRole('button',{name:/^Leer carta/}).click();
 await page.locator('#menu-text').fill('Atún rojo\nMiel\nEspecial de la casa');
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await page.getByRole('button',{name:/^Leer carta/}).click();
 await expect(page.locator('#menu-text')).toHaveValue('Atún rojo\nMiel\nEspecial de la casa');
 await page.getByRole('button',{name:'Analizar 3 platos'}).click();
 const dish=page.locator('.dish').filter({hasText:'Atún rojo'});
 await expect(dish.locator('summary')).toBeVisible();
 await expect(dish).not.toHaveAttribute('open','');
 await dish.locator('summary').click();
 await expect(dish.locator('.source-link').first()).toBeVisible();
 await page.getByRole('radio',{name:'1 Sin datos'}).click();
 await expect(page.getByRole('radio',{name:'1 Sin datos'})).toBeChecked();
 await expect(page.getByText('Especial de la casa',{exact:true})).toBeVisible();
 await page.goBack();await expect(page.locator('#menu-text')).toHaveValue('Atún rojo\nMiel\nEspecial de la casa');
});

test('mobile-first: controles de 16px, zoom accesible, paneles sin desbordamiento',async({page})=>{
 const noOverflow=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
 const checkFields=async()=>{
  const fields=page.locator('input:not([type=checkbox]):not([type=radio]):not([type=file]):visible,textarea:visible,select:visible');
  for(const field of await fields.all()){
   expect(await field.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
   await field.focus();expect(await page.evaluate(()=>visualViewport?.scale||1)).toBe(1);
  }
 };
 await page.setViewportSize({width:320,height:680});await page.goto('./');
 await noOverflow();await checkFields();
 expect(await page.locator('meta[name=viewport]').getAttribute('content')).not.toMatch(/user-scalable\s*=\s*no|maximum-scale\s*=/i);
 await expect(page.locator('.home-page .viewfinder')).toBeHidden();await checkFields();await noOverflow();
 await page.getByRole('radio',{name:'Productos'}).check();
 await expect(page.getByRole('searchbox',{name:'Producto o marca'})).toBeVisible();await checkFields();await noOverflow();
 await page.getByRole('button',{name:'Inicio',exact:true}).click();
 await page.getByRole('button',{name:/^Leer carta/}).click();await checkFields();await noOverflow();
 await page.getByRole('button',{name:'Configurar perfil'}).click();
 await expect(page.getByRole('button',{name:'Cerrar',exact:true})).toBeFocused();
 await checkFields();await page.getByRole('radio',{name:'Fecha prevista',exact:true}).click();await checkFields();await noOverflow();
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
 await expect(page.getByRole('button',{name:/^Escanear código/})).toBeInViewport();
 await expect(page.getByRole('button',{name:/^Leer carta/})).toBeInViewport();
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
 await page.getByRole('button',{name:/^Leer carta/}).click();
 await page.locator('input[aria-label="Archivos de la carta"]').setInputFiles(fixture('menu.pdf'));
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
 await page.getByRole('radio',{name:'Productos'}).check();
 await page.getByRole('button',{name:'Consultar'}).click();
 await expect(page.getByRole('searchbox',{name:'Producto o marca'})).toHaveValue('Marca test');
 await expect(page.getByRole('button',{name:/Queso de prueba/})).toBeVisible();
});

test('la carta distingue aptos con indicaciones, comprobación y evitar',async({page})=>{
 await page.goto('./');
 await page.getByRole('button',{name:/^Leer carta/}).click();
 await page.locator('#menu-text').fill('Hamburguesa Angus\nCroquetas de sepia\nPollo a la plancha\nTabla de quesos\nEntrecot poco hecho\nEspecial de la casa');
 await page.getByRole('button',{name:'Analizar 6 platos'}).click();
 await expect(page.getByRole('radio',{name:'3 Apto'})).toBeVisible();
 await expect(page.getByRole('img',{name:/3 Apto/})).toBeVisible();
 const proportions=await page.locator('.distribution-bar').evaluate(el=>[...el.children].map(c=>c.getBoundingClientRect().width));
 expect(Math.max(...proportions)/Math.min(...proportions)).toBeGreaterThan(2.8);
 await expect(page.getByRole('radio',{name:'1 Comprobar'})).toBeVisible();
 await expect(page.getByRole('radio',{name:'1 Evitar'})).toBeVisible();
 await expect(page.getByRole('radio',{name:'1 Sin datos'})).toBeVisible();
 await page.getByRole('radio',{name:'3 Apto'}).click();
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
 await expect(page.locator('.result-page').getByText(/Lava la superficie antes de pelar/)).toBeVisible();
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

test('motion respects accessibility and remains interactive when disabled',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('./');
 const art=page.locator('.food-illustration');
 await expect(art).toBeVisible();
 await expect(art).toHaveAttribute('aria-hidden','true');
 expect(await art.locator('.fruit-leaf').evaluate(el=>getComputedStyle(el).animationName)).toBe('none');
 const finder=page.getByRole('combobox',{name:'Buscar alimento'});
 await finder.fill('kiwwi');
 await page.getByRole('option').first().click();
 await expect(page.getByRole('heading',{name:'Kiwi',level:1})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Apto con precauciones',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Guardar',exact:true}).click();
 await expect(page.getByRole('button',{name:'Guardado',exact:true})).toHaveAttribute('aria-pressed','true');
 const nav=page.getByRole('navigation',{name:'Navegación móvil'});
 await nav.getByRole('button',{name:'Guardados',exact:true}).click();
 await expect(nav).toHaveAttribute('data-active','saved');
 await expect(nav.getByRole('button',{name:'Guardados',exact:true})).toHaveAttribute('aria-current','page');
 await expect(page.getByRole('button',{name:/^Kiwi/})).toBeVisible();
 await nav.getByRole('button',{name:'Inicio',exact:true}).click();
 await expect(nav).toHaveAttribute('data-active','home');
 await expect(finder).toHaveValue('kiwwi');
 await expect(page.getByRole('button',{name:/^Escanear código/})).toBeHidden();
 await page.getByRole('button',{name:'Borrar búsqueda',exact:true}).click();
 await expect(page.getByRole('button',{name:/^Escanear código/})).toBeVisible();
 await page.getByRole('radio',{name:'Productos'}).check();
 await expect(page.getByRole('searchbox',{name:'Producto o marca'})).toBeVisible();
 expect(await page.locator('.action-tile').first().evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');
});

test('kiwi: valoración y explicación en todas las variantes visibles',async({page})=>{
 await page.goto('./');
 const finder=page.getByRole('combobox',{name:'Buscar alimento'});
 await finder.fill('kiwi');
 const more=page.getByRole('button',{name:/Ver más coincidencias/});
 if(await more.isVisible())await more.click();
 for(const name of ['Kiwi fresco','Kiwi Zespri Eco','Mermelada de kiwi','Siropes de kiwi','Sorbetes de kiwi','Yogures de kiwi']){
  const row=page.getByRole('option').filter({has:page.getByText(name,{exact:true})});
  await expect(row).toBeVisible();await expect(row.locator('.pill')).not.toHaveText('Sin datos');await expect(row.locator('small')).not.toBeEmpty();
 }
 const fresh=page.getByRole('option').filter({has:page.getByText('Kiwi fresco',{exact:true})});
 await expect(fresh.locator('.pill')).toHaveText('Apto');await fresh.click();
 await expect(page.getByRole('heading',{name:'Apto con precauciones',exact:true})).toBeVisible();
});

test.describe('caché de búsquedas y fichas',()=>{
 test.use({serviceWorkers:'block'});
 test('valora la página sin N+1, enriquece una parcial y reutiliza IndexedDB tras recargar',async({page,context})=>{
  const kiwi={code:'8412345678905',product_name_es:'Kiwi fresco',brands:'Marca',ingredients_text_es:'kiwi',allergens_tags:[],traces_tags:[],categories_tags:['en:kiwis']};
  const partial={...kiwi,code:'8412345678906',product_name_es:'Kiwi verde',ingredients_text_es:'',traces_tags:undefined};
  const enriched={...kiwi,code:partial.code,product_name_es:'Kiwi verde'};
  let searches=0,details=0;
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, OPTIONS'};
  await context.route('https://search.openfoodfacts.org/**',async route=>{
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   searches++;await route.fulfill({status:200,headers,json:{hits:[kiwi,partial],page_count:1,count:2}});
  });
  await context.route('https://world.openfoodfacts.org/**',async route=>{
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
   details++;await route.fulfill({status:200,headers,json:{product:enriched}});
  });
  const runSearch=async(term:string)=>{
   await page.getByRole('radio',{name:'Productos'}).check();
   await page.getByRole('searchbox',{name:'Producto o marca'}).fill(term);
   await page.getByRole('button',{name:'Consultar'}).click();
   await expect(page.locator('.assessed-product')).toHaveCount(2);
  };
  await page.goto('./');await runSearch('Kiwi');
  const first=page.locator('.assessed-product').filter({hasText:'Kiwi fresco'}),second=page.locator('.assessed-product').filter({hasText:'Kiwi verde'});
  await expect(first.locator('.pill')).toHaveText('Apto');await expect(second.locator('.pill')).toHaveText('Sin datos');
  expect(searches).toBe(1);expect(details).toBe(0);
  await first.click();await expect(page.getByRole('heading',{name:'Kiwi fresco',level:1})).toBeVisible();
  expect(details).toBe(0);await page.getByRole('button',{name:'Volver',exact:true}).click();
  await second.click();await expect(page.getByRole('heading',{name:'Kiwi verde',level:1})).toBeVisible();
  expect(details).toBe(1);await page.getByRole('button',{name:'Volver',exact:true}).click();
  await expect(second.locator('.pill')).toHaveText('Apto');
  await page.getByRole('button',{name:'Borrar búsqueda'}).click();await runSearch(' KIWI ');
  expect(searches).toBe(1);expect(details).toBe(1);
  await page.reload();await context.setOffline(true);await runSearch('kiwi');
  await expect(second.locator('.pill')).toHaveText('Apto');await first.click();
  await expect(page.getByRole('heading',{name:'Kiwi fresco',level:1})).toBeVisible();
  expect(searches).toBe(1);expect(details).toBe(1);
 });
});

test.describe('paginación y región',()=>{
 test.use({serviceWorkers:'block'});
 test('solo busca al confirmar, no repite páginas y separa el país; recalcula perfil localmente',async({page,context})=>{
  const calls:string[]=[];
  const base={product_name_es:'Kiwi fresco',brands:'Marca',ingredients_text_es:'kiwi',allergens_tags:[],traces_tags:[],categories_tags:['en:kiwis']};
  await context.route('https://search.openfoodfacts.org/**',async route=>{
   const url=new URL(route.request().url()),p=url.searchParams.get('page'),es=url.searchParams.get('q')?.includes('en:spain');
   calls.push((es?'ES':'ALL')+':'+p);
   const item={...base,code:p==='2'?'8412345678906':'8412345678905',product_name_es:p==='2'?'Kiwi segunda página':es?'Kiwi España':'Kiwi mundial'};
   await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:{hits:[item],page_count:es?2:1}});
  });
  await page.goto('./');await page.getByRole('radio',{name:'Productos'}).check();
  const field=page.getByRole('searchbox',{name:'Producto o marca'});
  await field.pressSequentially('kiwi');await page.waitForTimeout(300);expect(calls).toEqual([]);
  await page.getByRole('button',{name:'Consultar'}).click();await expect(page.locator('.assessed-product')).toHaveCount(1);
  await page.getByRole('button',{name:'Cargar más'}).click();await expect(page.locator('.assessed-product')).toHaveCount(2);
  expect(calls).toEqual(['ES:1','ES:2']);
  await page.getByRole('checkbox',{name:'Priorizar España'}).uncheck();await expect(page.locator('.assessed-product').first()).toContainText('Kiwi mundial');expect(calls).toEqual(['ES:1','ES:2','ALL:1']);
  await page.getByRole('checkbox',{name:'Priorizar España'}).check();await expect(page.locator('.assessed-product')).toHaveCount(2);expect(calls).toEqual(['ES:1','ES:2','ALL:1']);
  await page.getByRole('button',{name:'Configurar perfil'}).click();
  await page.getByRole('checkbox',{name:/Malabsorción de fructosa/}).check();
  await page.getByRole('button',{name:'Guardar preferencias'}).click();
  for(const row of await page.locator('.assessed-product').all())await expect(row.locator('.pill')).toHaveText('Comprobar');
  expect(calls).toEqual(['ES:1','ES:2','ALL:1']);
 });
});

test('modo invitado: la app funciona aunque Google y Firebase no estén disponibles',async({page,context})=>{
 await context.route(/https:\/\/(?:[^/]*\.firebaseapp\.com|[^/]*\.googleapis\.com|accounts\.google\.com)\//,r=>r.abort());
 let popups=0;const firestoreRequests:string[]=[];context.on('request',request=>{if(/firestore\.googleapis\.com|\/google\.firestore\.v1\.Firestore\//.test(request.url()))firestoreRequests.push(request.url())});page.on('popup',()=>popups++);
 await page.goto('./');await expect(page.getByRole('heading',{name:'¿Puedo comerlo?'})).toBeVisible();
 await page.getByRole('button',{name:'Miel',exact:true}).click();await expect(page.getByRole('heading',{name:'Apto con precauciones',exact:true})).toBeVisible();await page.getByRole('button',{name:'Guardar',exact:true}).click();
 await page.getByRole('button',{name:'Guardados',exact:true}).click();await expect(page.getByRole('button',{name:/^Miel/})).toBeVisible();
 await page.getByRole('button',{name:'Configurar perfil'}).click();await page.getByRole('button',{name:'Cuenta y datos'}).click();await expect(page.getByRole('heading',{name:'Modo invitado'})).toBeVisible();await page.getByRole('button',{name:'Preferencias',exact:true}).click();await page.getByPlaceholder('Tu nombre').fill('Invitado sin Google');await page.getByRole('button',{name:'Guardar preferencias'}).click();
 await page.reload();await page.getByRole('button',{name:'Configurar perfil'}).click();await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('Invitado sin Google');await page.getByRole('button',{name:'Cuenta y datos'}).click();await expect(page.getByRole('heading',{name:'Modo invitado'})).toBeVisible();await page.getByRole('button',{name:'Cerrar',exact:true}).click();
 await page.getByRole('button',{name:'Inicio',exact:true}).click();await page.getByRole('button',{name:/^Leer carta/}).click();await page.locator('#menu-text').fill('Miel\nAtún rojo');await page.getByRole('button',{name:'Analizar 2 platos'}).click();await expect(page.getByText('Atún rojo',{exact:true})).toBeVisible();expect(popups).toBe(0);expect(firestoreRequests).toEqual([]);
});

// Regression for iOS-sized screens: checkboxes used to stack above their labels
// and the sticky header/footer could cover the scrolling preference rows.
test('perfil: filas compactas, cabecera y guardado independientes del scroll', async ({page}) => {
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width:320,height:560});
 await page.goto('./');
 await page.getByRole('button',{name:'Configurar perfil'}).click();
 const dialog=page.getByRole('dialog',{name:'Tu perfil'});
 const body=dialog.locator('.modal-body');
 const header=dialog.locator('.modal-header');
 const footer=dialog.locator('.modal-footer');
 const save=dialog.getByRole('button',{name:'Guardar preferencias'});
 await expect(save).toBeInViewport();
 const positions=()=>dialog.evaluate(d=>{
  const h=d.querySelector('.profile-nav')!.getBoundingClientRect();
  const b=d.querySelector('.modal-body')!.getBoundingClientRect();
  const f=d.querySelector('.modal-footer')!.getBoundingClientRect();
  return {headerBottom:h.bottom,bodyTop:b.top,bodyBottom:b.bottom,footerTop:f.top};
 });
 await expect.poll(async()=>{const p=await positions();return p.bodyTop>=p.headerBottom&&p.bodyTop-p.headerBottom<=12&&Math.abs(p.bodyBottom-p.footerTop)<1}).toBe(true);
 const initial=await positions();
 await dialog.getByPlaceholder('Tu nombre').fill('Prueba de pestañas');
 await dialog.getByRole('button',{name:'Cuenta y datos'}).click();
 await expect(save).toBeHidden();
 await expect(dialog.getByRole('heading',{name:'Modo invitado'})).toBeVisible();
 await dialog.getByRole('button',{name:'Preferencias',exact:true}).click();
 await expect(dialog.getByPlaceholder('Tu nombre')).toHaveValue('Prueba de pestañas');
 for(const name of ['Intolerancia a la lactosa','Alergia al pescado','Alergia a frutos secos','Sensibilidad a sulfitos']){
  const input=dialog.getByRole('checkbox',{name,exact:true});
  await input.check();
  const row=await input.evaluate(e=>{
   const label=e.parentElement!.getBoundingClientRect(),check=e.parentElement!.querySelector('.condition-indicator')!.getBoundingClientRect(),text=e.parentElement!.querySelector('.condition-name')!.getBoundingClientRect();
   return {aligned:Math.abs(check.top+check.height/2-text.top-text.height/2)<2,sideBySide:check.left>=text.right,inside:check.right<=label.right+1,height:label.height};
  });
  expect(row.aligned&&row.sideBySide&&row.inside).toBe(true);
  expect(row.height).toBeLessThan(72);
 }
 await expect.poll(()=>body.evaluate(e=>e.scrollTop)).toBeGreaterThan(0);
 expect(await positions()).toEqual(initial);
 expect(await dialog.evaluate(e=>e.scrollWidth)).toBeLessThanOrEqual(320);
 await expect(save).toBeInViewport();
 await save.click();
 await page.getByRole('button',{name:'Configurar perfil'}).click();
 await expect(dialog.getByRole('checkbox',{name:'Alergia al pescado',exact:true})).toBeChecked();
 await expect(dialog.getByRole('checkbox',{name:'Sensibilidad a sulfitos',exact:true})).toBeChecked();
 await page.setViewportSize({width:1280,height:800});
 await expect(header).toBeInViewport();
 await expect(footer).toBeInViewport();
 await expect(save).toBeInViewport();
 const box=await dialog.boundingBox();expect(box!.width).toBeLessThan(620);
 await dialog.getByRole('button',{name:'Cerrar',exact:true}).click();
 await expect(page.getByRole('button',{name:'Configurar perfil'})).toBeFocused();
});

test('listas y carta: explicaciones con espacio y filtros compactos en 320 px',async({page})=>{
 await page.setViewportSize({width:320,height:680});await page.goto('./');
 const finder=page.getByRole('combobox',{name:'Buscar alimento'});
 await finder.fill('jamon');
 await expect(page.locator('.home-page .food-illustration')).toBeHidden();
 await expect(finder).toBeFocused();
 const card=page.getByRole('option').first();await expect(card).toBeVisible();
 const geometry=await card.evaluate(e=>{
  const title=e.querySelector('strong')!.getBoundingClientRect(),reason=e.querySelector('small')!.getBoundingClientRect(),pill=e.querySelector('.pill')!.getBoundingClientRect();
  return {titleWidth:title.width,reasonWidth:reason.width,pillWidth:pill.width,reasonRight:reason.right,pillRight:pill.right};
 });
 expect(geometry.reasonWidth).toBeGreaterThan(geometry.titleWidth);
 expect(geometry.reasonRight).toBeGreaterThanOrEqual(geometry.pillRight-1);
 await finder.fill('');
 await expect(page.locator('.home-page .food-illustration')).toBeVisible();
 await page.getByRole('button',{name:/^Leer carta/}).click();
 await page.locator('#menu-text').fill('Jamón serrano\nPollo asado\nEspecial de la casa\nQueso fresco');
 await page.getByRole('button',{name:'Analizar 4 platos'}).click();
 const filters=page.locator('.counts').locator('label');await expect(filters).toHaveCount(5);
 const tops=await filters.evaluateAll(rows=>rows.map(r=>Math.round(r.getBoundingClientRect().top)));
 expect(new Set(tops).size).toBe(1);
 await page.getByRole('radio',{name:'1 Sin datos'}).check();
 await expect(page.getByText('Especial de la casa',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
