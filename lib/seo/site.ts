// Site-wide SEO constants: canonical origin, brand copy and the default
// social preview image (public/og/, regenerate at 1200x630 if the brand changes).

export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "https://creatvid.com").replace(/\/$/, "");
export const SITE_NAME = "CreatVid";
export const SITE_TITLE = "CreatVid - Create Viral AI videos that make money";
/** Official brand profiles, for the Organization's sameAs. Add a profile only when the account is real and active. */
export const SOCIAL_PROFILES = ["https://x.com/creatvidai"];

export const SITE_DESCRIPTION =
  "Create viral faceless, UGC, 3D character, gameplay and AI film videos with AI. Script, voiceover, visuals and captions in one studio, ready for TikTok, YouTube Shorts and Reels, with scheduled posting to YouTube.";

/**
 * A content date ("2026-10-08") as a full ISO 8601 timestamp at midnight UTC
 * ("2026-10-08T00:00:00+00:00"). Structured data (uploadDate, datePublished,
 * dateModified) and Open Graph times need the time zone; Search Console flags
 * a bare date.
 */
export function isoDateTime(date: string): string {
  return `${date}T00:00:00+00:00`;
}

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/** Open Graph / Twitter image entry for a file in public/og/. */
export function ogImage(file: string, alt: string): { url: string; width: number; height: number; alt: string } {
  return { url: `/og/${file}`, ...OG_IMAGE_SIZE, alt };
}

export const DEFAULT_OG_IMAGE = ogImage("default.jpg", "CreatVid - create viral videos with AI");
