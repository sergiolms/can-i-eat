import { describe, expect, it } from 'vitest';
import { analyze, overall } from '../src/features/food-safety';
import { DEFAULT_PROFILE } from '../src/shared/domain';
import { assessMenuDish } from '../src/features/results/assessment-model';
import references from '../src/features/menu/ai/references.json';
import { selectRecipe, EXAMPLES, MODEL, REVISION } from '../src/features/menu/ai/protocol';
import { publicMenuUrl } from '../src/features/menu/menu-link';

describe('dairy vocabulary', () => {
  const lactose = { ...DEFAULT_PROFILE, conditions: ['lactose' as const] };
  const milk = { ...DEFAULT_PROFILE, conditions: ['milk' as const] };
  it('recognizes the exact reported dish and distinguishes DOP from generic cheese', () => {
    const dish = 'Tentación: patatas, huevo, jamón y parmesano';
    const finding = analyze(dish, lactose, 'menu').find(f => f.id === 'lactose');
    expect(finding).toMatchObject({ status: 'check', source: 'parmigiano', matched: 'parmesano' });
    expect(analyze(dish, milk, 'menu').find(f => f.id === 'allergy-milk')?.matched).toBe('parmesano');
    expect(analyze('Pollo con parmesano y nata', lactose, 'menu').find(f => f.id === 'lactose')?.title).toBe('Lácteos por comprobar');
  });
  it.each(['Gruyère','Provolone','Grana Padano','Pecorino','Gorgonzola','Cheddar'])('shares vocabulary for %s across rules', cheese => {
    const findings = analyze('Pasta con ' + cheese, lactose, 'menu');
    expect(findings.some(f => f.id === 'cheese' && f.status === 'check')).toBe(true);
    expect(findings.find(f => f.id === 'lactose')?.status).toBe('check');
    expect(analyze('Pasta con ' + cheese, milk, 'menu').find(f => f.id === 'allergy-milk')?.matched).toBeTruthy();
  });
});
describe('local model evidence boundary', () => {
  it('ships aligned reference embeddings for the pinned model', () => {
    expect(references.model).toBe(MODEL); expect(references.revision).toBe(REVISION);
    expect(references.names).toEqual(EXAMPLES.map(e => e.name));
    expect(references.vectors.every(v => v.length === 384 && v.every(Number.isFinite))).toBe(true);
  });
  it('requires a confident isolated semantic match, never a verdict or arbitrary ingredient', () => {
    const carbonara = EXAMPLES.findIndex(e => e.name === 'espaguetis a la carbonara');
    const scores = EXAMPLES.map((_, i) => i === carbonara ? .91 : .2);
    expect(selectRecipe(scores, 'Carbonara con huevo')).toEqual(['queso','jamón curado']);
    expect(selectRecipe([], 'A')).toEqual([]);
    expect(selectRecipe(EXAMPLES.map(() => .85), 'A')).toEqual([]);
    expect(selectRecipe(EXAMPLES.map(() => .5), 'A')).toEqual([]);
  });
  it('adds only check findings and never softens a known risk', () => {
    const possible = { possibleIngredients: ['huevo','queso'] };
    const f = assessMenuDish('Pasta a la carbonara', DEFAULT_PROFILE, possible);
    expect(f.find(x => x.id === 'ai-possible')).toMatchObject({ status: 'check' });
    expect(overall(assessMenuDish('Atún rojo', DEFAULT_PROFILE, possible))).toBe('avoid');
    expect(assessMenuDish('Manzana', DEFAULT_PROFILE, { possibleIngredients: ['apto'] }).some(f => f.id === 'ai-possible')).toBe(false);
  });
});
describe('menu URL policy', () => {
  it.each(['http://example.com','https://127.0.0.1','https://[::1]','https://foo.local','https://user:pw@example.com','https://example.com:8443','javascript:alert(1)','file:///tmp/menu.pdf'])('rejects %s', value => {
    expect(() => publicMenuUrl(value)).toThrow();
  });
  it('allows HTTPS public links with query strings', () => expect(publicMenuUrl('https://restaurant.example/carta.pdf?v=1#p2').href).toBe('https://restaurant.example/carta.pdf?v=1'));
});
