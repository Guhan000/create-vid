import { AI_ANIMAL } from "./niches/ai-animal";
import { AI_CARTOON } from "./niches/ai-cartoon";
import { AI_DOCUMENTARY } from "./niches/ai-documentary";
import { AI_EDUCATIONAL_VIDEO } from "./niches/ai-educational-video";
import { AI_FANTASY } from "./niches/ai-fantasy";
import { AI_FINANCE } from "./niches/ai-finance";
import { AI_FUNNY } from "./niches/ai-funny";
import { AI_PRODUCT_VIDEO } from "./niches/ai-product-video";
import { AI_PROMO_VIDEO } from "./niches/ai-promo-video";
import { AI_STORY } from "./niches/ai-story";
import { AI_TRAVEL } from "./niches/ai-travel";
import { AI_VIDEO_ADS } from "./niches/ai-video-ads";
import { BIBLE_STORIES } from "./niches/bible-stories";
import { BRAINROT } from "./niches/brainrot";
import { FUN_FACTS } from "./niches/fun-facts";
import { HISTORY } from "./niches/history";
import { HORROR_STORY } from "./niches/horror-story";
import { KIDS_STORIES } from "./niches/kids-stories";
import { MOTIVATION } from "./niches/motivation";
import { MYSTERY } from "./niches/mystery";
import { SPACE } from "./niches/space";
import { TRUE_CRIME } from "./niches/true-crime";
import { WOULD_YOU_RATHER } from "./niches/would-you-rather";

// Registry of niche generator pages (/videos/<slug>). The hub, the
// sitemap, the footer and related-content links read from here. Rules for
// what a niche page must contain: docs/seo/PSEO_PLAYBOOK.md §4b.
//
// status "draft": the page renders at its URL for review but is noindex and
// left out of the hub list, sitemap and footer. A niche page goes "live" only
// once it has real sample videos made in CreatVid.

export type NicheStatus = "live" | "draft";

/** `sound`: the web copy keeps its audio track; the tile shows a mute/unmute button (starts muted). */
export type NicheSample = { video: string; poster?: string; label: string; sound?: boolean };

export type NicheEntry = {
  slug: string;
  status: NicheStatus;
  /** Short name for cards and nav ("Horror story"). */
  name: string;
  /** How the niche reads mid-sentence ("Make your first … video"). Defaults to the lowercased name; set it when the name has a proper noun. */
  noun?: string;
  /** One line for hub cards. */
  summary: string;
  meta: { title: string; description: string; keywords: string[] };
  /** File name in tools-assets/og/. */
  ogImage: string;
  publishedAt: string;
  updatedAt: string;
  hero: { title: string; accent: string; lead: string; points: string[] };
  /** Create flow the CTA opens; faceless, gameplay and UGC read ?brief=, AI Clip and AI Film read ?prompt=. */
  createPath: "/dashboard/create/faceless" | "/dashboard/create/gameplay" | "/dashboard/create/ugc" | "/dashboard/create/ai-clip" | "/dashboard/create/ai-film";
  brief: { label: string; value: string; ideas: string[] };
  /** Recommended settings shown in the hero card (must exist in the product). */
  studio: { voice: string; captions: string; music: string; /** Shape and length in the card header (defaults to "9:16 · 60s"). */ spec?: string };
  /** AI Clip pages: model, quality and sound shown in the hero card instead of voice, captions and music. */
  clip?: { model: string; quality: string; sound: string; spec: string };
  /** Lead under the FAQ heading (defaults to "What creators ask before starting a … channel."). */
  faqLead?: string;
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
  related: {
    blog?: string;
    tool?: string;
    mode: string;
    /** Optional fourth card, e.g. the platform page a niche is paired with. */
    extra?: { href: string; kicker: string; title: string; body: string };
  };
};

export const NICHES: NicheEntry[] = [AI_FANTASY, BRAINROT, AI_FINANCE, AI_EDUCATIONAL_VIDEO, AI_DOCUMENTARY, AI_VIDEO_ADS, AI_PROMO_VIDEO, AI_FUNNY, AI_TRAVEL, AI_PRODUCT_VIDEO, AI_ANIMAL, AI_CARTOON, AI_STORY, HORROR_STORY, MOTIVATION, HISTORY, FUN_FACTS, TRUE_CRIME, BIBLE_STORIES, SPACE, KIDS_STORIES, MYSTERY, WOULD_YOU_RATHER];

export const LIVE_NICHES = NICHES.filter((n) => n.status === "live");

export function getNiche(slug: string): NicheEntry | undefined {
  return NICHES.find((n) => n.slug === slug);
}

/** The niche name as it reads mid-sentence: "horror story", but "Bible story". */
export function nicheNoun(niche: NicheEntry): string {
  return niche.noun ?? niche.name.toLowerCase();
}

/** The niche name in front of "videos" or "video generator": "Horror story", "Bible story". */
export function nicheLabel(niche: NicheEntry): string {
  const noun = nicheNoun(niche);
  return noun.charAt(0).toUpperCase() + noun.slice(1);
}

/** The create-flow link with the brief carried over in the query param that flow reads. */
export function nicheCreateHref(niche: NicheEntry, brief: string): string {
  const param = niche.createPath === "/dashboard/create/ai-clip" || niche.createPath === "/dashboard/create/ai-film" ? "prompt" : "brief";
  return `${niche.createPath}?${param}=${encodeURIComponent(brief)}`;
}

export function nichePath(slug: string): string {
  return `/videos/${slug}`;
}
