// Thin key/value storage abstraction so the save-slot logic can run against
// IndexedDB in the browser and against an in-memory map in unit tests.

export interface KeyValueStore {
  keys(): Promise<string[]>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export function createMemoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    async keys() {
      return [...data.keys()];
    },
    async get(key) {
      return data.get(key) ?? null;
    },
    async set(key, value) {
      data.set(key, value);
    },
    async delete(key) {
      data.delete(key);
    },
  };
}

function openDatabase(dbName: string, storeName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function createIdbStore(dbName = 'senderhaus', storeName = 'saves'): KeyValueStore {
  // The connection stays open for the page lifetime: closing it per transaction
  // would invalidate the cached promise for every subsequent operation.
  let dbPromise: Promise<IDBDatabase> | null = null;
  const withDb = <T>(run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    dbPromise ??= openDatabase(dbName, storeName).then((db) => {
      db.onversionchange = () => { db.close(); dbPromise = null; };
      db.onclose = () => { dbPromise = null; };
      return db;
    }).catch((error) => {
      dbPromise = null;
      throw error;
    });
    return dbPromise.then(
      (db) =>
        new Promise<T>((resolve, reject) => {
          const tx = db.transaction(storeName, 'readwrite');
          const request = run(tx.objectStore(storeName));
          // A successful put can still be rolled back, e.g. on quota failure.
          tx.oncomplete = () => resolve(request.result);
          tx.onabort = () => reject(tx.error ?? new Error('Storage transaction aborted'));
        }),
    );
  };

  return {
    async keys() {
      return withDb((store) => store.getAllKeys() as IDBRequest<IDBValidKey[]>).then((keys) =>
        keys.map(String),
      );
    },
    async get(key) {
      const value = await withDb((store) => store.get(key) as IDBRequest<string | undefined>);
      return value ?? null;
    },
    async set(key, value) {
      await withDb((store) => store.put(value, key));
    },
    async delete(key) {
      await withDb((store) => store.delete(key));
    },
  };
}