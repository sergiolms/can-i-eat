import {describe,it,expect} from 'vitest';
import {mapProduct,normalizeCode} from '../src/products';
describe('productos',()=>{
 it('conserva ceros y valida códigos',()=>{expect(normalizeCode(' 0123456789012 ')).toBe('0123456789012');expect(normalizeCode('abc')).toBeNull()});
 it('prioriza etiqueta española y no inventa nutrientes',()=>{const p=mapProduct({code:'123',product_name:'Oat',product_name_es:'Avena',ingredients_text_es:'avena',allergens_tags:['en:gluten']});expect(p.name).toBe('Avena');expect(p.sugars).toBeUndefined();expect(p.allergens).toEqual(['en:gluten'])});
 it('rechaza imágenes no HTTPS de la base de datos',()=>expect(mapProduct({image_front_url:'javascript:alert(1)'}).image).toBe(''));
});
