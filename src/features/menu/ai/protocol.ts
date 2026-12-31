import recipes from './recipes.json';
import { normalize } from '../../../shared/domain';

export const MODEL = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
export const REVISION = '2c4055b12046f11709e9df2c122e59ffbdc2f900';
// A semantic match only proposes a hypothesis from a fixed vocabulary. No
// model-generated verdicts, unverified ingredients or medical claims.
export const INGREDIENTS = [
  'queso', 'leche', 'nata', 'mantequilla', 'huevo', 'mayonesa',
  'jamón curado', 'carne cruda', 'pescado crudo', 'pescado ahumado',
  'pescado', 'marisco', 'alcohol', 'frutos secos', 'cacahuete',
  'trigo', 'soja', 'sésamo', 'apio', 'mostaza', 'altramuz', 'sulfitos',
] as const;
export type Ingredient = typeof INGREDIENTS[number];
export type Interpretation = Ingredient[][];
export type WorkerInput = { lines: string[]; runtimeBase: string };
export type WorkerOutput =
  | { type: 'progress'; message: string }
  | { type: 'result'; ingredients: Interpretation; analyzed: number }
  | { type: 'error' };

type Recipe = { names: string[]; possible: Ingredient[] };
/** Reviewed culinary examples, not statements about a specific restaurant. */
export const RECIPES: Recipe[] = recipes as Recipe[];
export const EXAMPLES = RECIPES.flatMap((recipe, group) => recipe.names.map(name => ({ name, group })));

export function selectRecipe(scores: number[], line: string): Ingredient[] {
  if (scores.length !== EXAMPLES.length || scores.some(x => !Number.isFinite(x))) return [];
  const best = new Map<number, number>();
  for (const [i, example] of EXAMPLES.entries()) best.set(example.group, Math.max(scores[i], best.get(example.group) ?? -1));
  const ranked = [...best].sort((a,b) => b[1]-a[1]);
  const first = ranked[0], second = ranked[1];
  if (!first || first[1] < .76 || first[1] - (second?.[1] ?? -1) < .055) return [];
  const family = RECIPES[first[0]];
  const article = /^(?:pasta|salsa|queso|pollo|ensalada|carne|de|con|a|la|al|las|los|el|y|en|tarta|postre|italiana|casera|patatas|filete|tostada)$/;
  const tokens = normalize(line).split(' ');
  const distinctive = family.names.flatMap(n => normalize(n).split(' ')).filter(w => w.length >= 5 && !article.test(w));
  const anchored = distinctive.some(w => tokens.includes(w));
  if (!anchored && (first[1] < .91 || first[1] - (second?.[1] ?? -1) < .10)) return [];
  const body = ' ' + normalize(line) + ' ';
  // Already explicit ingredients belong to the rules, not an AI hypothesis.
  return RECIPES[first[0]].possible.filter(name => !body.includes(' ' + normalize(name) + ' '));
}
export function similarities(vector: number[], references: number[][]): number[] {
  return references.map(reference => reference.reduce((sum, component, i) => sum + component * vector[i], 0));
}
