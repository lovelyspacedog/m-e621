/**
 * Slim key-value IndexedDB for PawDeck settings and caches.
 * Uses the same database / store names as legacy localForage (`material-e621`).
 */

export const MATERIAL_IDB_NAME = "material-e621";
export const MATERIAL_IDB_STORE = "material_e621";

type EncodedBlob = {
  __local_forage_encoded_blob: true;
  data: string;
  type: string;
};

const isEncodedBlob = (value: unknown): value is EncodedBlob =>
  Boolean(
    value &&
      typeof value === "object" &&
      (value as EncodedBlob).__local_forage_encoded_blob,
  );

const decodeLegacyBlob = (encoded: EncodedBlob): Blob => {
  const binary = atob(encoded.data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: encoded.type });
};

const normalizeRead = <T>(value: T | undefined): T | null => {
  if (value === undefined) return null;
  if (isEncodedBlob(value)) return decodeLegacyBlob(value) as T;
  return value;
};

let dbPromise: Promise<IDBDatabase> | null = null;

const openDb = (): Promise<IDBDatabase> => {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available"));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(MATERIAL_IDB_NAME);
      request.onerror = () => reject(request.error ?? new Error("IDB open failed"));
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(MATERIAL_IDB_STORE)) {
          db.createObjectStore(MATERIAL_IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
    });
  }
  return dbPromise;
};

export async function materialIdbGetItem<T>(key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MATERIAL_IDB_STORE, "readonly");
    const req = tx.objectStore(MATERIAL_IDB_STORE).get(key);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(normalizeRead<T>(req.result as T | undefined));
  });
}

export async function materialIdbSetItem<T>(key: string, value: T): Promise<T> {
  const db = await openDb();
  const stored = value === null ? undefined : value;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MATERIAL_IDB_STORE, "readwrite");
    const store = tx.objectStore(MATERIAL_IDB_STORE);
    const req = store.put(stored as unknown, key);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => resolve(value);
    tx.onerror = () => reject(tx.error);
  });
}

export async function materialIdbRemoveItem(key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MATERIAL_IDB_STORE, "readwrite");
    const req = tx.objectStore(MATERIAL_IDB_STORE).delete(key);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Drop-in async KV API (localForage-shaped). */
const materialIdb = {
  getItem: materialIdbGetItem,
  setItem: materialIdbSetItem,
  removeItem: materialIdbRemoveItem,
};

export default materialIdb;