import { SITE_URL } from "@/lib/seo/site";
import type { MetadataRoute } from "next";

/** /robots.txt - crawl the marketing site, skip the app, API and auth flows. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard", "/api/", "/auth/", "/preview-mode-grid"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
