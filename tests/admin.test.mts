import assert from "node:assert/strict";
import { test } from "node:test";
import { endAdmin, isAdmin, isPassword, startAdmin } from "../src/lib/admin.ts";

process.env.APP_SECRET = "test-secret-test-secret";
process.env.SUPABASE_URL = "http://storage.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
const PASSWORD = "contoh-sandi-untuk-tes";
const NOW = Date.now(); // signing out checks the real clock
const request = (cookie: string) => new Request("http://x", { headers: { cookie: cookie.split(";")[0] } });

// Storage as it behaves for sessions: create, look up by name, delete.
const sessions = new Set<string>();
let lookups = 0;
globalThis.fetch = async (url, init) => {
  if (String(url).includes("/object/list/")) {
    lookups++;
    const { search } = JSON.parse(String(init?.body));
    return Response.json([...sessions].filter((name) => name.includes(search)).map((name) => ({ name })));
  }
  const name = String(url).split("/vialensa/admin/")[1];
  if (init?.method === "DELETE") sessions.delete(name);
  else sessions.add(name);
  return Response.json({});
};

test("only the configured password opens the admin page", () => {
  process.env.ADMIN_PASSWORD = PASSWORD;
  assert.equal(isPassword(PASSWORD), true);
  assert.equal(isPassword(PASSWORD + "x"), false);
  assert.equal(isPassword(undefined), false);
});

test("a missing or short password keeps the admin page shut", async () => {
  for (const weak of ["", "admin123"]) {
    process.env.ADMIN_PASSWORD = weak;
    assert.equal(isPassword(weak), false);
    assert.equal(await isAdmin(request(await startAdmin(NOW)), NOW), false);
  }
});

test("a copy of the cookie stops working after signing out, and only that session ends", async () => {
  process.env.ADMIN_PASSWORD = PASSWORD;
  const mine = await startAdmin(NOW), other = await startAdmin(NOW);
  assert.equal(await isAdmin(request(mine), NOW), true);
  await endAdmin(request(mine));
  assert.equal(await isAdmin(request(mine), NOW), false);
  assert.equal(await isAdmin(request(other), NOW), true);
});

test("a forged or expired cookie is refused without asking storage", async () => {
  process.env.ADMIN_PASSWORD = PASSWORD;
  const cookie = await startAdmin(NOW);
  lookups = 0;
  assert.equal(await isAdmin(request(cookie), NOW + 12 * 3600_000 + 1), false);
  assert.equal(await isAdmin(request(cookie.replace(/=\d/, "=9")), NOW), false);
  assert.equal(await isAdmin(request(""), NOW), false);
  process.env.ADMIN_PASSWORD = "sandi-lain-yang-panjang";
  assert.equal(await isAdmin(request(cookie), NOW), false);
  assert.equal(lookups, 0);
});
