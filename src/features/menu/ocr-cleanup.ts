import { FOODS, CATALOG_TERMS } from '../food-safety';
const words = /[\p{L}\p{N}]+/gu;
const fold = (s: string) =>
  s
    .toLocaleLowerCase('es')
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\u0001/g, 'ñ');
const dictionary = new Map<string, Set<string>>();
const before = new Map<string, Set<string>>(),
  after = new Map<string, Set<string>>();
function remember(map: Map<string, Set<string>>, key: string, value: string) {
  const set = map.get(key) || new Set<string>();
  set.add(value);
  map.set(key, set);
}
function add(s: string) {
  const tokens = s.match(words) || [];
  for (let i = 1; i < tokens.length; i++) {
    const a = fold(tokens[i - 1]),
      b = fold(tokens[i]);
    if (a.length > 2 && b.length > 2) {
      remember(before, b, a);
      remember(after, a, b);
    }
  }
  for (const token of tokens) {
    if (!/^\p{L}+$/u.test(token)) continue;
    const key = fold(token);
    const forms = dictionary.get(key) || new Set<string>();
    forms.add(token.toLocaleLowerCase('es'));
    dictionary.set(key, forms);
  }
}
// Defer the dictionary and contextual index until a menu is read.
let initialized = false;
function ensureDictionary() {
  if (initialized) return;
  for (const f of [...FOODS, ...CATALOG_TERMS]) {
    add(f.name);
    for (const alias of f.aliases) add(alias);
  }
  add('mollet mollets molletes mollete partidas partida entrantes para compartir arroces bocadillos hamburguesas sugerencias del dia temporada carnes pescados postres');
  add(
    'crudo cruda crudos crudas cocido cocida cocidos cocidas cocinado cocinada asado asada asados asadas ahumado ahumada ahumados ahumadas pasteurizado pasteurizada pasteurizados pasteurizadas curado curada curados curadas fresco fresca frescos frescas frito frita fritos fritas plancha horno hervido vapor reducción salsa sin con de del al a la las los un una y o en para por sobre entre más bien poco hecho hecha punto tipo estilo casa menú carta plato platos entrante entrantes principal postre postres bebidas ración raciones tapa tapas guarnición acompañamiento precio euros ibérico ibérica serrano serrana casero casera caseros caseras especial especialidad selección mezcla tierno tierna caliente frío fría escabeche marinado marinada gratinado gratinada confitado confitada caramelizado caramelizada crujiente picante suave fundido fundida relleno rellena cortado cortada loncheado loncheada rallado rallada natural ecológico ecológica vegetales verduras hortalizas ensalada espinacas patatas patata sepia calamar calamares gambas gamba jamón salmón atún pollo queso huevo huevos leche tomate tomates vino alcohol anis aceite aceitunas aguacate'
  );
  initialized = true;
}
const caseLike = (from: string, to: string) =>
  from === from.toUpperCase()
    ? to.toUpperCase()
    : from[0] === from[0].toUpperCase()
      ? to[0].toUpperCase() + to.slice(1)
      : to;
function preferred(key: string) {
  const forms = dictionary.get(key);
  if (!forms) return;
  const accented = [...forms].filter((f) => f !== key);
  return accented.length === 1
    ? accented[0]
    : forms.has(key)
      ? key
      : forms.size === 1
        ? [...forms][0]
        : undefined;
}
export type OcrCorrection = { from: string; to: string; count: number; likely: boolean };
// Formatting is safe; no uncertain ingredient or preparation changes are made here.
export function cleanOcrText(text: string) {
  return text
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u00a0\u202f\t]+/g, ' ')
    .replace(/[ \f\v]+/g, ' ')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}
