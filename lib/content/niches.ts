import { FUN_FACTS } from "./niches/fun-facts";
import { HISTORY } from "./niches/history";
import { HORROR_STORY } from "./niches/horror-story";
import { MOTIVATION } from "./niches/motivation";
import { TRUE_CRIME } from "./niches/true-crime";

// Registry of niche generator pages (/videos/<slug>). The hub, the
// sitemap, the footer and related-content links read from here. Rules for
// what a niche page must contain: docs/seo/PSEO_PLAYBOOK.md §4b.
//
// status "draft": the page renders at its URL for review but is noindex and
// left out of the hub list, sitemap and footer. A niche page goes "live" only
// once it has real sample videos made in CreatVid.

export type NicheStatus = "live" | "draft";

export type NicheSample = { video: string; poster?: string; label: string };

export type NicheEntry = {
  slug: string;
  status: NicheStatus;
  /** Short name for cards and nav ("Horror story"). */
  name: string;
  /** One line for hub cards. */
  summary: string;
  meta: { title: string; description: string; keywords: string[] };
  /** File name in tools-assets/og/. */
  ogImage: string;
  publishedAt: string;
  updatedAt: string;
  hero: { title: string; accent: string; lead: string; points: string[] };
  /** Create flow the CTA opens; it receives ?brief=. */
  createPath: "/dashboard/create/faceless" | "/dashboard/create/gameplay";
  brief: { label: string; value: string; ideas: string[] };
  /** Recommended settings shown in the hero card (must exist in the product). */
  studio: { voice: string; captions: string; music: string };
  samples: NicheSample[];
  hooks: { title: string; lead: string; items: string[] };
  script: {
    title: string;
    lead: string;
    name: string;
    length: string;
    beats: { time: string; label: string; line: string; visual: string }[];
  };
  settings: { title: string; lead: string; items: { label: string; value: string; why: string }[] };
  subgenres: { title: string; lead: string; items: { name: string; what: string; look: string; hook: string }[] };
  craft: { title: string; lead: string; items: { title: string; body: string }[] };
  faqs: { q: string; a: string }[];
  related: { blog?: string; tool?: string; mode: string };
};

export const NICHES: NicheEntry[] = [HORROR_STORY, MOTIVATION, HISTORY, FUN_FACTS, TRUE_CRIME];

export const LIVE_NICHES = NICHES.filter((n) => n.status === "live");

export function getNiche(slug: string): NicheEntry | undefined {
  return NICHES.find((n) => n.slug === slug);
}

export function nichePath(slug: string): string {
  return `/videos/${slug}`;
}
