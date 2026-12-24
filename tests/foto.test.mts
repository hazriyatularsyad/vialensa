import assert from "node:assert/strict";
import { test } from "node:test";
import { isEmail, isSettled, parsePrices, priceFor } from "../src/lib/pay.ts";
import { togglePick } from "../src/lib/pick.ts";
import { applyLook } from "../src/lib/look.ts";
import { isOpen, LOOKS, MAX_GREETING, parseEvent, parseGreeting, parseUpload, phase, photoLimit, shiftDay } from "../src/lib/validate.ts";
import { ownedIds, ownerCookie } from "../src/lib/owner.ts";
import { limiter, same, sign } from "../src/lib/session.ts";

process.env.APP_SECRET = "unit-test-only-value";

test("event input", () => {
  const ok = { name: " Rina  & Budi ", date: "2027-01-12", vendor: "", type: "wedding" };
  assert.deepEqual(parseEvent(ok), { name: "Rina & Budi", date: "2027-01-12", vendor: "", type: "wedding" });
  assert.equal(parseEvent({ ...ok, date: "2027-02-30" }), null);
  assert.equal(parseEvent({ ...ok, name: "  " }), null);
  assert.equal(parseEvent({ ...ok, type: "x" }), null);
});

test("guest camera options and window", () => {
  const ok = { name: "A", date: "2027-01-12", type: "wedding", quota: "10", reveal: "nanti" };
  assert.deepEqual(parseEvent(ok)?.tamu, { quota: 10, reveal: "nanti", look: "asli" });
  assert.deepEqual(parseEvent({ ...ok, look: "mono", guests: "150" })?.tamu, { quota: 10, reveal: "nanti", look: "mono", guests: 150 });
  assert.equal(parseEvent({ ...ok, guests: "" })?.tamu?.guests, undefined);
  for (const bad of [{ look: "x" }, { guests: "-1" }, { guests: "2.5" }, { guests: "10001" }]) assert.equal(parseEvent({ ...ok, ...bad }), null);
  assert.equal(photoLimit({ quota: 10, reveal: "nanti", guests: 150 }), 1500);
  assert.equal(photoLimit({ quota: 10, reveal: "nanti" }), 1000);
  assert.equal(parseEvent({ ...ok, quota: "999" }), null);
  const open = parseEvent({ ...ok, guests: 10_000 })!.tamu!;
  assert.equal(open.quota, 10_000);
  assert.equal(photoLimit(open), 100_000);
  assert.equal(parseEvent({ ...ok, reveal: "x" }), null);
  assert.ok(isOpen("2027-01-12", Date.parse("2027-01-11T00:00:00+07:00")));
  assert.ok(isOpen("2027-01-12", Date.parse("2027-01-13T23:59:00+07:00")));
  assert.ok(!isOpen("2027-01-12", Date.parse("2027-01-14T00:00:00+07:00")));
  assert.ok(!isOpen("2027-01-12", Date.parse("2027-01-10T23:59:00+07:00")));
  assert.equal(phase("2027-01-12", Date.parse("2027-01-10T23:59:00+07:00")), "before");
  assert.equal(phase("2027-01-12", Date.parse("2027-01-14T00:00:00+07:00")), "after");
  assert.equal(shiftDay("2027-01-01", -1), "2026-12-31");
});

test("upload input", () => {
  const ok = { folderId: "abcde12345", name: "../a.jpg", type: "image/jpeg", size: 10 };
  assert.equal(parseUpload(ok)?.name, "..-a.jpg");
  assert.equal(parseUpload({ ...ok, type: "text/html" }), null);
  assert.equal(parseUpload({ ...ok, size: 60 * 1024 * 1024 }), null);
  assert.equal(parseUpload({ ...ok, folderId: "a' or '1" }), null);
});

test("signed values", () => {
  assert.ok(same(sign("owner:a"), sign("owner:a")));
  assert.ok(!same(sign("owner:a"), sign("owner:b")));
});

