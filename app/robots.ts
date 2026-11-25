import type { MetadataRoute } from "next";
import { BUILD_CONFIG } from "@/lib/site/config";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/setup/"] }],
    sitemap: `${BUILD_CONFIG.siteUrl}/sitemap.xml`,
  };
}
