import type { MetadataRoute } from "next";
import { SITE } from "./site.ts";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/tamu/"] }, sitemap: `${SITE}/sitemap.xml` };
}
