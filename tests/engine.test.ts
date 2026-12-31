import {describe,it,expect} from 'vitest';
import {analyze,overall,searchFoods} from '../src/features/food-safety';
import {splitMenu} from '../src/features/menu/parse';
import {DEFAULT_PROFILE,stage,type Product} from '../src/shared/domain';
const status=(text:string,kind:'food'|'menu'='menu')=>overall(analyze(text,DEFAULT_PROFILE,kind));
describe('motor de seguridad alimentaria',()=>{
 it('no vuelve verde algo desconocido',()=>expect(status('Especial de la casa')).toBe('unknown'));
 it('no confunde ibérico con jamón curado',()=>expect(status('Secreto ibérico a la plancha')).toBe('ok'));
 it('no marca confitura como tomate crudo',()=>expect(analyze('Queso frito con confitura de tomate',DEFAULT_PROFILE,'menu').some(f=>f.id==='tomato')).toBe(false));
 it('detecta varios riesgos independientes',()=>{const f=analyze('Atún rojo con reducción de Pedro Ximénez',DEFAULT_PROFILE,'menu');expect(f.map(x=>x.id)).toEqual(expect.arrayContaining(['mercury','alcohol']));expect(overall(f)).toBe('avoid')});
 it('no equipara vinagre con alcohol',()=>expect(analyze('Ensalada con vinagre de vino',DEFAULT_PROFILE,'menu').some(f=>f.id==='alcohol')).toBe(false));
 it('no trata atún claro como atún rojo',()=>expect(status('Atún claro en conserva','food')).toBe('check'));
 it('detecta curado crudo',()=>expect(status('Jamón serrano','food')).toBe('avoid'));
 it('valora alimentos conocidos con condición',()=>expect(status('Huevo cocido','food')).toBe('ok'));
 it('no asume seguridad de productos sin ingredientes',()=>{const p:Product={code:'123',name:'Misterioso',brand:'',ingredients:'',allergens:[],traces:[],categories:[],image:''};expect(overall(analyze(p.name,DEFAULT_PROFILE,'product',p))).toBe('unknown')});
 it('las trazas registradas son relevantes',()=>{const p:Product={code:'123',name:'Galletas',brand:'',ingredients:'harina',allergens:[],traces:['en:peanuts'],categories:[],image:''};expect(overall(analyze(p.name,{...DEFAULT_PROFILE,conditions:['peanuts']},'product',p))).toBe('avoid')});
 it('distingue huevo líquido pasteurizado y trazas en un horneado',()=>{const p:Product={code:'123',name:'Magdalenas',brand:'',ingredients:'harina de trigo, huevo líquido pasteurizado, aceite, puede contener trazas de leche',allergens:['en:eggs'],traces:['en:milk'],categories:[],image:''};const result=analyze(p.name,DEFAULT_PROFILE,'product',p);expect(result.map(x=>x.id)).toEqual(['baked']);expect(overall(result)).toBe('ok');expect(overall(analyze(p.name,{...DEFAULT_PROFILE,conditions:['milk']},'product',p))).toBe('avoid')});
 it('no certifica un horneado con ingredientes en otro idioma',()=>{const p:Product={code:'123',name:'Biscuits',brand:'',ingredients:'flour, raw eggs, rum',ingredientsLanguage:'en',allergens:[],traces:[],categories:[],image:''};expect(overall(analyze(p.name,DEFAULT_PROFILE,'product',p))).toBe('unknown')});
 it('no permite que un horneado esconda un ingrediente de riesgo',()=>{const p:Product={code:'123',name:'Bizcocho',brand:'',ingredients:'harina, huevo, ron',allergens:[],traces:[],categories:[],image:''};expect(overall(analyze(p.name,DEFAULT_PROFILE,'product',p))).toBe('avoid')});
 it('detecta el alérgeno declarado en texto de trazas aun sin etiqueta estructurada',()=>{const p:Product={code:'123',name:'Pan',brand:'',ingredients:'harina, puede contener trazas de cacahuetes',allergens:[],traces:[],categories:[],image:''};expect(overall(analyze(p.name,{...DEFAULT_PROFILE,conditions:['peanuts']},'product',p))).toBe('avoid')});
 it('no certifica ausencia de alérgenos',()=>expect(overall(analyze('Arroz',{...DEFAULT_PROFILE,conditions:['nuts']},'food'))).toBe('check'));
 it('búsqueda sensible a acentos',()=>expect(searchFoods('jamon').length).toBeGreaterThan(0));
 it('permite editar las líneas sin precios ni encabezados',()=>expect(splitMenu('ENTRANTES\nCroquetas 5,50 €\n(queso y jamón)\nPOSTRES\nTarta 6 €')).toEqual(['Croquetas (queso y jamón)','Tarta']));
 it('calcula etapa por fecha con modo manual alternativo',()=>{expect(stage({...DEFAULT_PROFILE,dueDate:'2031-08-10',stageMode:'date'},new Date(2030,11,30)).week).toBe(8);expect(stage({...DEFAULT_PROFILE,trimester:2}).trimester).toBe(2)});
});

