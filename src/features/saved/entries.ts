import { normalize, uid, type Entry, type Product } from '../../shared/domain';
export const HISTORY_LIMIT = 100;
export function foodEntry(name: string, created = Date.now()): Entry {
  return { id: 'food:' + normalize(name), kind: 'food', name, created };
}
export function productEntry(product: Product, created = Date.now()): Entry {
  return { id: 'product:' + product.code, kind: 'product', name: product.name, product, created };
}
export function menuEntry(lines: string[], created = Date.now()): Entry {
  return {
    id: 'menu:' + uid(),
    kind: 'menu',
    name: 'Carta · ' + new Date(created).toLocaleDateString('es-ES'),
    lines,
    created,
  };
}
export function recordEntry(history: Entry[], entry: Entry, created = Date.now()) {
  return [{ ...entry, created }, ...history.filter((old) => old.id !== entry.id)].slice(
    0,
    HISTORY_LIMIT
  );
}
export function toggleFavorite(favorites: Entry[], entry: Entry) {
  return favorites.some((old) => old.id === entry.id)
    ? favorites.filter((old) => old.id !== entry.id)
    : [{ ...entry }, ...favorites];
}
