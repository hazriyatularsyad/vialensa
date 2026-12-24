import assert from "node:assert/strict";
import { test } from "node:test";
import { sendPhoto } from "../src/lib/upload.ts";

const sizes: number[][] = [];
Object.assign(globalThis, {
  createImageBitmap: async () => ({ width: 4000, height: 3000 }),
  document: {
    createElement: () => {
      const canvas = {
        width: 0, height: 0,
        getContext: () => ({ drawImage() {} }),
        toBlob: (done: (b: Blob) => void) => (sizes.push([canvas.width, canvas.height]), done(new Blob(["kecil"], { type: "image/jpeg" }))),
      };
      return canvas;
    },
  },
});
const photo = { folderId: "f", endpoint: "/u", name: "a.jpg", blob: new Blob(["besar"], { type: "image/jpeg" }) };

test("a small copy is sent after the photo, and losing it does not fail the photo", async () => {
  const puts: string[] = [];
  globalThis.fetch = async (url, init) => {
    if (init?.method !== "PUT") return Response.json({ fileId: "x", url: "/photo", thumb: "/thumb" });
    puts.push(`${url} ${await (init.body as Blob).text()}`);
    return new Response(null, { status: url === "/thumb" ? 500 : 200 });
  };
  await sendPhoto(photo);
  assert.deepEqual(puts, ["/photo besar", "/thumb kecil"]);
  assert.deepEqual(sizes, [[800, 600]]);
});
