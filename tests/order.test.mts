import assert from "node:assert/strict";
import { test } from "node:test";
import { CHECKOUT, EMPTY, reachable, today, wa, type Order } from "../src/app/order.ts";

const full: Order = { ...EMPTY, type: "wedding", date: "2027-01-12", name: "Rina & Budi" };

test("steps open in order", () => {
  assert.equal(reachable(EMPTY, "2026-12-23"), 0);
  assert.equal(reachable({ ...full, date: "" }, "2026-12-23"), 1);
  assert.equal(reachable(full, "2027-01-13"), 1); // date has passed
  assert.equal(reachable({ ...full, name: "  " }, "2026-12-23"), CHECKOUT - 1);
  assert.equal(reachable(full, "2027-01-12"), CHECKOUT);
});

test("today is the date in WIB", () => assert.equal(today(new Date("2026-12-23T18:00:00Z")), "2026-12-24"));

test("a WhatsApp link survives spaces and symbols", () => {
  const text = "Halo,\nRina & Budi?";
  assert.equal(new URL(wa(text)).searchParams.get("text"), text);
});
