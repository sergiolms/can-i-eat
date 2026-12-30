import {describe,it,expect} from 'vitest';
import {FOODS} from '../src/foods';
import {CATALOG_TERMS,findReviewedFood} from '../src/catalog';
import {analyze,overall,searchFoods} from '../src/engine';
import {DEFAULT_PROFILE,normalize,SOURCES} from '../src/domain';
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