describe('fuzzy finder (solo búsqueda)',()=>{
 it.each([
  ['jamon serrno','Jamón curado'],['jmaon serrano','Jamón curado'],['atun rjo','Atún rojo'],['rojo atun','Atún rojo'],['queso cabr','Queso de cabra'],['salmon ahumdo','Salmón ahumado'],['jmn','Jamón curado'],['leche no pasteurizada','Leche cruda'],['tirmisu','Tiramisú'],['hueov cocido','Huevo cocido'],['manchego','Queso manchego']
 ])('encuentra %s como %s', (query,name)=>expect(searchFoods(query)[0]?.name).toBe(name));
 it('no inventa coincidencias para consultas sin relación',()=>expect(searchFoods('xyzzq')).toEqual([]));
 it('preserva distintas preparaciones y prioriza exactas',()=>{expect(searchFoods('salmon')[0]?.name).toBe('Salmón');expect(searchFoods('salmon').map(f=>f.name)).toContain('Salmón ahumado')});
 it('no modifica la clasificación por una coincidencia aproximada',()=>{expect(status('atun rjo','food')).not.toBe('ok');expect(status('salmon ahumdo','food')).not.toBe('ok');expect(status('Atún rojo','food')).toBe('avoid')});
});

describe('semáforo: apto con condiciones, no ausencia de riesgo',()=>{
 it.each([
  'Pollo a la plancha','Pollo asado con patatas','Hamburguesa Angus','Secreto ibérico a la plancha',
  'Solomillo de ternera','Entrecot a la brasa','Cordero asado','Lomo de cerdo','Calamares fritos',
  'Merluza a la plancha','Gambas a la plancha','Salmón al horno','Croquetas de sepia',
  'Mejillones al vapor','Huevo cocido','Tortilla bien cuajada','Leche pasteurizada',
  'Tomate frito','Zumo pasteurizado'
 ])('valora %s como apto con precauciones',name=>expect(status(name)).toBe('ok'));
 it.each(['Ternera','Cerdo','Hamburguesa','Gambas','Pulpo','Croquetas de sepia'])('mantiene coherencia en la consulta directa de %s',name=>expect(status(name,'food')).toBe('ok'));
 it.each([
  'Hamburguesa poco hecha','Hamburguesa Angus al punto','Entrecot poco hecho',
  'Pollo crudo','Solomillo de ternera al punto','Tartar de buey','Carpaccio de ternera',
  'Merluza cruda','Calamares crudos','Salmón ahumado','Bacalao marinado',
  'Croquetas de sepia con vino','Hamburguesa con jamón serrano','Atún rojo a la plancha',
  'Pollo con salsa de Pedro Ximénez','Pollo con vinagre de vino y reducción de vino',
  'Chorizo cocinado y jamón serrano','Venado a la plancha','Tortilla poco cuajada',
  'Foie refrigerado','Merluza con leche no pasteurizada','Pollo con brotes crudos',
  'Salmón con huevo cocido y huevo crudo'
 ])('el riesgo específico prevalece en %s',name=>expect(status(name)).toBe('avoid'));
 it.each([
  'Ostras','Atún a la plancha','Pescado del día','Tabla de quesos','Alioli casero',
  'Hamburguesa con mayonesa','Hamburguesa con manchego','Pollo con ensalada cruda',
  'Queso frito con confitura de tomate','Croquetas de la casa','Salmon ahumdo','Cerveza sin alcohol',
  'Mejillones al vapor y ostras'
 ])('mantiene la comprobación específica en %s',name=>expect(status(name)).toBe('check'));
 it('muestra la condición y pregunta incluso en verde',()=>{
  const f=analyze('Hamburguesa Angus',DEFAULT_PROFILE,'menu').find(x=>x.id==='meat');
  expect(f?.status).toBe('ok');expect(f?.detail).toContain('70 °C');expect(f?.question).toContain('completamente hecho');
 });
 it('no convierte un plato sin identificar en verde por un solo ingrediente',()=>expect(status('Especial de la casa con tomate frito')).toBe('unknown'));
 it('no certifica un producto desconocido por contener un ingrediente compatible',()=>{
  const p:Product={code:'123',name:'Especial',brand:'',ingredients:'leche pasteurizada, agua',allergens:[],traces:[],categories:[],image:''};
  expect(overall(analyze(p.name,DEFAULT_PROFILE,'product',p))).toBe('unknown');
 });
 it('mantiene la revisión de productos cárnicos envasados',()=>{
  const p:Product={code:'123',name:'Pollo',brand:'',ingredients:'pollo, sal',allergens:[],traces:[],categories:[],image:''};
  expect(overall(analyze(p.name,DEFAULT_PROFILE,'product',p))).toBe('check');
 });
 it('no borra las advertencias de alergia',()=>{
  expect(overall(analyze('Calamares fritos',{...DEFAULT_PROFILE,conditions:['shellfish']},'menu'))).toBe('check');
  const p:Product={code:'123',name:'Gambas',brand:'',ingredients:'gambas',allergens:['en:crustaceans'],traces:[],categories:[],image:''};
  expect(overall(analyze(p.name,{...DEFAULT_PROFILE,conditions:['shellfish']},'product',p))).toBe('avoid');
 });
 it('distingue intolerancia a lactosa de alergia a leche sin certificar ausencia',()=>{
  const profile={...DEFAULT_PROFILE,conditions:['lactose' as const]};
  expect(overall(analyze('Pollo a la plancha',profile,'menu'))).toBe('ok');
  expect(overall(analyze('Pollo con salsa de nata',profile,'menu'))).toBe('check');
  expect(overall(analyze('Croquetas de sepia',profile,'menu'))).toBe('check');
  expect(overall(analyze('Especial de la casa',profile,'menu'))).toBe('unknown');
  expect(overall(analyze('Pollo a la plancha',{...DEFAULT_PROFILE,conditions:['milk']},'menu'))).toBe('check');
 });
 it('no usa un ingrediente apto para tapar un riesgo independiente en la misma frase',()=>{
  expect(status('Huevo cocido y tortilla')).toBe('check');
  expect(status('Tomate frito y tomate fresco')).toBe('check');
  expect(status('Leche pasteurizada y leche cruda')).toBe('avoid');
 });
});

