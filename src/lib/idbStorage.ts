/**
 * Minimal promise-based IndexedDB key/value store used for guest-mode
 * persistence (zustand `persist` storage). Falls back to localStorage when
 * IndexedDB is unavailable (private mode in some browsers, tests).
 */
import type { StateStorage } from 'zustand/middleware';

const DB = 'studyland';
const STORE = 'kv';
let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const r = fn(t.objectStore(STORE));
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      }),
  );
}

const hasIDB = typeof indexedDB !== 'undefined';

export const idbStorage: StateStorage = {
  getItem: async (name) => {
    if (!hasIDB) return localStorage.getItem(name);
    try {
      const v = await tx<string | undefined>('readonly', (s) => s.get(name) as IDBRequest<string | undefined>);
      return v ?? null;
    } catch {
      return localStorage.getItem(name);
    }
  },
  setItem: async (name, value) => {
    if (!hasIDB) return localStorage.setItem(name, value);
    try {
      await tx('readwrite', (s) => s.put(value, name));
    } catch {
      localStorage.setItem(name, value);
    }
  },
  removeItem: async (name) => {
    if (!hasIDB) return localStorage.removeItem(name);
    try {
      await tx('readwrite', (s) => s.delete(name));
    } catch {
      localStorage.removeItem(name);
    }
  },
};

export async function clearAllLocalData() {
  if (hasIDB) {
    try {
      await tx('readwrite', (s) => s.clear());
    } catch {
      /* ignore */
    }
  }
  Object.keys(localStorage).filter((k) => k.startsWith('sl-')).forEach((k) => localStorage.removeItem(k));
}