test("camera looks", () => {
  const pixel = () => new Uint8ClampedArray([200, 100, 50, 255]);
  const same = pixel();
  applyLook(same, LOOKS.asli.mix);
  assert.deepEqual([...same], [200, 100, 50, 255]);
  const mono = pixel();
  applyLook(mono, LOOKS.mono.mix);
  assert.ok(mono[0] === mono[1] && mono[1] === mono[2] && mono[3] === 255);
});

test("order limit per address", () => {
  const tooMany = limiter(2, 1000);
  assert.deepEqual([tooMany("a", 0), tooMany("a", 1), tooMany("a", 2), tooMany("b", 2), tooMany("a", 1000)], [false, false, true, false, false]);
});

test("picking shots stops at what is left", () => {
  assert.deepEqual(togglePick([1], 2, 2), [1, 2]);
  assert.deepEqual(togglePick([1, 2], 3, 2), [1, 2]);
  assert.deepEqual(togglePick([1, 2], 1, 2), [2]);
  assert.deepEqual(togglePick([], 1, 0), []);
});

test("the price follows the shots per guest", () => {
  const prices = { 10: 69000, 50: 199000 };
  assert.deepEqual([5, 10, 15, 20, 25].map((quota) => priceFor(prices, 10, quota)), [59000, 69000, 79000, 89000, 99000]);
  assert.equal(priceFor(prices, 50, 25), 299000);
  assert.equal(priceFor(prices, 25, 10), undefined);
  assert.equal(priceFor({ 10000: 1099000 }, 10_000, 25), 1099000);
});

test("payment rules", () => {
  assert.deepEqual(parsePrices("10:49000, 25:99000,x:1,50:"), { 10: 49000, 25: 99000 });
  assert.deepEqual(parsePrices(undefined), {});
  assert.ok(isSettled({ transaction_status: "settlement", gross_amount: "99000.00" }, 99000));
  assert.ok(isSettled({ transaction_status: "capture", fraud_status: "accept", gross_amount: "99000.00" }, 99000));
  assert.ok(!isSettled({ transaction_status: "capture", fraud_status: "challenge", gross_amount: "99000.00" }, 99000));
  assert.ok(!isSettled({ transaction_status: "pending", gross_amount: "99000.00" }, 99000));
  assert.ok(!isSettled({ transaction_status: "settlement", gross_amount: "1.00" }, 99000));
  assert.ok(isEmail("rina@contoh.id"));
  assert.ok(!isEmail("rina@contoh"));
  assert.ok(!isEmail(`${"a".repeat(100)}@contoh.id`));
});

test("owner cookie cannot be forged or lose older albums", () => {
  const request = (cookie: string) => new Request("http://x", { headers: { cookie } });
  const first = ownerCookie(request(""), "album1").split(";")[0];
  const second = ownerCookie(request(first), "album2").split(";")[0];
  assert.deepEqual(ownedIds(request(second)), ["album2", "album1"]);
  assert.deepEqual(ownedIds(request(second.replace("album1", "album9"))), []);
  assert.deepEqual(ownedIds(request("pemilik=album1!salah")), []);
});

test("blank and zero prices are not packages", () => {
  assert.deepEqual(parsePrices("5:0, 10:69000,25:,50:abc,0:5,100:-1"), { 10: 69000 });
});

test("a frame greeting is trimmed, limited, and may be emptied", () => {
  assert.equal(parseGreeting("  Selamat   Menikah "), "Selamat Menikah");
  assert.equal(parseGreeting(""), "");
  assert.equal(parseGreeting("x".repeat(MAX_GREETING + 1)), null);
  assert.equal(parseGreeting(undefined), null);
});

test("only the picture types the album can show are accepted", () => {
  const upload = (type: string) => parseUpload({ folderId: "folder-1", name: "a", type, size: 10 });
  for (const type of ["image/jpeg", "image/png", "image/webp"]) assert.ok(upload(type), type);
  for (const type of ["image/heic", "image/svg+xml", "image/gif"]) assert.equal(upload(type), null, type);
});
