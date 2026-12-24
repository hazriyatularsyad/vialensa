import type { Photo } from "./upload";

// Photos stay here until the server confirms them, so a closed tab or dead signal loses nothing.
// The picture is stored as bytes, not as a Blob: iPhone Safari fails to store Blobs, and overwriting a
// record breaks the Blob already read from it, so the upload was never sent.
type Stored = Omit<Photo, "blob"> & { bytes?: ArrayBuffer; type?: string; blob?: Blob };

export const pack = async ({ blob, ...p }: Photo): Promise<Stored> => ({ ...p, bytes: await blob!.arrayBuffer(), type: blob!.type });

/** Records saved before this change hold a Blob; it is copied into memory before anything overwrites it. */
export async function unpack({ bytes, type, blob, ...p }: Stored): Promise<Photo> {
  const data = bytes ?? (await blob!.arrayBuffer());
  return { ...p, blob: new Blob([data], { type: type ?? blob?.type }) };
}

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

// Converted before the transaction opens: awaiting inside one would close it.
export async function addPhoto(p: Photo) {
  const stored = await pack(p);
  return run("readwrite", (s) => s.add(stored));
}
export async function putPhoto(key: IDBValidKey, p: Photo) {
  const stored = await pack(p);
  return run("readwrite", (s) => s.put(stored, key));
}
export async function getPhoto(key: IDBValidKey) {
  const stored = await run<Stored | undefined>("readonly", (s) => s.get(key));
  return stored && unpack(stored);
}
export const removePhoto = (key: IDBValidKey) => run("readwrite", (s) => s.delete(key));
export const photoKeys = () => run("readonly", (s) => s.getAllKeys());

// A sent photo never changes again, so once seen its picture is left on disk until someone saves it.
const sent = new Set<IDBValidKey>();

/** Everything not yet in the album: drafts and photos on their way. */
export async function unsentPhotos() {
  const found: { key: IDBValidKey; photo: Photo }[] = [];
  for (const key of await photoKeys()) {
    if (sent.has(key)) continue;
    const photo = await getPhoto(key);
    if (photo?.sent) sent.add(key);
    else if (photo) found.push({ key, photo });
  }
  return found;
}
