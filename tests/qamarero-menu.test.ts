import { describe, expect, it, vi } from 'vitest';
import { localMenuIds, parseQamareroMenu, qamareroSlug, readQamareroMenu } from '../src/features/menu/providers/qamarero';
import { assessMenuDish } from '../src/features/results/assessment-model';
import { DEFAULT_PROFILE } from '../src/shared/domain';
import { validEntries } from '../src/features/account/account-data';
import { menuEntry } from '../src/features/saved';
import { overall } from '../src/features/food-safety';

const slug = 'mariu-pizza-elche';
const restaurant = { id: 'restaurant1', menu: { id: 'menu1' },
  menus: [{ id: 'delivery', operatives: ['DELIVERY'] }, { id: 'menu1', operatives: ['TABLES_GRID'] }, { id: 'menu2', operatives: ['TABLES_GRID'] }] };
const fixture = {
  menu: { categories: ['food', 'hidden', 'beverages'] },
  categories: [
    { id: 'food', name: 'PIZZAS', visible: true, available: true, menuProducts: ['l1', 'l2', 'l3', 'l4'], subcategories: [] },
    { id: 'hidden', name: 'OCULTA', visible: false, available: true, menuProducts: ['l5'] },
    { id: 'beverages', name: 'CERVEZAS', visible: true, available: true, menuProducts: ['l6'] },
  ],
  products: [
    { id: 'p1', name: 'Pizza Test', description: 'Tomate, queso y jamón serrano', visible: true, available: true, allergens: ['GLUTEN','LACTOSE','NUTS','UNKNOWN'] },
    { id: 'p2', name: 'No visible', visible: false, available: true },
    { id: 'p3', name: 'Agotado', visible: true, available: false },
    { id: 'p4', name: 'Con tomate', description: 'Tomate fresco', visible: true, available: true, allergens: [] },
    { id: 'p5', name: 'Oculto por categoría', visible: true, available: true },
    { id: 'p6', name: 'Marca sin especificar', visible: true, available: true, allergens: [] },
    { id: 'orphan', name: 'Extra no incluido', visible: true, available: true },
  ],
  menuProducts: [1,2,3,4,5,6].map(i => ({ id: 'l'+i, productId: 'p'+i, categoryId: i<=4?'food':i===5?'hidden':'beverages', order: i })),
};
describe('cartas públicas Qamarero', () => {
  it('solo reconoce el dominio exacto y el modo local e ignora parámetros de seguimiento', () => {
    expect(qamareroSlug(new URL('https://r.qamarero.com/'+slug+'?mode=LOCAL&utm_source=google'))).toBe(slug);
    expect(qamareroSlug(new URL('https://r.qamarero.com.evil.example/'+slug))).toBeNull();
    expect(qamareroSlug(new URL('https://r.qamarero.com/'+slug+'?mode=DELIVERY'))).toBeNull();
    expect(qamareroSlug(new URL('https://r.qamarero.com/'+slug+'/cart'))).toBeNull();
    expect(localMenuIds(restaurant).menuIds).toEqual(['menu1','menu2']);
  });
  it('conserva platos, ingredientes y alérgenos sin interpretar sus nombres como OCR', () => {
    const dishes = parseQamareroMenu(fixture);
    expect(dishes.map(d=>d.line)).toEqual(['Pizza Test: Tomate, queso y jamón serrano','Con tomate: Tomate fresco','Marca sin especificar']);
    expect(dishes[0].reading?.declaredAllergens).toEqual(['gluten','lactose','nuts']);
    const profile = { ...DEFAULT_PROFILE, conditions: ['lactose','nuts'] as const };
    const findings = assessMenuDish(dishes[0].line, {...profile,conditions:[...profile.conditions]}, dishes[0].reading);
    expect(findings.find(f=>f.id==='allergy-nuts')?.status).toBe('avoid');
    expect(findings.find(f=>f.id==='lactose')?.title).toBe('Lactosa declarada en la carta');
    expect(overall(assessMenuDish('Miel', DEFAULT_PROFILE, {category:'CERVEZAS'}))).toBe('check');
    expect(assessMenuDish('Miel', {...DEFAULT_PROFILE,conditions:['milk']}, {declaredAllergens:['lactose']}).find(f=>f.id==='allergy-milk')?.status).toBe('check');
    expect(validEntries([{...menuEntry(dishes.map(d=>d.line),1),menuReadings:dishes.map(d=>d.reading)}])).toBe(true);
    expect(validEntries([{...menuEntry(['Miel'],1),menuReadings:[{declaredAllergens:['x'.repeat(41)]}]}])).toBe(false);
  });
  it('usa solo consultas de lectura fijas, conserva los platos de varias cartas y no manda cookies', async () => {
    const fetch = vi.fn(async (_url: string, opt: RequestInit) => {
      const body = JSON.parse(String(opt.body));
      const data = body.operationName === 'GetRestaurant' ? {restaurant} : {getPlainMenu:fixture};
      return new Response(JSON.stringify({data}), {headers:{'content-type':'application/json'}});
    });
    vi.stubGlobal('fetch',fetch);
    try {
      const result = await readQamareroMenu(slug,new AbortController().signal);
      expect(result.lines).toHaveLength(3);
      expect(result.uncertain).toBe(false);
      expect(fetch).toHaveBeenCalledTimes(3);
      for (const [url, opt] of fetch.mock.calls) {
        expect(url).toBe('https://qamarero.stellate.sh/');
        expect(opt).toMatchObject({method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
        expect(JSON.parse(String(opt.body)).query).toMatch(/^query /);
      }
    } finally { vi.unstubAllGlobals(); }
  });
  it('si una carta falla devuelve las demás con aviso; si todas fallan ofrece alternativa', async () => {
    vi.stubGlobal('fetch', vi.fn(async (_url: string,opt: RequestInit) => {
      const { operationName, variables } = JSON.parse(String(opt.body));
      const response = operationName==='GetRestaurant' ? {data:{restaurant}} :
        variables.input.menuId==='menu1' ? {data:{getPlainMenu:fixture}} : {errors:[{message:'no disponible'}]};
      return new Response(JSON.stringify(response), {headers:{'content-type':'application/json'}});
    }));
    try {
      expect((await readQamareroMenu(slug,new AbortController().signal)).uncertain).toBe(true);
      vi.stubGlobal('fetch',vi.fn(async()=>new Response('{}',{headers:{'content-type':'application/json'}})));
      await expect(readQamareroMenu(slug,new AbortController().signal)).rejects.toThrow('Descarga la carta');
    } finally { vi.unstubAllGlobals(); }
  });
});
