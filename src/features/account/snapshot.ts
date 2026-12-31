import { validEntries, validProfile, type AccountData } from './account-data';
const MAX_BYTES = 180000;
export function encodeSnapshot(data: AccountData) {
  if (
    !validProfile(data.profile) ||
    !validEntries(data.history) ||
    !validEntries(data.favorites) ||
    data.history.length > 100
  )
    throw Error('Los datos locales tienen un formato no válido.');
  const history = JSON.stringify(data.history),
    favorites = JSON.stringify(data.favorites);
  if ([history, favorites].some((x) => new TextEncoder().encode(x).length > MAX_BYTES))
    throw Error(
      'El historial o los favoritos son demasiado grandes para sincronizar. Tus datos siguen en este dispositivo.'
    );
  return { schema: 1, profile: data.profile, history, favorites };
}
export function decodeSnapshot(value: unknown): AccountData {
  if (!value || typeof value !== 'object') throw Error('La copia de la cuenta no es válida.');
  const v = value as { schema: number; profile: unknown; history: string; favorites: string };
  if (
    v.schema !== 1 ||
    !validProfile(v.profile) ||
    typeof v.history !== 'string' ||
    typeof v.favorites !== 'string'
  )
    throw Error('La copia de la cuenta no es compatible.');
  const history: unknown = JSON.parse(v.history),
    favorites: unknown = JSON.parse(v.favorites);
  if (!validEntries(history) || !validEntries(favorites) || history.length > 100)
    throw Error('La copia de la cuenta no es compatible.');
  return { profile: v.profile, history, favorites };
}
