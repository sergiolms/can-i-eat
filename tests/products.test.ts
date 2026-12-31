import {describe,it,expect} from 'vitest';
import {mapProduct,normalizeCode} from '../src/features/products/api';
describe('productos',()=>{
 it('conserva ceros y valida códigos',()=>{expect(normalizeCode(' 0123456789012 ')).toBe('0123456789012');expect(normalizeCode('abc')).toBeNull()});
 it('prioriza etiqueta española y no inventa nutrientes',()=>{const p=mapProduct({code:'123',product_name:'Oat',product_name_es:'Avena',ingredients_text_es:'avena',allergens_tags:['en:gluten']});expect(p.name).toBe('Avena');expect(p.sugars).toBeUndefined();expect(p.allergens).toEqual(['en:gluten'])});
 it('rechaza imágenes no HTTPS de la base de datos',()=>expect(mapProduct({image_front_url:'javascript:alert(1)'}).image).toBe(''));
});

import {rankProducts} from '../src/features/products/rank';
it('ordena productos recuperados por coincidencias aproximadas sin perder resultados',()=>{
 const p=(name:string,brand:string)=>mapProduct({code:name,product_name_es:name,brands:brand});
 const result=rankProducts([p('Bebida de avena','Otra'),p('Yogur natural','Hacendado'),p('Yogur de fresa','Otra')],'yogru hacenddo');
 expect(result[0].name).toBe('Yogur natural');expect(result).toHaveLength(3);
});
