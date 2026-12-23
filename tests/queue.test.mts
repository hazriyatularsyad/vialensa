import assert from "node:assert/strict";
import { test } from "node:test";
import { pack, unpack } from "../src/lib/queue.ts";

const photo = { folderId: "f", name: "a.jpg", endpoint: "/u", draft: true };
const read = async (blob: Blob) => [blob.type, ...new Uint8Array(await blob.arrayBuffer())];

test("a queued photo is stored as bytes and comes back the same", async () => {
  const stored = await pack({ ...photo, blob: new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }) });
  assert.ok(stored.bytes instanceof ArrayBuffer && !("blob" in stored));
  const back = await unpack(stored);
  assert.deepEqual(await read(back.blob), ["image/jpeg", 1, 2, 3]);
  assert.equal(back.name, "a.jpg");
});

test("a photo queued as a Blob before the change is still read", async () => {
  const back = await unpack({ ...photo, blob: new Blob([new Uint8Array([9])], { type: "image/png" }) });
  assert.deepEqual(await read(back.blob), ["image/png", 9]);
});
