import { translate } from "../i18n/runtime";
/**
 * Previous product spelling. Kept only so existing browser data can move to
 * the corrected `drumtrainer` identifiers.
 */
export const LEGACY_PRODUCT_SLUG = "drumtrainner";
export const PRODUCT_SLUG = "drumtrainer";

export function legacyStorageKey(key: string): string {
  return key.split(PRODUCT_SLUG).join(LEGACY_PRODUCT_SLUG);
}

export function readMigratedItem(
  getItem: (key: string) => string | null,
  setItem: ((key: string, value: string) => void) | undefined,
  removeItem: ((key: string) => void) | undefined,
  key: string,
): string | null {
  const current = getItem(key);
  if (current != null) return current;
  const legacyKey = legacyStorageKey(key);
  if (legacyKey === key) return null;
  const legacy = getItem(legacyKey);
  if (legacy == null) return null;
  try {
    setItem?.(key, legacy);
    removeItem?.(legacyKey);
  } catch {
    /* keep serving the legacy value if the rewrite fails */
  }
  return legacy;
}

export function removeMigratedItem(
  removeItem: (key: string) => void,
  key: string,
): void {
  removeItem(key);
  const legacyKey = legacyStorageKey(key);
  if (legacyKey !== key) removeItem(legacyKey);
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error(translate("indexeddb")));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(translate("indexeddb_transaction_failed")));
    tx.onabort = () => reject(tx.error ?? new Error(translate("indexeddb_transaction_aborted")));
  });
}

function openExistingDb(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    let created = false;
    request.onupgradeneeded = () => {
      created = true;
    };
    request.onsuccess = () => {
      const db = request.result;
      if (created) {
        db.close();
        indexedDB.deleteDatabase(name);
        resolve(null);
        return;
      }
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error(translate("indexeddb")));
  });
}

/** Copy matching object stores from the previous DB name into an already-open DB. */
export async function migrateLegacyIndexedDb(next: IDBDatabase): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const legacyName = legacyStorageKey(next.name);
  if (legacyName === next.name) return;

  const legacy = await openExistingDb(legacyName);
  if (!legacy) return;

  try {
    for (const storeName of [...legacy.objectStoreNames]) {
      if (!next.objectStoreNames.contains(storeName)) continue;
      const rows = await requestToPromise(legacy.transaction(storeName, "readonly").objectStore(storeName).getAll());
      if (!rows.length) continue;
      const existing = await requestToPromise(next.transaction(storeName, "readonly").objectStore(storeName).count());
      if (existing > 0) continue;
      const tx = next.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      for (const row of rows) store.put(row);
      await transactionDone(tx);
    }
    legacy.close();
    indexedDB.deleteDatabase(legacyName);
  } catch (error) {
    legacy.close();
    throw error;
  }
}
