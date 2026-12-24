import assert from "node:assert/strict";
import { test } from "node:test";
import { drainQueue } from "../src/lib/drain.ts";
import { addPhoto, getPhoto, photoKeys, unsentPhotos } from "../src/lib/queue.ts";

// Just enough IndexedDB for the queue, kept in a Map.
const rows = new Map<number, unknown>();
let next = 0;
const reads: number[] = [];
const store = {
  add: (v: unknown) => (rows.set(++next, v), { result: next }),
  put: (v: unknown, k: number) => (rows.set(k, v), { result: k }),
  get: (k: number) => (reads.push(k), { result: rows.get(k) }),
  delete: (k: number) => (rows.delete(k), { result: undefined }),
  getAllKeys: () => ({ result: [...rows.keys()] }),
};
Object.assign(globalThis, {
  indexedDB: {
    open() {
      const open: Record<string, unknown> & { onsuccess?: () => void } = {};
      open.result = {
        close() {},
        transaction() {
          const tx: { oncomplete?: () => void; objectStore: () => typeof store } = { objectStore: () => store };
          setImmediate(() => tx.oncomplete!());
          return tx;
        },
      };
      setImmediate(() => open.onsuccess!());
      return open;
    },
  },
});

test("a refused photo stays on the phone and is not sent again on its own", async () => {
  let calls = 0;
  globalThis.fetch = async () => (calls++, Response.json({ error: "Album ini sudah tidak menerima foto." }, { status: 403 }));
  await addPhoto({ folderId: "f", endpoint: "/u", name: "a.jpg", blob: new Blob([new Uint8Array([1])], { type: "image/jpeg" }) });
  const errors: string[] = [];
  let refused = 0;
  const on = { change: async () => {}, error: (m: string) => void errors.push(m), refused: () => void refused++ };

  await drainQueue(on);
  await drainQueue(on);

  const [key] = await photoKeys();
  assert.ok(key, "the photo was deleted");
  assert.equal((await getPhoto(key))!.draft, true);
  assert.deepEqual([calls, refused, errors], [1, 1, ["Album ini sudah tidak menerima foto."]]);
});

test("a photo already sent is read from the phone only once", async () => {
  rows.clear();
  const photo = { folderId: "f", endpoint: "/u", name: "a.jpg", blob: new Blob([new Uint8Array([1])], { type: "image/jpeg" }) };
  await addPhoto({ ...photo, sent: true });
  await addPhoto({ ...photo, draft: true });
  await unsentPhotos();
  reads.length = 0;
  assert.equal((await unsentPhotos()).length, 1);
  assert.equal(reads.length, 1);
});
