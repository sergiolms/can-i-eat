import type { Product } from '../../shared/domain';
import { rankProducts } from './rank';
import { cacheGet, cacheGetMany, cachePutMany } from './cache';
const CONTACT = 'CanIEat/0.1 (https://github.com/sergiolms/can-i-eat)';
const FIELDS =
  'code,product_name,product_name_es,brands,ingredients_text,ingredients_text_es,allergens_tags,traces_tags,categories_tags,image_front_small_url,image_front_url,quantity,last_modified_t,nutriments,lang';
export const PRODUCT_TTL = 7 * 86400000,
  SEARCH_TTL = 86400000;
export type ProductResult = {
  product: Product | null;
  cached: boolean;
  stale?: boolean;
  fetchedAt: number;
};
export type SearchResult = {
  products: Product[];
  more: boolean;
  cached: boolean;
  stale?: boolean;
  fetchedAt: number;
};
function str(v: unknown) {
  return typeof v === 'string' ? v : '';
}
function tags(v: unknown) {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}
function localized(v: unknown): string {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const obj = v as Record<string, unknown>;
    return (
      str(obj.es) ||
      str(obj.main) ||
      str(obj.en) ||
      Object.values(obj).find((x): x is string => typeof x === 'string') ||
      ''
    );
  }
  return '';
}
function nutrient(v: unknown) {
  return typeof v === 'number' &&
    Number.isFinite(v) &&
    v >= 0 &&
    v <= 100 &&
    (v === 0 || v >= 0.0001)
    ? Math.round(v * 100) / 100
    : undefined;
}
function safeImage(v: unknown) {
  const s = str(v);
  try {
    const u = new URL(s);
    return u.protocol === 'https:' &&
      (u.hostname === 'openfoodfacts.org' || u.hostname.endsWith('.openfoodfacts.org'))
      ? s
      : '';
  } catch {
    return '';
  }
}
export function mapProduct(raw: Record<string, unknown>): Product {
  const n =
    raw.nutriments && typeof raw.nutriments === 'object'
      ? (raw.nutriments as Record<string, unknown>)
      : {};
  return {
    code: str(raw.code) || str(raw._id) || str(raw.id),
    name: str(raw.product_name_es) || localized(raw.product_name) || 'Producto sin nombre',
    brand: Array.isArray(raw.brands)
      ? tags(raw.brands)
          .map((x) => x.replace(/^xx:/, ''))
          .join(', ')
      : str(raw.brands),
    ingredients: str(raw.ingredients_text_es) || localized(raw.ingredients_text),
    ingredientsLanguage:
      str(raw.ingredients_text_es) ||
      str((raw.ingredients_text as Record<string, unknown> | undefined)?.es)
        ? 'es'
        : str(raw.lang) || (localized(raw.ingredients_text) ? 'unknown' : undefined),
    allergens: tags(raw.allergens_tags),
    traces: tags(raw.traces_tags),
    categories: tags(raw.categories_tags),
    image: safeImage(raw.image_front_small_url) || safeImage(raw.image_front_url),
    quantity: str(raw.quantity),
    modified: typeof raw.last_modified_t === 'number' ? raw.last_modified_t : undefined,
    sugars: nutrient(n.sugars_100g),
    carbohydrates: nutrient(n.carbohydrates_100g),
  };
}
export function normalizeCode(input: string) {
  const code = input.replace(/\s/g, '');
  return /^\d{8}$|^\d{12,14}$/.test(code) ? code : null;
}
// The exact query sent to OFF is also the cache key. Whitespace/case differences
// do not create duplicate traffic; accents are retained for provider matching.
export function normalizeProductSearch(query: string) {
  return query
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('es');
}
class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}
const cooldown = new Map<string, number>();
function retryAfter(response: Response) {
  const value = response.headers.get('Retry-After');
  const seconds = Number(value);
  return value && Number.isFinite(seconds)
    ? Math.max(1000, seconds * 1000)
    : value && Number.isFinite(Date.parse(value))
      ? Math.max(1000, Date.parse(value) - Date.now())
      : 60000;
}
async function request(
  url: string,
  signal?: AbortSignal,
  group: 'search' | 'product' = 'product'
): Promise<Record<string, unknown>> {
  signal?.throwIfAborted();
  if ((cooldown.get(group) || 0) > Date.now())
    throw new RequestError('La base de datos está ocupada. Inténtalo más tarde.', 429);
  // A timeout and caller cancellation are composed without requiring AbortSignal.any
  // (older mobile browsers still support AbortController).
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(url.includes('search.openfoodfacts.org') ? {} : { 'X-User-Agent': CONTACT }),
      },
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
    if (response.status === 404 && group === 'product') return { status: 0 };
    if (response.status === 429 || response.status === 503) {
      cooldown.set(group, Date.now() + retryAfter(response));
      throw new RequestError(
        'La base de datos está ocupada. Inténtalo más tarde.',
        response.status
      );
    }
    if (!response.ok)
      throw new RequestError(
        'No se pudo consultar la base de datos (' + response.status + ').',
        response.status
      );
    return await response.json();
  } catch (e) {
    if (signal?.aborted) throw e;
    if (controller.signal.aborted)
      throw Error('La consulta ha tardado demasiado. Inténtalo más tarde.');
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
export function mapSearchProduct(raw: Record<string, unknown>): Product {
  const product = mapProduct(raw);
  // A complete hit can be displayed as-is and shared with a barcode lookup.
  // Missing allergen/traces fields are not treated as empty/verified lists.
  product.searchComplete =
    !!normalizeCode(product.code) &&
    !!product.ingredients.trim() &&
    product.ingredientsLanguage !== 'unknown' &&
    Array.isArray(raw.allergens_tags) &&
    Array.isArray(raw.traces_tags) &&
    Array.isArray(raw.categories_tags);
  return product;
}
export async function getProduct(input: string, signal?: AbortSignal): Promise<ProductResult> {
  const code = normalizeCode(input);
  if (!code) throw Error('Introduce un código de 8, 12, 13 o 14 dígitos.');
  const key = 'product:' + code,
    cache = await cacheGet<Product>(key);
  signal?.throwIfAborted();
  if (cache && Date.now() - cache.time < PRODUCT_TTL)
    return { product: cache.data, cached: true, fetchedAt: cache.time };
  try {
    const params = new URLSearchParams({
      fields: FIELDS,
      lc: 'es',
      cc: 'es',
      app_name: 'CanIEat',
      app_version: '0.1',
    });
    const data = await request(
      'https://world.openfoodfacts.org/api/v3/product/' + encodeURIComponent(code) + '?' + params,
      signal
    );
    signal?.throwIfAborted();
    const fetchedAt = Date.now();
    if (!data.product || typeof data.product !== 'object')
      return { product: null, cached: false, fetchedAt };
    const p = mapProduct(data.product as Record<string, unknown>);
    if (!p.code) p.code = code;
    await cachePutMany([{ key, data: p, time: fetchedAt, ifOlder: true }], signal);
    signal?.throwIfAborted();
    return { product: p, cached: false, fetchedAt };
  } catch (error) {
    if (signal?.aborted) throw error;
    if (cache) return { product: cache.data, cached: true, stale: true, fetchedAt: cache.time };
    throw error;
  }
}
async function enrichCachedHits(products: Product[], signal?: AbortSignal) {
  const incomplete = products.filter((p) => p.searchComplete !== true);
  if (!incomplete.length) return products;
  const cached = await cacheGetMany<Product>(incomplete.map((p) => 'product:' + p.code));
  signal?.throwIfAborted();
  return products.map((p) => {
    if (p.searchComplete === true) return p;
    const entry = cached.get('product:' + p.code);
    // Do not renew a stale product just because a recent search mentions it.
    return entry && Date.now() - entry.time < PRODUCT_TTL
      ? { ...entry.data, searchComplete: undefined }
      : { ...p, searchComplete: false };
  });
}
type StoredSearch = { products: Product[]; more: boolean };
function fallbackAllowed(error: unknown) {
  return (
    (error instanceof RequestError && [400, 404, 405, 410, 422].includes(error.status)) ||
    (error instanceof TypeError && typeof navigator !== 'undefined' && navigator.onLine)
  );
}
export async function searchProducts(
  input: string,
  page = 1,
  spain = true,
  signal?: AbortSignal
): Promise<SearchResult> {
  const query = normalizeProductSearch(input);
  if (query.length < 2 || !/[\p{L}\p{N}]/u.test(query))
    throw Error('Escribe al menos dos caracteres.');
  const key = 'search:' + JSON.stringify([query, page, spain]);
  const cached =
    (await cacheGet<StoredSearch>(key)) ||
    (await cacheGet<StoredSearch>('search:' + query + ':' + page + ':' + spain));
  signal?.throwIfAborted();
  if (cached && Date.now() - cached.time < SEARCH_TTL)
    return {
      ...cached.data,
      products: await enrichCachedHits(cached.data.products, signal),
      cached: true,
      fetchedAt: cached.time,
    };
  try {
    const params = new URLSearchParams({
      q: query.replace(/[^\p{L}\p{N}\s-]/gu, ' ') + (spain ? ' countries:"en:spain"' : ''),
      langs: 'es,en',
      page: String(page),
      page_size: '16',
      fields: FIELDS,
    });
    let products: Product[], more: boolean;
    try {
      const data = await request(
        'https://search.openfoodfacts.org/search?' + params,
        signal,
        'search'
      );
      if (!Array.isArray(data.hits))
        throw new RequestError('Formato de búsqueda no reconocido.', 422);
      products = data.hits
        .filter((p: unknown) => p && typeof p === 'object')
        .map((p: Record<string, unknown>) => mapSearchProduct(p))
        .filter((p) => p.code && p.name !== 'Producto sin nombre');
      more = typeof data.page_count === 'number' ? page < data.page_count : products.length === 16;
    } catch (e) {
      if (signal?.aborted || !fallbackAllowed(e)) throw e;
      const fallback = new URLSearchParams({
        search_terms: query,
        search_simple: '1',
        action: 'process',
        json: '1',
        page: String(page),
        page_size: '16',
        fields: FIELDS,
        app_name: 'CanIEat',
        app_version: '0.1',
      });
      const data = await request(
        'https://' + (spain ? 'es' : 'world') + '.openfoodfacts.org/cgi/search.pl?' + fallback,
        signal,
        'search'
      );
      if (!Array.isArray(data.products))
        throw Error('La búsqueda no está disponible en este momento.');
      products = data.products
        .filter((p: unknown) => p && typeof p === 'object')
        .map((p: Record<string, unknown>) => mapSearchProduct(p))
        .filter((p) => p.code && p.name !== 'Producto sin nombre');
      more = typeof data.count === 'number' ? data.count > page * 16 : products.length === 16;
    }
    signal?.throwIfAborted();
    products = rankProducts([...new Map(products.map((p) => [p.code, p])).values()], query);
    const fetchedAt = Date.now();
    await cachePutMany(
      [
        { key, data: { products, more }, time: fetchedAt },
        ...products
          .filter((p) => p.searchComplete)
          .map((p) => ({ key: 'product:' + p.code, data: p, time: fetchedAt, ifOlder: true })),
      ],
      signal
    );
    signal?.throwIfAborted();
    return { products: await enrichCachedHits(products, signal), more, cached: false, fetchedAt };
  } catch (e) {
    if (signal?.aborted) throw e;
    if (cached)
      return {
        ...cached.data,
        products: await enrichCachedHits(cached.data.products, signal),
        cached: true,
        stale: true,
        fetchedAt: cached.time,
      };
    throw e;
  }
}
export const OFF_ATTRIBUTION = CONTACT;
