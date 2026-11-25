import type { MetadataRoute } from "next";
import { CATEGORIES, TOOLS } from "@/lib/site/catalog";
import { BUILD_CONFIG } from "@/lib/site/config";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = BUILD_CONFIG.siteUrl;
  const pages = ["/", "/tools/", "/about/", "/contact/", "/privacy/", "/terms/", "/cookies/"];
  return [
    ...pages.map((p) => ({ url: `${base}${p}`, priority: p === "/" ? 1 : 0.5 })),
    ...CATEGORIES.map((c) => ({ url: `${base}/category/${c.key}/`, priority: 0.7 })),
    ...TOOLS.filter((t) => !BUILD_CONFIG.disabledTools.includes(t.slug)).map((t) => ({ url: `${base}/tools/${t.slug}/`, priority: 0.8 })),
  ];
}