function candidate(
  token: string,
  context: ReadonlySet<string> = new Set()
): { to: string; likely: boolean } | undefined {
  const key = fold(token);
  const common: Record<string, string> = {
    cebolia: 'cebolla', berenena: 'berenjena', berengena: 'berenjena',
    ahumdao: 'ahumado', pasteurziado: 'pasteurizado', pasteurziada: 'pasteurizada',
    cocindo: 'cocinado', serrnao: 'serrano',
  };
  if (common[key]) return { to: caseLike(token, common[key]), likely: true };
  if (key.length < 3 || key.length > 32 || /^\d+$/.test(key) || dictionary.has(key)) return;
  // Common visual OCR confusions, not a general language model. Only unambiguous candidates.
  const variants = new Set<string>();
  const swaps: [RegExp, string][] = [
    [/0/g, 'o'],
    [/1/g, 'l'],
    [/1/g, 'i'],
    [/5/g, 's'],
    [/8/g, 'b'],
    [/rn/g, 'm'],
    [/cl/g, 'd'],
    [/vv/g, 'w'],
  ];
  for (const [re, repl] of swaps) {
    const k = key.replace(re, repl);
    if (k !== key && dictionary.has(k)) variants.add(k);
  }
  const likely = variants.size === 1;
  if (variants.size > 1) return;
  if (!likely && key.length >= 5 && /^\p{L}+$/u.test(key)) {
    // Single deletion, insertion, substitution or adjacent transposition.
    const alphabet = 'abcdefghijklmnñopqrstuvwxyz';
    for (let i = 0; i <= key.length; i++) {
      if (i < key.length) {
        variants.add(key.slice(0, i) + key.slice(i + 1));
        if (i + 1 < key.length)
          variants.add(key.slice(0, i) + key[i + 1] + key[i] + key.slice(i + 2));
      }
      for (const a of alphabet) {
        variants.add(key.slice(0, i) + a + key.slice(i));
        if (i < key.length) variants.add(key.slice(0, i) + a + key.slice(i + 1));
      }
    }
    for (const k of variants) if (!dictionary.has(k)) variants.delete(k);
  }
  if (variants.size > 1 && context.size) {
    const contextual = [...variants].filter((k) => context.has(k));
    if (contextual.length === 1) {
      variants.clear();
      variants.add(contextual[0]);
    }
  }
  if (variants.size !== 1) return;
  const to = preferred([...variants][0]);
  return to ? { to: caseLike(token, to), likely } : undefined;
}
export function suggestOcrCorrections(text: string): OcrCorrection[] {
  if (!text.trim()) return [];
  ensureDictionary();
  const result = new Map<string, OcrCorrection>();
  const seen = new Set<string>();
  let processed = 0;
  for (const line of text.split('\n')) {
    if (processed >= 12000) break;
    const tokens = (line.match(words) || []).slice(0, 12000);
    for (const [i, token] of tokens.entries()) {
      if (++processed > 12000) break;
      if (result.has(token)) {
        result.get(token)!.count++;
        continue;
      }
      if (seen.has(token) || result.size >= 40) continue;
      seen.add(token);
      const key = fold(token);
      // Accent differences are proposed, never silently applied: e.g. 'si' vs 'sí'.
      const accent = key.length >= 4 && dictionary.has(key) ? preferred(key) : undefined;
      const context = new Set([
        ...(i > 0 ? after.get(fold(tokens[i - 1])) || [] : []),
        ...(i + 1 < tokens.length ? before.get(fold(tokens[i + 1])) || [] : []),
      ]);
      const found =
        accent && accent !== key && token.toLocaleLowerCase('es') === key
          ? { to: caseLike(token, accent), likely: true }
          : candidate(token, context);
      if (found && found.to !== token) result.set(token, { from: token, count: 1, ...found });
    }
  }
  return [...result.values()].sort((a, b) => Number(b.likely) - Number(a.likely));
}
export function applyOcrCorrections(text: string, corrections: OcrCorrection[]) {
  const chosen = new Map(corrections.map((c) => [c.from, c.to]));
  return text.replace(words, (w) => chosen.get(w) || w);
}
