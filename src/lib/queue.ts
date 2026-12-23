import type { Photo } from "./upload";

// Photos stay here until the server confirms them, so a closed tab or dead signal loses nothing.
function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open("ranah-foto", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("photos", { autoIncrement: true });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("photos", mode);
      const request = op(tx.objectStore("photos"));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

export const addPhoto = (p: Photo) => run("readwrite", (s) => s.add(p));
export const putPhoto = (key: IDBValidKey, p: Photo) => run("readwrite", (s) => s.put(p, key));
export const getPhoto = (key: IDBValidKey) => run<Photo | undefined>("readonly", (s) => s.get(key));
export const removePhoto = (key: IDBValidKey) => run("readwrite", (s) => s.delete(key));
export const photoKeys = () => run("readonly", (s) => s.getAllKeys());
