import { normalize } from '../../shared/domain';
import { FOODS, type Food } from './foods';
import taxonomy from './data/off-taxonomy.json';

// The curated guide and imported vocabulary are separate. OFF names are not
// medical evidence. They are only discoverable terms, never blanket approval.
const reviewedByName = new Map<string, Food>();
for (const f of FOODS)
  for (const term of [f.name, ...f.aliases]) {
    const key = normalize(term);
    if (!reviewedByName.has(key)) reviewedByName.set(key, f);
  }
// Exact canonical name takes precedence over an alias with the same spelling.
for (const f of FOODS) reviewedByName.set(normalize(f.name), f);
export const findReviewedFood = (text: string) => reviewedByName.get(normalize(text));
const dictionary = new Map<string, Food>();
for (const row of taxonomy.entries) {
  const [name, aliases] = row as [string, string[]];
  const key = normalize(name);
  if (!key || reviewedByName.has(key) || dictionary.has(key)) continue;
  const uniqueAliases = [...new Set(aliases)].filter(
    (a) => !reviewedByName.has(normalize(a)) && normalize(a) !== key
  );
  dictionary.set(key, {
    name,
    aliases: uniqueAliases,
    category: 'Catálogo adicional',
    icon: '🍽️',
    status: 'unknown',
    detail:
      'Nombre disponible en la taxonomía de Open Food Facts; no tiene una ficha específica de seguridad alimentaria en el embarazo.',
    source: 'off-taxonomy',
  });
}
export const CATALOG_TERMS = [...dictionary.values()];
const externalNames = new Map<string, Food>();
for (const f of CATALOG_TERMS)
  for (const n of [f.name, ...f.aliases]) {
    const key = normalize(n);
    if (!externalNames.has(key)) externalNames.set(key, f);
  }
for (const f of CATALOG_TERMS) externalNames.set(normalize(f.name), f);
export function findCatalogTerm(text: string) {
  const n = normalize(text);
  return reviewedByName.has(n) ? undefined : externalNames.get(n);
}
export function isCatalogOnly(text: string) {
  return !!findCatalogTerm(text);
}

// Literal component index. No fuzzy matches or search query substitution are used
// in safety inference. Only plain fresh variants may inherit a green status.
const componentIndex = new Map<string, Food>();
let longest = 1;
for (const f of FOODS)
  for (const n of [f.name, ...f.aliases]) {
    const key = normalize(n);
    if (!key || key.length < 3) continue;
    longest = Math.max(longest, key.split(' ').length);
    if (!componentIndex.has(key)) componentIndex.set(key, f);
  }
for (const f of FOODS) componentIndex.set(normalize(f.name), f);
const rawCore = new Set([
  'manzana',
  'platano',
  'naranja',
  'fresas',
  'uvas',
  'melon',
  'tomate',
  'zanahoria',
]);
function freshBase(name: string) {
  const key = name
    .replace(/^(?:fresc[oa]s?|ecologic[oa]s?|organic[oa]s?|bio) /, '')
    .replace(/ (?:fresc[oa]s?|ecologic[oa]s?|organic[oa]s?|bio|enter[oa]s?|madur[oa]s?)$/, '');
  if (key === name) return undefined;
  const f = reviewedByName.get(key);
  return f?.status === 'ok' && (f.context === 'fresh-produce' || rawCore.has(normalize(f.name)))
    ? f
    : undefined;
}
export function catalogContext(text: string): { food: Food; plainFresh: boolean } | undefined {
  const term = findCatalogTerm(text);
  if (!term) return;
  const name = normalize(term.name),
    fresh = freshBase(normalize(text));
  if (fresh) return { food: fresh, plainFresh: true };
  // Compound names identify a component, not a complete list of ingredients.
  const tokens = name.split(' ');
  for (let size = Math.min(longest, tokens.length); size >= 1; size--)
    for (let i = 0; i + size <= tokens.length; i++) {
      const food = componentIndex.get(tokens.slice(i, i + size).join(' '));
      if (food && food.status !== 'unknown') return { food, plainFresh: false };
    }
}
