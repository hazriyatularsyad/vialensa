import type { MetadataRoute } from "next";
import { SITE } from "./site.ts";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/harga", "/coba", "/buat", "/masuk"].map((path) => ({ url: `${SITE}${path}` }));
}
