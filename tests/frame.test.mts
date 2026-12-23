import assert from "node:assert/strict";
import { test } from "node:test";
import { coverCrop, frameLayout } from "../src/lib/frame.ts";

test("a polaroid keeps the shape of the shot, with a wider bottom border", () => {
  const at = frameLayout("polaroid", 1, 3000, 4000);
  assert.equal(at.w, 1600);
  assert.equal(at.h, 2133);
  assert.ok(at.height - at.pad - at.h === at.bottom && at.bottom > at.pad * 3);
  assert.equal(frameLayout("polaroid", 1, 1080, 1920).h, 1440); // a 9:16 phone shot is cropped to 3:4
});

test("a strip grows by one slot and one gap per shot", () => {
  const one = frameLayout("strip", 1, 1080, 1920), three = frameLayout("strip", 3, 1080, 1920);
  assert.equal(three.height - one.height, 2 * (three.h + three.gap));
  assert.equal(three.h, 810);
});

test("cover crop takes the middle without stretching", () => {
  assert.deepEqual(coverCrop(1000, 2000, 400, 300), [0, 625, 1000, 750]);
});
