import assert from "node:assert/strict";
import { test } from "node:test";
import { adminCookie, isAdmin, isPassword } from "../src/lib/admin.ts";

process.env.APP_SECRET = "test-secret-test-secret";
const PASSWORD = "contoh-sandi-untuk-tes";
const NOW = 1_800_000_000_000;
const request = (cookie: string) => new Request("http://x", { headers: { cookie: cookie.split(";")[0] } });

test("only the configured password opens the admin page", () => {
  process.env.ADMIN_PASSWORD = PASSWORD;
  assert.equal(isPassword(PASSWORD), true);
  assert.equal(isPassword(PASSWORD + "x"), false);
  assert.equal(isPassword(undefined), false);
});

test("a missing or short password keeps the admin page shut", () => {
  for (const weak of ["", "admin123"]) {
    process.env.ADMIN_PASSWORD = weak;
    assert.equal(isPassword(weak), false);
    assert.equal(isAdmin(request(adminCookie(NOW)), NOW), false);
  }
});

test("the session is signed, ends after 12 hours, and ends when the password changes", () => {
  process.env.ADMIN_PASSWORD = PASSWORD;
  const cookie = adminCookie(NOW);
  assert.equal(isAdmin(request(cookie), NOW), true);
  assert.equal(isAdmin(request(cookie), NOW + 12 * 3600_000 + 1), false);
  assert.equal(isAdmin(request(cookie.replace(/=\d/, "=9")), NOW), false);
  assert.equal(isAdmin(request(""), NOW), false);
  process.env.ADMIN_PASSWORD = "sandi-lain-yang-panjang";
  assert.equal(isAdmin(request(cookie), NOW), false);
});
