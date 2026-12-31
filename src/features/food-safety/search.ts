import { normalize } from '../../shared/domain';
import { LruCache } from '../../shared/lib/lru-cache';
import { normalizedScore } from '../../shared/lib/fuzzy';
import { FOODS, type Food } from './foods';
import { CATALOG_TERMS } from './catalog';
const index = (foods: Food[]) =>
  foods.map((food) => ({
    food,
    category: normalize(food.category),
    fields: [food.name, ...food.aliases].map(normalize),
  }));
// Build the normalized search index on the first non-empty search, not on app startup.
let indexes:
  | { indexed: ReturnType<typeof index>; catalogIndexed: ReturnType<typeof index> }
  | undefined;
function getIndexes() {
  return (indexes ??= { indexed: index(FOODS), catalogIndexed: index(CATALOG_TERMS) });
}
function externalScore(q: string, fields: string[], fuzzy: boolean) {
  let best = Infinity;
  for (let i = 0; i < fields.length; i++) {
    const t = fields[i];
    if (t === q) return i ? 1 : 0;
    if (t.startsWith(q))
      best = Math.min(best, 10 + (i ? 1 : 0) + Math.min(3, (t.length - q.length) / 20));
    else if (q.length >= 3 && t.includes(q))
      best = Math.min(best, 15 + (i ? 1 : 0) + Math.min(3, (t.length - q.length) / 20));
    else if (fuzzy && q.length >= 4 && q.length <= 70 && t.length <= 100)
      best = Math.min(best, normalizedScore(q, t) + (i ? 1 : 0));
  }
  return best;
}
const queryCache = new LruCache<string, Food[]>(64);
export function clearFoodSearchCache() {
  queryCache.clear();
}
export function searchFoods(query: string): Food[] {
  const q = normalize(query);
  if (!q) return FOODS;
  const hit = queryCache.get(q);
  if (hit) return hit;
  const result = calculateFoods(q);
  queryCache.set(q, result);
  return result;
}
function calculateFoods(q: string): Food[] {
  const { indexed, catalogIndexed } = getIndexes();
  const local = indexed
    .map(({ food, fields, category }, index) => {
      const score = Math.min(
        ...fields.map((field, i) => normalizedScore(q, field) + (i ? 1 : 0)),
        category.includes(q) ? 40 : Infinity
      );
      return { food, index, score };
    })
    .filter((x) => Number.isFinite(x.score));
  // Keep a one-character query fast and avoid flooding the guide with the external vocabulary.
  if (q.length < 2)
    return local.sort((a, b) => a.score - b.score || a.index - b.index).map((x) => x.food);
  const direct = catalogIndexed.map(({ food, fields }, index) => ({
    food,
    index: index + FOODS.length,
    score: externalScore(q, fields, false),
  }));
  // A direct match is more useful than thousands of approximate possibilities.
  // Use the full fuzzy pass only when neither index has a good literal match.
  const fuzzy =
    q.length >= 4 && !local.some((x) => x.score < 18) && !direct.some((x) => x.score < 18);
  const external = (
    fuzzy
      ? direct.map((r, i) => ({
          ...r,
          score: Math.min(r.score, externalScore(q, catalogIndexed[i].fields, true)),
        }))
      : direct
  )
    .filter((x) => Number.isFinite(x.score))
    .map((x) => ({ ...x, score: x.score <= 1 ? x.score + 0.25 : x.score + 35 }));
  return [...local, ...external]
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((x) => x.food);
}
