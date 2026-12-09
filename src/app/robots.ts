import type { MetadataRoute } from "next";
import { DOORK_SITE_CONFIG } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login"],
        disallow: ["/dashboard/", "/api/", "/t/", "/p/", "/board/"],
      },
    ],
    sitemap: `${DOORK_SITE_CONFIG.siteUrl}/sitemap.xml`,
    host: DOORK_SITE_CONFIG.siteUrl,
  };
}
