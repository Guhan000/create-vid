import type { Source } from "./competitors";
import type { NicheSample } from "./niches";
import { INSTAGRAM_REELS } from "./audiences/instagram-reels";
import { TIKTOK } from "./audiences/tiktok";
import { YOUTUBE_SHORTS } from "./audiences/youtube-shorts";

// Registry of /for/<slug> pages: platform pages ("AI video generator for
// YouTube Shorts") now, audience pages ("for real estate agents") later, on
// the same template. The /for hub, the sitemap and the footer read from here.
// Rules for what each page must contain: docs/seo/PSEO_PLAYBOOK.md §4b.
//
// status "draft": renders at its URL for review, noindex, left out of the
// hub, sitemap and footer. A page goes "live" only with real sample videos
// made in CreatVid.

export type AudienceKind = "platform" | "audience";

export type AudienceEntry = {
  slug: string;
  kind: AudienceKind;
  status: "live" | "draft";
  /** Name as it reads in a sentence ("YouTube Shorts"). */
  name: string;
  /** Short label for nav lists (footer, hub). */
  shortTitle: string;
  /** One line for hub cards. */
  summary: string;
  meta: { title: string; description: string; keywords: string[] };
  /** File name in tools-assets/og/. */
  ogImage: string;
  publishedAt: string;
  updatedAt: string;
  /** Date the platform rules on the page were last checked against their sources. */
  checkedAt: string;
  hero: { title: string; accent: string; lead: string; points: string[] };
  /** Label of the hero button (defaults to "Make a Short"). */
  heroCta?: string;
  takeaways: string[];
  samples: NicheSample[];
  /** Settings CreatVid uses for this platform, each with the reason. */
  settings: { title: string; lead: string; items: { label: string; value: string; why: string }[] };
  /** Platform rules that change how you make the video, each dated and linked to the page that owns it. */
  rules: { title: string; lead: string; items: { date?: string; title: string; body: string; link?: { href: string; label: string } }[] };
  /** Which CreatVid mode fits which format on this platform. */
  formats: { title: string; lead: string; items: { mode: string; href: string; bestFor: string; credits60: number }[] };
  workflow: { title: string; lead: string; steps: { title: string; body: string }[] };
  faqs: { q: string; a: string }[];
  sources: Source[];
  related: { href: string; kicker: string; title: string; body: string }[];
  cta: { title: string; lead: string; href: string };
};

export const AUDIENCES: AudienceEntry[] = [YOUTUBE_SHORTS, TIKTOK, INSTAGRAM_REELS];

export const LIVE_AUDIENCES = AUDIENCES.filter((a) => a.status === "live");

export function getAudience(slug: string): AudienceEntry | undefined {
  return AUDIENCES.find((a) => a.slug === slug);
}

export function audiencePath(slug: string): string {
  return `/for/${slug}`;
}
