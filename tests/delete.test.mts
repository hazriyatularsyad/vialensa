import assert from "node:assert/strict";
import { test } from "node:test";
import { deletePhoto, listAllPhotos } from "../src/lib/store.ts";

process.env.SUPABASE_URL = "http://storage.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test";

test("deleting a photo removes its small copy too", async () => {
  const gone: string[] = [];
  globalThis.fetch = async (url, init) => (gone.push(`${init?.method} ${String(url).split("/vialensa/")[1]}`), Response.json({}));
  await deletePhoto("album", "photo-1");
  assert.deepEqual(gone.sort(), ["DELETE album/photo-1", "DELETE kecil/album/photo-1"]);
});

test("the owner's list goes past one page", async () => {
  globalThis.fetch = async (_url, init) => {
    const { offset } = JSON.parse(String(init?.body));
    return Response.json(Array.from({ length: offset ? 3 : 1000 }, (_, i) => ({ name: `p${offset + i}` })));
  };
  assert.equal((await listAllPhotos("album")).length, 1003);
});
