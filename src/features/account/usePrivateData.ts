import { useEffect, useState, type SetStateAction } from 'react';
import type { Entry, Profile } from '../../shared/domain';
import type { Account } from './account';
import {
  emptyData,
  importGuest,
  isEmpty,
  loadData,
  saveData,
  type AccountData,
} from './account-data';
import { clearSyncMeta, useCloudSync } from './cloud-sync';
export function usePrivateData(
  account: Account,
  online: boolean,
  setNotice: (message: string) => void,
  clearCaches: () => Promise<void>
) {
  const scope = account.user?.uid || null;
  const [data, setData] = useState<AccountData>(() => loadData(scope));
  const { profile, history, favorites } = data;
  const setProfile = (value: Profile) => setData((old) => ({ ...old, profile: value }));
  const setHistory = (value: SetStateAction<Entry[]>) =>
    setData((old) => ({
      ...old,
      history: typeof value === 'function' ? value(old.history) : value,
    }));
  const setFavorites = (value: SetStateAction<Entry[]>) =>
    setData((old) => ({
      ...old,
      favorites: typeof value === 'function' ? value(old.favorites) : value,
    }));

  const sync = useCloudSync(scope, data, setData, online);
  const [hasGuest, setHasGuest] = useState(() => !!scope && !isEmpty(loadData(null)));
  useEffect(() => {
    if (!saveData(scope, data)) setNotice('El dispositivo no permite guardar tus datos.');
  }, [scope, data, setNotice]);
  async function reset() {
    if (sync.syncing || account.busy) {
      setNotice('Espera a que termine la operación de cuenta.');
      return;
    }
    if (
      !window.confirm(
        sync.enabled
          ? '¿Borrar el perfil, historial y favoritos de tu cuenta? Se sincronizarán los cambios.'
          : '¿Borrar perfil, historial, favoritos y caché de este dispositivo?'
      )
    )
      return;
    await clearCaches();
    if (!sync.enabled) sync.forget();
    setData(emptyData());
    setNotice(
      sync.enabled ? 'Datos borrados; se sincronizarán los cambios.' : 'Datos locales borrados.'
    );
    return true;
  }
  function moveGuest() {
    if (
      !scope ||
      !window.confirm(
        '¿Mover los datos del modo invitado a esta cuenta? Se conservarán las preferencias ya configuradas de la cuenta y se combinarán el historial y los favoritos.'
      )
    )
      return;
    const next = importGuest(data, loadData(null));
    if (!saveData(scope, next)) {
      setNotice('No se pudieron importar los datos. El modo invitado no ha cambiado.');
      return;
    }
    setData(next);
    if (saveData(null, emptyData())) {
      setHasGuest(false);
      setNotice('Datos de invitado importados.');
    } else setNotice('Datos copiados. No se pudo borrar la copia de invitado.');
  }
  async function deleteAccount() {
    if (
      !scope ||
      !window.confirm(
        '¿Eliminar permanentemente la cuenta y sus datos de Can I Eat? No se eliminará tu cuenta de Google.'
      )
    )
      return;
    if (!sync.disable()) return;
    const deleting = scope;
    const done = await account.deleteAccount(async (uid) => {
      if (sync.available) {
        const { deleteRemote } = await import('./cloud-data');
        await deleteRemote(uid);
      }
    });
    if (done) {
      saveData(deleting, emptyData());
      clearSyncMeta(deleting);
      await clearCaches();
      return true;
    }
  }

  return {
    profile,
    history,
    favorites,
    setProfile,
    setHistory,
    setFavorites,
    sync,
    hasGuest,
    reset,
    moveGuest,
    deleteAccount,
  };
}
export type PrivateData = ReturnType<typeof usePrivateData>;
