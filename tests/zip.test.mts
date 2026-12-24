import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { zip } from "../src/lib/zip.ts";

test("the zip opens with a standard unzip and keeps the bytes", async () => {
  const bytes = new Uint8Array(70_000).map((_, i) => i % 251);
  const blob = await zip([{ name: "foto-1.jpg", blob: new Blob([bytes]) }, { name: "foto-2.jpg", blob: new Blob(["dua"]) }]);
  const file = join(mkdtempSync(join(tmpdir(), "zip-")), "a.zip");
  writeFileSync(file, new Uint8Array(await blob.arrayBuffer()));
  execFileSync("unzip", ["-tq", file]); // throws on a bad CRC or directory
  assert.deepEqual(new Uint8Array(execFileSync("unzip", ["-p", file, "foto-1.jpg"])), bytes);
  assert.equal(String(execFileSync("unzip", ["-p", file, "foto-2.jpg"])), "dua");
});
