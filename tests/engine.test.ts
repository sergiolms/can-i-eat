import {describe,it,expect} from 'vitest';
import {analyze,overall,splitMenu,searchFoods} from '../src/engine';
import {DEFAULT_PROFILE,stage,type Product} from '../src/domain';
const status=(text:string,kind:'food'|'menu'='menu')=>overall(analyze(text,DEFAULT_PROFILE,kind));
describe('motor conservador',()=>{
 it('no vuelve verde algo desconocido',()=>expect(status('Especial de la casa')).toBe('unknown'));
 it('no confunde ibérico con jamón curado',()=>expect(status('Secreto ibérico a la plancha')).toBe('check'));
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
  ['jamon serrno','Jamón curado'],['jmaon serrano','Jamón curado'],['atun rjo','Atún rojo'],['rojo atun','Atún rojo'],['queso cabr','Queso de cabra'],['salmon ahumdo','Salmón ahumado'],['jmn','Jamón curado'],['leche no pasteurizada','Leche cruda'],['tirmisu','Tiramisú'],['hueov cocido','Huevo cocido'],['manchego','Queso curado']
 ])('encuentra %s como %s', (query,name)=>expect(searchFoods(query)[0]?.name).toBe(name));
 it('no inventa coincidencias para consultas sin relación',()=>expect(searchFoods('xyzzq')).toEqual([]));
 it('preserva distintas preparaciones y prioriza exactas',()=>{expect(searchFoods('salmon')[0]?.name).toBe('Salmón');expect(searchFoods('salmon').map(f=>f.name)).toContain('Salmón ahumado')});
 it('no modifica la clasificación por una coincidencia aproximada',()=>{expect(status('atun rjo','food')).not.toBe('ok');expect(status('salmon ahumdo','food')).not.toBe('ok');expect(status('Atún rojo','food')).toBe('avoid')});
});
