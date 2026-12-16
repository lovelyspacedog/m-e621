import type { Page } from "@playwright/test";
import type { ISettingsServiceState } from "../src/services/types";

const DB_NAME = "material-e621";
const STORE_NAME = "material_e621";
const STATE_KEY = "state";

/** Preload PawDeck settings into IndexedDB before the SPA boots (localforage). */
export const seedPersistedState = async (
  page: Page,
  state: ISettingsServiceState,
) => {
  await page.addInitScript(
    ({ dbName, storeName, key, payload }) => {
      const write = (): Promise<void> =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open(dbName);
          request.onerror = () => reject(request.error);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(storeName)) {
              db.createObjectStore(storeName);
            }
          };
          request.onsuccess = () => {
            const db = request.result;
            try {
              const tx = db.transaction(storeName, "readwrite");
              const store = tx.objectStore(storeName);
              store.put(payload, key);
              tx.oncomplete = () => {
                db.close();
                resolve();
              };
              tx.onerror = () => reject(tx.error);
            } catch (err) {
              reject(err);
            }
          };
        });
      return write();
    },
    {
      dbName: DB_NAME,
      storeName: STORE_NAME,
      key: STATE_KEY,
      payload: state,
    },
  );
};