import assert from "node:assert/strict";
import { test } from "node:test";
import config from "../next.config.ts";

test("robots and the sitemap list public pages only", async () => {
  const { default: robots } = await import("../src/app/robots.ts");
  const { default: sitemap } = await import("../src/app/sitemap.ts");
  assert.deepEqual(robots().rules, { userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/tamu/"] });
  assert.match(String(robots().sitemap), /\/sitemap\.xml$/);
  const paths = sitemap().map((page) => new URL(page.url).pathname);
  assert.deepEqual(paths, ["/", "/harga", "/coba", "/buat", "/masuk"]);
});

test("every response carries the basic security headers", async () => {
  assert.equal(config.poweredByHeader, false);
  const [{ source, headers }] = await config.headers!();
  assert.equal(source, "/:path*");
  assert.deepEqual(headers.map((h) => h.key), ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]);
  assert.match(headers[3].value, /camera=\(self\)/); // the guest camera must keep working
});
