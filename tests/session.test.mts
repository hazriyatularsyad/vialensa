import assert from "node:assert/strict";
import { test } from "node:test";
import { same } from "../src/lib/session.ts";

test("same() answers false, not a crash, for equal length but different bytes", () => {
  assert.equal(same("abc", "abc"), true);
  assert.equal(same("é".repeat(43), "a".repeat(43)), false);
});
