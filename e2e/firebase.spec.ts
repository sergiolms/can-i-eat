import {test,expect,type Page} from '@playwright/test';
test.skip(process.env.TEST_FIREBASE_EMULATOR!=='1','Requiere build y emuladores locales; no se usan cuentas reales.');
test.use({serviceWorkers:'block'});
async function openProfile(page:Page){await page.getByRole('button',{name:'Configurar perfil'}).click()}
async function closeProfile(page:Page){await page.getByRole('button',{name:'Cerrar',exact:true}).click()}
async function signIn(page:Page,id:string){await page.waitForFunction(()=>typeof (globalThis as any).__cieEmulatorSignIn==='function');await page.evaluate(async id=>{await (globalThis as any).__cieEmulatorSignIn(id)},id);await expect(page.getByRole('heading',{name:'Cuenta '+id,exact:true})).toBeVisible()}
async function activate(page:Page){await page.getByRole('checkbox',{name:/Quiero sincronizar/}).check();await page.getByRole('button',{name:'Activar sincronización'}).click();await expect(page.getByText(/^Sincronizada ·/)).toBeVisible({timeout:30000})}
test('cuentas aisladas, consentimiento, importación, sincronización entre dispositivos y recuperación offline',async({page,browser})=>{
 await page.goto('./');await openProfile(page);
 await expect(page.getByRole('button',{name:'Iniciar sesión con Google'})).toBeEnabled();await page.getByPlaceholder('Tu nombre').fill('Invitado');await page.getByRole('button',{name:'Guardar preferencias'}).click();
 await page.getByRole('button',{name:'Miel',exact:true}).click();await page.getByRole('button',{name:'Guardar',exact:true}).click();await openProfile(page);
 await signIn(page,'alice');await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('');
 await expect(page.getByRole('button',{name:'Activar sincronización'})).toBeDisabled();await expect(page.getByRole('button',{name:'Importar datos de invitado'})).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Importar datos de invitado'}).click();await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('Invitado');await activate(page);
 await page.getByRole('checkbox',{name:/Intolerancia a la lactosa/}).check();await page.getByRole('button',{name:'Guardar preferencias'}).click();await openProfile(page);await expect(page.getByText(/^Sincronizada ·/)).toBeVisible({timeout:30000});
 // A separate browser context has no local state; only Firestore can restore it.
 const remote=await browser.newContext({serviceWorkers:'block'});const p2=await remote.newPage();await p2.goto(page.url());await openProfile(p2);await signIn(p2,'alice');await expect(p2.getByPlaceholder('Tu nombre')).toHaveValue('');await activate(p2);await expect(p2.getByPlaceholder('Tu nombre')).toHaveValue('Invitado');await expect(p2.getByRole('checkbox',{name:/Intolerancia a la lactosa/})).toBeChecked();await closeProfile(p2);await p2.getByRole('button',{name:'Guardados',exact:true}).click();await expect(p2.getByRole('button',{name:/^Miel/})).toBeVisible();
 // Make an offline edit in the second context, reconnect and sync.
 await remote.setOffline(true);await openProfile(p2);await p2.getByPlaceholder('Tu nombre').fill('Cambio offline');await p2.getByRole('button',{name:'Guardar preferencias'}).click();await remote.setOffline(false);await openProfile(p2);await expect(p2.getByText(/^Sincronizada ·/)).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'Sincronizar ahora'}).click();await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('Cambio offline',{timeout:30000});
 // Sign out and ensure neither guest nor another account sees private data.
 await page.getByRole('button',{name:'Cerrar sesión'}).click();await expect(page.getByRole('heading',{name:'Modo invitado'})).toBeVisible();await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('');await signIn(page,'bob');await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('');await activate(page);await closeProfile(page);await page.getByRole('button',{name:'Guardados',exact:true}).click();await expect(page.getByRole('heading',{name:'Todavía no tienes favoritos'})).toBeVisible();
 await openProfile(page);await page.getByRole('button',{name:'Cerrar sesión'}).click();await expect(page.getByRole('heading',{name:'Modo invitado'})).toBeVisible();await signIn(page,'alice');await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('Cambio offline');await page.reload();await openProfile(page);await expect(page.getByRole('heading',{name:'Cuenta alice'})).toBeVisible({timeout:20000});await expect(page.getByPlaceholder('Tu nombre')).toHaveValue('Cambio offline');await remote.close();
});