describe('tratamiento declarado por ingrediente',()=>{
 it.each(['Queso fresco de leche pasteurizada','Brie pasteurizado','Mozzarella pasteurizada','Mayonesa con huevo pasteurizado','Alioli con huevos pasteurizados'])('valora tratamiento indicado en %s',name=>expect(status(name)).toBe('ok'));
 it('no extiende la pasteurización a otro ingrediente',()=>{
  expect(status('Queso fresco de leche pasteurizada y burrata')).toBe('check');
  expect(status('Mayonesa con huevo pasteurizado y tiramisú')).toBe('check');
  expect(status('Queso fresco de leche pasteurizada y queso rallado')).toBe('avoid');
 });
 it('mantiene la precaución en un sándwich envasado con relleno conocido',()=>{
  const p:Product={code:'123',name:'Sándwich de pollo',brand:'',ingredients:'pan, pollo, sal',allergens:[],traces:[],categories:[],image:''};
  expect(overall(analyze(p.name,DEFAULT_PROFILE,'product',p))).toBe('avoid');
 });
});

describe('variantes de preparación',()=>{
 it.each(['Hamburguesa de vacuno poco hecha','Carne roja vuelta y vuelta','Filete de ternera medium rare','Queso fresco no pasteurizado'])('no devuelve verde ni amarillo para %s',name=>expect(status(name)).toBe('avoid'));
 it('no confunde una guarnición cruda con carne cruda',()=>{
  const f=analyze('Pollo con verduras crudas',DEFAULT_PROFILE,'menu');
  expect(f.some(x=>x.id==='raw-meat')).toBe(false);expect(overall(f)).toBe('check');
 });
 it('no confunde un sándwich de helado con un sándwich preparado salado',()=>{
  const p:Product={code:'123',name:'Sándwich de helado',brand:'',ingredients:'leche pasteurizada, azúcar',allergens:[],traces:[],categories:[],image:''};
  expect(analyze(p.name,DEFAULT_PROFILE,'product',p).some(f=>f.id==='packed')).toBe(false);
 });
});
