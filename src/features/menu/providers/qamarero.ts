import { type MenuReading } from '../../../shared/domain';
import { download } from '../menu-link-http';
import { MAX_MENU_DISHES } from '../parse';

// The same unauthenticated, public GraphQL cache used by the restaurant's
// customer-facing menu. Only fixed read-only queries; no cookies or tracking.
const endpoint = new URL('https://qamarero.stellate.sh/');
const restaurantQuery = 'query GetRestaurant($input: RestaurantInput) { restaurant(input: $input) { id slug menu { id } menus { id operatives isDefault } } }';
const menuQuery = 'query GetPublicMenu($input: GetPlainMenuInput!) { getPlainMenu(input: $input) { menu { id categories } categories { id name order visible available subcategories menuProducts } products { id name description visible available allergens } menuProducts { id productId categoryId order } } }';
const MAX_MENUS = 8;
const fallback = 'No se ha podido leer la carta de Qamarero. Descarga la carta o haz una captura y súbela.';
const allergenTags: Record<string, string> = {
  GLUTEN: 'gluten', LACTOSE: 'lactose', MILK: 'milk', EGGS: 'eggs', FISH: 'fish',
  CRUSTACEANS: 'crustaceans', MOLLUSCS: 'molluscs', NUTS: 'nuts', PEANUTS: 'peanuts',
  SOYBEANS: 'soybeans', SESAME: 'sesame-seeds', CELERY: 'celery', MUSTARD: 'mustard',
  LUPINE: 'lupin', SULPHITES: 'sulphites',
};
type Data = Record<string, unknown>;
const object = (v: unknown): Data => v && typeof v === 'object' && !Array.isArray(v) ? v as Data : {};
const list = (v: unknown): Data[] => Array.isArray(v) ? v.map(object) : [];
const id = (v: unknown): string => typeof v === 'string' && v.length <= 100 ? v : '';
const order = (v: unknown): number => typeof v === 'number' && Number.isFinite(v) ? v : 0;
const clean = (v: unknown, limit: number): string => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, limit) : '';
const visible = (v: Data) => v.visible === true && v.available !== false;

export function qamareroSlug(url: URL): string | null {
  if (url.hostname !== 'r.qamarero.com' || url.protocol !== 'https:') return null;
  const mode = url.searchParams.get('mode');
  if (mode && mode.toUpperCase() !== 'LOCAL') return null;
  return /^\/([a-z0-9][a-z0-9-]{0,119})\/?$/i.exec(url.pathname)?.[1] || null;
}

async function query(operationName: string, query: string, input: Data, signal: AbortSignal): Promise<Data> {
  const response = await download(endpoint, signal, { json: JSON.stringify({ operationName, query, variables: { input } }) });
  if (response.type !== 'application/json') throw Error(fallback);
  const result = object(JSON.parse(new TextDecoder().decode(response.bytes)));
  if (Array.isArray(result.errors) && result.errors.length) throw Error(fallback);
  return object(result.data);
}

export function localMenuIds(value: unknown): { restaurantId: string; menuIds: string[]; truncated: boolean } {
  const restaurant = object(value);
  const restaurantId = id(restaurant.id);
  if (!restaurantId) throw Error(fallback);
  const defaultId = id(object(restaurant.menu).id);
  const all = list(restaurant.menus);
  const local = all.filter(m => Array.isArray(m.operatives) && m.operatives.includes('TABLES_GRID'));
  const ids = [...new Set(local.map(m => id(m.id)).filter(Boolean))];
  if (!ids.length && !all.length && defaultId) ids.push(defaultId);
  if (!ids.length) throw Error(fallback);
  ids.sort((a,b) => Number(b === defaultId) - Number(a === defaultId));
  return { restaurantId, menuIds: ids.slice(0, MAX_MENUS), truncated: ids.length > MAX_MENUS };
}

type PublicDish = { line: string; reading: MenuReading | null };

/** Join only menu-listed products, not hidden/unavailable products, category
 * headings, extra options or internal products. Categories may be nested. */
export function parseQamareroMenu(value: unknown): PublicDish[] {
  const menu = object(value);
  const root = object(menu.menu);
  if (!Array.isArray(root.categories) || !Array.isArray(menu.categories) ||
      !Array.isArray(menu.products) || !Array.isArray(menu.menuProducts)) throw Error(fallback);
  const categories = new Map(list(menu.categories).map(c => [id(c.id), c]));
  const products = new Map(list(menu.products).map(p => [id(p.id), p]));
  const links = new Map(list(menu.menuProducts).map(p => [id(p.id), p]));
  const seenCategories = new Set<string>();
  const dishes: PublicDish[] = [];
  function visit(categoryId: string) {
    if (!categoryId || seenCategories.has(categoryId)) return;
    seenCategories.add(categoryId);
    const category = categories.get(categoryId);
    if (!category || !visible(category)) return;
    const categoryName = clean(category.name, 120);
    const entries = Array.isArray(category.menuProducts) ? category.menuProducts.map(id).map(link => links.get(link)).filter((p): p is Data => !!p && p.categoryId === categoryId) : [];
    for (const link of entries.sort((a,b) => order(a.order) - order(b.order))) {
      const product = products.get(id(link.productId));
      if (!product || !visible(product)) continue;
      const name = clean(product.name, 250);
      const description = clean(product.description, 1000);
      if (!name) continue;
      const declaredAllergens = Array.isArray(product.allergens) ? [...new Set(product.allergens.flatMap(a => typeof a === 'string' && Object.hasOwn(allergenTags, a) ? [allergenTags[a]] : []))] : [];
      dishes.push({
        line: name + (description ? ': ' + description : ''),
        reading: categoryName || declaredAllergens.length ? { ...(categoryName ? { category: categoryName } : {}), ...(declaredAllergens.length ? { declaredAllergens } : {}) } : null,
      });
    }
    if (Array.isArray(category.subcategories)) for (const child of category.subcategories) visit(id(child));
  }
  for (const category of root.categories) visit(id(category));
  return dishes;
}

export async function readQamareroMenu(slug: string, signal: AbortSignal) {
  try {
    const { restaurant } = await query('GetRestaurant', restaurantQuery, { slug }, signal);
    const { restaurantId, menuIds, truncated } = localMenuIds(restaurant);
    const dishes = new Map<string, PublicDish>();
    let incomplete = truncated;
    // Bounded parallelism: restaurants can present different local menus.
    for (let i = 0; i < menuIds.length; i += 3) {
      const fetched = await Promise.allSettled(menuIds.slice(i, i + 3).map(async menuId => {
        const { getPlainMenu } = await query('GetPublicMenu', menuQuery, { restaurantId, menuId }, signal);
        return parseQamareroMenu(getPlainMenu);
      }));
      if (signal.aborted) throw new DOMException('Cancelado', 'AbortError');
      for (const result of fetched) {
        if (result.status === 'rejected') { incomplete = true; continue; }
        for (const dish of result.value) {
          const key = dish.line + '\n' + JSON.stringify(dish.reading);
          dishes.set(key, dish);
        }
      }
    }
    if (!dishes.size) throw Error(fallback);
    const result = [...dishes.values()].slice(0, MAX_MENU_DISHES);
    return { lines: result.map(d => d.line), readings: result.map(d => d.reading), uncertain: incomplete || dishes.size > MAX_MENU_DISHES };
  } catch (error) {
    if (signal.aborted) throw new DOMException('Cancelado', 'AbortError');
    throw Error(fallback, { cause: error });
  }
}
