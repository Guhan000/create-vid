import { AI_CLIP_PAGE, AI_FILM_PAGE, AVATAR_PAGE, FACELESS_PAGE, GAMEPLAY_PAGE, TALKING_CHARACTER_PAGE } from "./components/seo/mode-pages";
import { LIVE_AUDIENCES, audiencePath } from "@/lib/content/audiences";
import { POSTS, postPath } from "@/lib/content/blog";
import { liveComparePages } from "@/lib/content/compare";
import { LIVE_NICHES, nichePath } from "@/lib/content/niches";
import { LIVE_TOOLS, toolPath } from "@/lib/content/tools";
import { SITE_URL } from "@/lib/seo/site";
import type { MetadataRoute } from "next";

/** A content date ("2026-10-08") as a Date at midnight UTC. */
function day(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

/** Newest of a hub's child dates: a hub changes when a page is added to it or updated. */
function newest(dates: (string | undefined)[]): Date | undefined {
  const known = dates.filter((d): d is string => Boolean(d)).sort();
  return known.length ? day(known[known.length - 1]) : undefined;
}

/**
 * /sitemap.xml - every public, indexable page. lastModified is the date the
 * content last changed, never the request time, so search engines can trust
 * it. Pages without a tracked date (home, legal) leave it out.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const modePages = [FACELESS_PAGE, AVATAR_PAGE, TALKING_CHARACTER_PAGE, GAMEPLAY_PAGE, AI_FILM_PAGE, AI_CLIP_PAGE];
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    ...modePages.map((m) => ({
      url: `${SITE_URL}${m.path}`,
      lastModified: day(m.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    {
      url: `${SITE_URL}/videos`,
      lastModified: newest([...modePages.map((m) => m.updatedAt), ...LIVE_NICHES.map((n) => n.updatedAt), ...LIVE_AUDIENCES.map((a) => a.updatedAt)]),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/compare`,
      lastModified: newest(liveComparePages().map((p) => p.updatedAt)),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    { url: `${SITE_URL}/tools`, lastModified: newest(LIVE_TOOLS.map((t) => t.updatedAt)), changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/blog`, lastModified: newest(POSTS.map((p) => p.updatedAt)), changeFrequency: "weekly", priority: 0.8 },
    // Draft niche pages stay out until they have real samples.
    ...LIVE_NICHES.map((n) => ({
      url: `${SITE_URL}${nichePath(n.slug)}`,
      lastModified: day(n.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...LIVE_AUDIENCES.map((a) => ({
      url: `${SITE_URL}${audiencePath(a.slug)}`,
      lastModified: day(a.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    // Competitor pages appear only once the user has approved them (status "live").
    ...liveComparePages().map((p) => ({
      url: `${SITE_URL}${p.path}`,
      lastModified: day(p.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...LIVE_TOOLS.map((t) => ({
      url: `${SITE_URL}${toolPath(t.slug)}`,
      lastModified: t.updatedAt ? day(t.updatedAt) : undefined,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...POSTS.map((p) => ({
      url: `${SITE_URL}${postPath(p.slug)}`,
      lastModified: day(p.updatedAt),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/affiliates`, changeFrequency: "monthly", priority: 0.5 },
    ...["/privacy", "/terms", "/data-deletion"].map((path) => ({
      url: `${SITE_URL}${path}`,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
