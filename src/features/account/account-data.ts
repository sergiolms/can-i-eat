import { DEFAULT_PROFILE, type Profile, type Entry, CONDITIONS } from '../../shared/domain';
import { same } from '../../shared/lib/equality';
import { mergeProfile } from '../../shared/lib/merge-profile';
import { read, write } from '../../shared/lib/local-storage';
function loadProfile(): Profile {
  return { ...DEFAULT_PROFILE, ...read('profile', DEFAULT_PROFILE) };
}
function loadHistory(): Entry[] {
  return read('history', []);
}
function loadFavorites(): Entry[] {
  return read('favorites', []);
}
export type AccountData = { profile: Profile; history: Entry[]; favorites: Entry[] };
export const emptyData = (): AccountData => ({
  profile: { ...DEFAULT_PROFILE, conditions: [] },
  history: [],
  favorites: [],
});
export function loadData(uid: string | null): AccountData {
  if (!uid) return { profile: loadProfile(), history: loadHistory(), favorites: loadFavorites() };
  const data = read<Partial<AccountData>>('account:' + uid, {}) || {};
  return {
    profile: validProfile(data.profile) ? data.profile : { ...DEFAULT_PROFILE, conditions: [] },
    history: validEntries(data.history) ? data.history : [],
    favorites: validEntries(data.favorites) ? data.favorites : [],
  };
}
export function saveData(uid: string | null, data: AccountData) {
  if (uid) return write('account:' + uid, data);
  const p = write('profile', data.profile),
    h = write('history', data.history),
    f = write('favorites', data.favorites);
  return p && h && f;
}

export const isEmpty = (data: AccountData) => same(data, emptyData());
export function mergeEntries(local: Entry[], remote: Entry[], base: Entry[] = []): Entry[] {
  const previous = new Map(base.map((e) => [e.id, e])),
    mine = new Map(local.map((e) => [e.id, e])),
    theirs = new Map(remote.map((e) => [e.id, e]));
  const ids = new Set([...mine.keys(), ...theirs.keys(), ...previous.keys()]);
  const result: Entry[] = [];
  for (const id of ids) {
    const l = mine.get(id),
      r = theirs.get(id),
      b = previous.get(id);
    const choice = same(l, b) ? r : l;
    if (choice) result.push(choice);
  }
  return result.sort((a, b) => b.created - a.created || a.id.localeCompare(b.id));
}
/** Local edits (including removals) win only if they differ from the last shared version. */
export function mergeData(
  local: AccountData,
  remote: AccountData,
  base = emptyData()
): AccountData {
  return {
    profile: mergeProfile(local.profile, remote.profile, base.profile),
    history: mergeEntries(local.history, remote.history, base.history).slice(0, 100),
    favorites: mergeEntries(local.favorites, remote.favorites, base.favorites),
  };
}
export function importGuest(local: AccountData, guest: AccountData): AccountData {
  // A previously customized account profile wins. No guest data is uploaded implicitly.
  return {
    profile: same(local.profile, DEFAULT_PROFILE) ? guest.profile : local.profile,
    history: mergeEntries(local.history, guest.history).slice(0, 100),
    favorites: mergeEntries(local.favorites, guest.favorites),
  };
}
export function validProfile(p: unknown): p is Profile {
  if (!p || typeof p !== 'object') return false;
  const v = p as Profile;
  return (
    typeof v.name === 'string' &&
    v.name.length <= 100 &&
    typeof v.dueDate === 'string' &&
    (!v.dueDate || /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(v.dueDate)) &&
    [0, 1, 2, 3].includes(v.trimester) &&
    ['manual', 'date'].includes(v.stageMode) &&
    Array.isArray(v.conditions) &&
    v.conditions.length <= 16 &&
    new Set(v.conditions).size === v.conditions.length &&
    v.conditions.every((c) => CONDITIONS.some((d) => d.id === c))
  );
}
export function validEntries(value: unknown): value is Entry[] {
  return (
    Array.isArray(value) &&
    value.every((e) => {
      if (
        !e ||
        typeof e !== 'object' ||
        typeof e.id !== 'string' ||
        typeof e.name !== 'string' ||
        !Number.isFinite(e.created) ||
        !['food', 'product', 'menu'].includes(e.kind)
      )
        return false;
      if (
        e.kind === 'menu' &&
        (!Array.isArray(e.lines) || !e.lines.every((x: unknown) => typeof x === 'string'))
      )
        return false;
      if (
        e.lines !== undefined &&
        (!Array.isArray(e.lines) || !e.lines.every((x: unknown) => typeof x === 'string'))
      )
        return false;
      if (e.menuReadUncertain !== undefined && (e.kind !== 'menu' || typeof e.menuReadUncertain !== 'boolean')) return false;
      if (e.menuReadings !== undefined && (
        e.kind !== 'menu' || !Array.isArray(e.menuReadings) || e.menuReadings.length !== e.lines?.length ||
        !e.menuReadings.every((reading: unknown) => reading === null || (
          typeof reading === 'object' && reading !== null &&
          Object.keys(reading).every(k => ['original', 'alternative', 'uncertain', 'possibleIngredients', 'category', 'declaredAllergens'].includes(k)) &&
          Object.entries(reading).every(([k,v]) => k === 'possibleIngredients' ? Array.isArray(v) && v.length <= 4 && v.every(x => typeof x === 'string' && x.length <= 40) : k === 'declaredAllergens' ? Array.isArray(v) && v.length <= 16 && v.every(x => typeof x === 'string' && x.length <= 40) : k === 'category' ? typeof v === 'string' && v.length <= 120 : typeof v === (k === 'uncertain' ? 'boolean' : 'string'))
        ))
      )) return false;
      if (e.kind === 'product' && !e.product) return false;
      if (e.product !== undefined) {
        const p = e.product;
        if (
          !p ||
          typeof p !== 'object' ||
          !['code', 'name', 'brand', 'ingredients', 'image'].every(
            (k) => typeof p[k] === 'string'
          ) ||
          ![p.allergens, p.traces, p.categories].every(
            (a) => Array.isArray(a) && a.every((x: unknown) => typeof x === 'string')
          )
        )
          return false;
        if (
          !['modified', 'sugars', 'carbohydrates'].every(
            (k) => p[k] === undefined || (typeof p[k] === 'number' && Number.isFinite(p[k]))
          )
        )
          return false;
        if (
          !['quantity', 'ingredientsLanguage'].every(
            (k) => p[k] === undefined || typeof p[k] === 'string'
          )
        )
          return false;
        if (
          !['cacheStale', 'searchComplete'].every(
            (k) => p[k] === undefined || typeof p[k] === 'boolean'
          )
        )
          return false;
      }
      return true;
    })
  );
}
