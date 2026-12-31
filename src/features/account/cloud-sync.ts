import { same } from '../../shared/lib/equality';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { CLOUD_SYNC_AVAILABLE } from './firebase-config';
import { mergeData, saveData, type AccountData } from './account-data';
import { read, write } from '../../shared/lib/local-storage';
type SyncMeta = { enabled: boolean; base: AccountData | null; lastSync: number };
const initialMeta = (): SyncMeta => ({ enabled: false, base: null, lastSync: 0 });
const metaKey = (uid: string) => 'sync:' + uid;
export function clearSyncMeta(uid: string) {
  write(metaKey(uid), initialMeta());
}
function syncMessage(e: unknown) {
  const code = typeof e === 'object' && e !== null && 'code' in e ? String(e.code) : '';
  if (code.endsWith('permission-denied'))
    return 'Firebase ha rechazado el acceso. Revisa las reglas de Firestore. Los datos se conservan en este dispositivo.';
  if (code.endsWith('unavailable') || code.endsWith('deadline-exceeded'))
    return 'No se pudo sincronizar. Tus cambios siguen guardados en este dispositivo.';
  if (e instanceof Error && /^(Los datos|El historial|La copia|La sesión)/.test(e.message))
    return e.message;
  return 'No se pudo sincronizar. Los datos se conservan en este dispositivo.';
}
export function useCloudSync(
  uid: string | null,
  data: AccountData,
  setData: Dispatch<SetStateAction<AccountData>>,
  online: boolean
) {
  const [meta, setMeta] = useState<SyncMeta>(() =>
    uid ? read(metaKey(uid), initialMeta()) : initialMeta()
  );
  const [syncing, setSyncing] = useState(false),
    [error, setError] = useState('');
  const metaRef = useRef(meta),
    dataRef = useRef(data),
    inFlight = useRef<Promise<boolean> | null>(null),
    alive = useRef(true),
    retryBlocked = useRef(false),
    onlineRef = useRef(online);
  dataRef.current = data;
  onlineRef.current = online;
  const enabled = !!uid && CLOUD_SYNC_AVAILABLE && meta.enabled;
  const persist = useCallback(
    (next: SyncMeta) => {
      metaRef.current = next;
      setMeta(next);
      if (uid && !write(metaKey(uid), next))
        setError('No se pudo conservar el estado de sincronización en este dispositivo.');
    },
    [uid]
  );
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const synchronize = useCallback(
    (force = false): Promise<boolean> => {
      if (!uid || !CLOUD_SYNC_AVAILABLE || !metaRef.current.enabled || !onlineRef.current)
        return Promise.resolve(false);
      if (inFlight.current) return inFlight.current;
      if (!force && retryBlocked.current) return Promise.resolve(false);
      const sent = dataRef.current,
        base = metaRef.current.base;
      setSyncing(true);
      setError('');
      retryBlocked.current = false;
      const work = (async () => {
        try {
          const { syncRemote } = await import('./cloud-data');
          const merged = await syncRemote(uid, sent, base);
          if (!alive.current || !metaRef.current.enabled) return false;
          // Preserve edits made during the request; they are scheduled for the next merge.
          const next = mergeData(dataRef.current, merged, sent);
          if (!saveData(uid, next))
            throw Error('Los datos sincronizados no se pudieron guardar localmente.');
          if (!same(next, dataRef.current)) {
            dataRef.current = next;
            setData(next);
          }
          persist({ enabled: true, base: merged, lastSync: Date.now() });
          return true;
        } catch (e) {
          if (alive.current) {
            setError(syncMessage(e));
            retryBlocked.current = true;
          }
          return false;
        } finally {
          inFlight.current = null;
          if (alive.current) setSyncing(false);
        }
      })();
      inFlight.current = work;
      return work;
    },
    [uid, persist, setData]
  );
  const dirty = enabled && (!meta.base || !same(data, meta.base));
  useEffect(() => {
    if (!enabled || !online || syncing || !dirty || retryBlocked.current) return;
    const timer = setTimeout(() => void synchronize(), 800);
    return () => clearTimeout(timer);
  }, [enabled, online, syncing, dirty, data, synchronize]);
  // Read on session restore, when returning to the app (at most once/minute), and reconnect.
  useEffect(() => {
    if (!enabled || !online) return;
    void synchronize(true);
  }, [enabled, online, synchronize]);
  useEffect(() => {
    if (!enabled) return;
    const focus = () => {
      if (document.visibilityState === 'visible' && Date.now() - metaRef.current.lastSync >= 60000)
        void synchronize(true);
    };
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', focus);
    return () => {
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [enabled, synchronize]);
  function enable() {
    if (!uid || !CLOUD_SYNC_AVAILABLE) return;
    retryBlocked.current = false;
    persist({ ...metaRef.current, enabled: true });
    void synchronize(true);
  }
  function disable() {
    if (inFlight.current) return false;
    persist({ ...metaRef.current, enabled: false });
    setError('');
    return true;
  }
  function forget() {
    if (inFlight.current) return false;
    persist(initialMeta());
    setError('');
    return true;
  }
  return {
    forget,
    available: CLOUD_SYNC_AVAILABLE,
    enabled,
    syncing,
    error,
    dirty,
    lastSync: meta.lastSync,
    enable,
    disable,
    synchronize,
    online,
  };
}
export type CloudSync = ReturnType<typeof useCloudSync>;
