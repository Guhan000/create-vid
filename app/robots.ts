import { SITE_URL } from "@/lib/seo/site";
import type { MetadataRoute } from "next";

/**
 * Paths no crawler needs: the app, the API and the auth flows. "/tools/*?"
 * covers prefilled tool links (?topic=, ?hook=...): each is a copy of the
 * clean tool page, and Google was spending its crawls on them instead of
 * on pages it had never visited.
 */
const PRIVATE = ["/dashboard", "/api/", "/auth/", "/preview-mode-grid", "/tools/*?"];

/**
 * AI search and assistant crawlers, named so a future change to the "*" rule
 * can't shut them out by accident. Being crawlable is how CreatVid pages get
 * cited in ChatGPT, Perplexity, Claude, Gemini and Apple answers. /llms.txt
 * and /llms-full.txt are the plain-text maps built for them.
 */
const AI_CRAWLERS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
];

/** /robots.txt - crawl the marketing site, skip the app, API and auth flows. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_CRAWLERS, allow: "/", disallow: PRIVATE },
      { userAgent: "*", allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
