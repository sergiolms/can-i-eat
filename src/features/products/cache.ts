export type CacheValue<T> = { data: T; time: number };
const MAX_ENTRIES = 500,
  MAX_AGE = 30 * 86400000;
let dbPromise: Promise<IDBDatabase> | undefined;
let generation = 0,
  lastPrune = 0;
function db() {
  if (!dbPromise)
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('can-i-eat-cache', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('foodfacts');
      };
      req.onsuccess = () => {
        const database = req.result;
        database.onversionchange = () => {
          database.close();
          dbPromise = undefined;
        };
        resolve(database);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(Error('Caché bloqueada'));
    }).catch((error) => {
      dbPromise = undefined;
      throw error;
    });
  return dbPromise;
}
export async function cacheGet<T>(key: string): Promise<CacheValue<T> | undefined> {
  try {
    const database = await db();
    return await new Promise((resolve, reject) => {
      const req = database.transaction('foodfacts').objectStore('foodfacts').get(key);
      req.onsuccess = () => {
        const hit = req.result as CacheValue<T> | undefined;
        resolve(hit && Date.now() - hit.time < MAX_AGE ? hit : undefined);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  }
}
/** Batch read for incomplete search hits; no per-result network requests. */
export async function cacheGetMany<T>(keys: string[]): Promise<Map<string, CacheValue<T>>> {
  const result = new Map<string, CacheValue<T>>();
  if (!keys.length) return result;
  try {
    const database = await db();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction('foodfacts', 'readonly'),
        store = tx.objectStore('foodfacts');
      for (const key of new Set(keys)) {
        const req = store.get(key);
        req.onsuccess = () => {
          const hit = req.result as CacheValue<T> | undefined;
          if (hit && Date.now() - hit.time < MAX_AGE) result.set(key, hit);
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    /* storage can be disabled */
  }
  return result;
}
export type CacheWrite = {
  key: string;
  data: unknown;
  time: number;
  /** Search-hit seed must not replace a newer record. */ ifOlder?: boolean;
};
async function prune(database: IDBDatabase) {
  // One pass over a bounded cache; oldest/far-past entries go first.
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction('foodfacts', 'readwrite'),
      store = tx.objectStore('foodfacts'),
      rows: { key: IDBValidKey; time: number }[] = [];
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        rows.push({ key: cursor.primaryKey, time: Number(cursor.value?.time) || 0 });
        cursor.continue();
        return;
      }
      const keep = rows
        .filter((row) => Date.now() - row.time < MAX_AGE)
        .sort((a, b) => b.time - a.time)
        .slice(0, MAX_ENTRIES);
      const keys = new Set(keep.map((r) => r.key));
      for (const row of rows) if (!keys.has(row.key)) store.delete(row.key);
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
/** One IndexedDB transaction for one result page, including reusable product hits. */
export async function cachePutMany(entries: CacheWrite[], signal?: AbortSignal) {
  const epoch = generation;
  try {
    const database = await db();
    if (epoch !== generation || signal?.aborted) return;
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction('foodfacts', 'readwrite'),
        store = tx.objectStore('foodfacts');
      const cancel = () => {
        try {
          tx.abort();
        } catch {
          /* completed */
        }
      };
      signal?.addEventListener('abort', cancel, { once: true });
      const finish = () => signal?.removeEventListener('abort', cancel);
      for (const { key, data, time, ifOlder } of entries) {
        if (ifOlder) {
          const req = store.get(key);
          req.onsuccess = () => {
            if (!req.result || req.result.time < time) store.put({ data, time }, key);
          };
        } else store.put({ data, time }, key);
      }
      tx.oncomplete = () => {
        finish();
        resolve();
      };
      tx.onerror = () => {
        finish();
        reject(tx.error);
      };
      tx.onabort = () => {
        finish();
        reject(tx.error);
      };
    });
    // Prune expired records periodically and whenever the size bound is exceeded.
    if (epoch === generation && !signal?.aborted) {
      const count = await new Promise<number>((resolve, reject) => {
        const req = database.transaction('foodfacts').objectStore('foodfacts').count();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      if (count > MAX_ENTRIES || Date.now() - lastPrune > 60000) {
        lastPrune = Date.now();
        await prune(database);
      }
    }
  } catch {
    /* storage can be disabled or a request cancelled */
  }
}
export async function clearCache() {
  generation++;
  lastPrune = 0;
  try {
    const database = await db();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction('foodfacts', 'readwrite');
      tx.objectStore('foodfacts').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    /* unavailable */
  }
}
