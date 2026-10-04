// Site-wide SEO constants: canonical origin, brand copy and the default
// social preview image (public/og/, regenerate at 1200x630 if the brand changes).

export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "https://creatvid.com").replace(/\/$/, "");
export const SITE_NAME = "CreatVid";
export const SITE_TITLE = "CreatVid - AI Video Generator for Viral Short-Form Videos";
export const SITE_DESCRIPTION =
  "Create viral faceless, avatar, talking character and gameplay videos with AI. Script, voiceover, visuals, captions and publishing to TikTok, YouTube Shorts and Reels - all in one studio.";

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;

/** Open Graph / Twitter image entry for a file in public/og/. */
export function ogImage(file: string, alt: string): { url: string; width: number; height: number; alt: string } {
  return { url: `/og/${file}`, ...OG_IMAGE_SIZE, alt };
}

export const DEFAULT_OG_IMAGE = ogImage("default.jpg", "CreatVid - create viral videos with AI");
