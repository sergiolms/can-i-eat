import {describe,it,expect} from 'vitest';
import {FOODS} from '../src/features/food-safety';
import {CATALOG_TERMS,findReviewedFood} from '../src/features/food-safety';
import {analyze,overall,searchFoods} from '../src/features/food-safety';
import {DEFAULT_PROFILE,normalize,SOURCES} from '../src/shared/domain';
const verdict=(name:string,kind:'food'|'menu'='food')=>overall(analyze(name,DEFAULT_PROFILE,kind));
describe('cobertura del catálogo por familias',()=>{
 it('incluye cientos de fichas y miles de términos con procedencia',()=>{
  expect(FOODS.length).toBeGreaterThan(350);
  expect(CATALOG_TERMS.length).toBeGreaterThan(4500);
  expect(new Set(FOODS.map(f=>normalize(f.name))).size).toBe(FOODS.length);
  expect(new Set([...FOODS,...CATALOG_TERMS].map(f=>normalize(f.name))).size).toBe(FOODS.length+CATALOG_TERMS.length);
  for(const f of FOODS){expect(findReviewedFood(f.name)).toBe(f);expect(SOURCES[f.source]).toBeDefined();expect(verdict(f.name)).toBe(f.status)}
  console.info('Fichas:',FOODS.length,'Términos adicionales:',CATALOG_TERMS.length);
 });
 it.each([
  ['kiwi','Kiwi'],['kiwwi','Kiwi'],['kiwi amarillo','Kiwi'],['pera','Pera'],['mango','Mango'],['sandia','Sandía'],['melón','Melón'],['aguacate','Aguacate'],['brócoli','Brócoli'],['boniato','Boniato'],['garbanzo','Garbanzos'],['quinoa','Quinoa'],['almendra','Almendras'],['conejo','Conejo'],['rodaballo','Rodaballo'],['gouda','Gouda'],['tofu','Tofu'],['gazpacho','Gazpacho'],['yuca','Yuca'],['hidroximetilbutirato','Hidroximetilbutirato']
 ])('encuentra %s → %s',(q,name)=>expect(searchFoods(q)[0]?.name).toBe(name));
 it('kiwi tiene ficha con higiene y se puede consultar desde una carta',()=>{
  const results=analyze('Kiwi',DEFAULT_PROFILE,'food');
  expect(overall(results)).toBe('ok');expect(results[0].detail).toMatch(/Lava.*pelar/i);
  expect(verdict('kiwi','menu')).toBe('ok');
 });
 it('un término importado sin evidencia es desconocido, no apto',()=>{
  const f=searchFoods('hidroximetilbutirato')[0];expect(f.source).toBe('off-taxonomy');
  const results=analyze(f.name,DEFAULT_PROFILE);
  expect(overall(results)).toBe('unknown');expect(results.some(x=>x.source==='off-taxonomy')).toBe(true);
 });
 it.each(['rodaballo crudo','conejo poco hecho','pato al punto','chistorra cruda','hígado de pollo a la plancha','vieiras crudas','infusión de regaliz'])('detecta riesgos en nuevas familias: %s',name=>expect(verdict(name,'menu')).toBe('avoid'));
});

describe('valoraciones al montar resultados',()=>{
 it('evalúa todas las variantes de kiwi sin extrapolar composición',()=>{
  const results=searchFoods('kiwi');
  for(const name of ['Kiwi','Kiwi fresco','Kiwi Zespri Eco','Mermelada de kiwi','Siropes de kiwi','Sorbetes de kiwi','Yogures de kiwi']){
   expect(results.some(f=>f.name===name),name).toBe(true);
   const v=analyze(name,DEFAULT_PROFILE);
   expect(overall(v),name).not.toBe('unknown');
   expect(v.every(f=>!!f.detail),name).toBe(true);
  }
  expect(verdict('Kiwi fresco')).toBe('ok');
  expect(verdict('Kiwi Zespri Eco')).toBe('check');
  expect(verdict('Mermelada de kiwi')).toBe('check');
  expect(verdict('Sorbetes de kiwi')).toBe('check');
  expect(verdict('Yogures de kiwi')).toBe('check');
 });
 it('no convierte un nombre parecido, un suplemento o una receta desconocida en apto',()=>{
  expect(verdict('hidroximetilbutirato')).toBe('unknown');
  expect(verdict('kiwwi')).toBe('unknown');
  expect(verdict('kiwi con vino')).toBe('avoid');
  expect(verdict('yuca cruda')).toBe('avoid');
 });
 it('reutiliza las valoraciones de un perfil, no las de otro',async()=>{
  const {assessFood}=await import('../src/features/food-safety');
  const f=searchFoods('kiwi')[0];
  const a=assessFood(f,DEFAULT_PROFILE);
  expect(assessFood(f,{...DEFAULT_PROFILE})).toBe(a);
  expect(assessFood(f,{...DEFAULT_PROFILE,conditions:['fructose']}).status).toBe('check');
  expect(a.status).toBe('ok');
 });
});
