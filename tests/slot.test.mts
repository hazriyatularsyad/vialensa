import assert from "node:assert/strict";
import { test } from "node:test";
import { claimSlot } from "../src/lib/store.ts";

process.env.SUPABASE_URL = "http://storage.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test";

// Storage as it behaves for this: a second object with the same name is refused.
const objects = new Map<string, string>();
globalThis.fetch = async (url, init) => {
  const path = String(url);
  if (init?.method !== "POST") return new Response(objects.get(path), { status: objects.has(path) ? 200 : 404 });
  if (objects.has(path)) return Response.json({ statusCode: "409" }, { status: 400 });
  objects.set(path, new TextDecoder().decode(init.body as Uint8Array));
  return Response.json({});
};

test("twelve requests at once cannot take more slots than the quota", async () => {
  const slots = await Promise.all(Array.from({ length: 12 }, (_, i) => claimSlot("album", "guest", 5, 0, `foto-${i}.jpg`)));
  assert.deepEqual(slots.filter((s) => s !== null).sort(), [0, 1, 2, 3, 4]);
});

test("the same photo asked again gets its own slot back, even when the quota is full", async () => {
  assert.equal(await claimSlot("album", "g2", 1, 0, "a.jpg"), 0);
  assert.equal(await claimSlot("album", "g2", 1, 0, "a.jpg"), 0);
  assert.equal(await claimSlot("album", "g2", 1, 0, "b.jpg"), null);
});
