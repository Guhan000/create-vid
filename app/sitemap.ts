import { MODE_PAGE_LINKS } from "./components/seo/mode-pages";
import { POSTS, postPath } from "@/lib/content/blog";
import { LIVE_TOOLS, toolPath } from "@/lib/content/tools";
import { SITE_URL } from "@/lib/seo/site";
import type { MetadataRoute } from "next";

/** /sitemap.xml - every public, indexable page. */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    ...MODE_PAGE_LINKS.map((l) => ({
      url: `${SITE_URL}${l.href}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...["/tools", "/blog"].map((path) => ({
      url: `${SITE_URL}${path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...LIVE_TOOLS.map((t) => ({
      url: `${SITE_URL}${toolPath(t.slug)}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...POSTS.map((p) => ({
      url: `${SITE_URL}${postPath(p.slug)}`,
      lastModified: new Date(`${p.updatedAt}T00:00:00Z`),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...["/privacy", "/terms", "/data-deletion"].map((path) => ({
      url: `${SITE_URL}${path}`,
      lastModified: now,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
