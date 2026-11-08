import type { Sample } from "../landing/landing-samples";

// Types for the public SEO "mode" pages (/faceless-videos, /ugc-videos,
// /3d-character-videos, /gameplay-videos, /ai-film, /ai-clip). Every page is the same
// template (ModePage) filled from one entry in ./content/, so copy, keywords
// and form options live with the mode they describe.

export type ShowcaseShape = "9:16" | "9:14" | "4:5" | "1:1" | "16:9";

export type ModeFeature = {
  /**
   * Icon + (for the four headline features) the mini visual drawn in
   * ModeFeatures: script, voice, captions, styles, presenters, character, games.
   */
  icon:
    | "script"
    | "voice"
    | "captions"
    | "styles"
    | "motion"
    | "music"
    | "format"
    | "schedule"
    | "presenters"
    | "lipsync"
    | "character"
    | "games"
    | "quality";
  title: string;
  body: string;
};

/**
 * Media for a look card. R2 keys (presenter photos, raw gameplay clips) are
 * resolved to public URLs on the server, since the bucket URL is server env.
 */
export type ModeMedia =
  | { kind: "sample"; sample: Sample }
  | { kind: "image"; src: string }
  | { kind: "r2image"; key: string }
  | { kind: "r2clip"; key: string };

export type ModeLook = {
  id: string;
  label: string;
  body: string;
  media: ModeMedia;
  /** Short spec tiles shown on the card. */
  specs: { label: string; value: string }[];
  bestFor: string;
};

export type ModeChoice = {
  id: string;
  label: string;
  /** cards = OptionCard grid (≤3 options); chips = compact pills. */
  display: "cards" | "chips";
  defaultId: string;
  options: { id: string; label: string; hint?: string }[];
};

export type ModeForm = {
  heading: string;
  briefLabel: string;
  briefPlaceholder: string;
  ideas: string[];
  choices: ModeChoice[];
  /** First entry is the default. A single entry renders as a fixed format. */
  aspects: string[];
  durations: string[];
  /** Show the visual-style picker, optionally hidden for one choice value. */
  styles?: { hideWhen?: { choice: string; value: string } };
  /** Show the presenter picker (photos passed in from the server). */
  presenters?: boolean;
  summary: { voice: string; captions: string; music: string };
};

export type ModePageContent = {
  path: string;
  /** Last material content change (YYYY-MM-DD), used as the sitemap lastmod. */
  updatedAt: string;
  /** Where Generate sends a signed-in user (or `next` after login). */
  dashboardHref: string;
  breadcrumb: string;
  /** Mode gradient token utility, used on 9:16 media stages. */
  gradientClass: string;
  /** Social preview image in public/og/ (1200x630). */
  ogImage: string;
  meta: { title: string; description: string; keywords: string[] };
  /** `accent` must be a substring of `title`; it renders in the brand gold. */
  hero: {
    title: string;
    accent: string;
    lead: string;
    points: string[];
    facts: { value: string; label: string }[];
  };
  form: ModeForm;
  /**
   * Example clips for this mode (the showcase set, showcase-samples.ts), shown
   * as a filmstrip right under the hero. `shape` is the clip's own aspect.
   */
  showcase: {
    title: string;
    lead: string;
    items: { sample: Sample; shape: ShowcaseShape; caption: string }[];
  };
  /** AI Clip: show the model marks (Seedance, Kling, Wan, Grok) in the hero. */
  heroModels?: boolean;
  looks: { title: string; lead: string; items: ModeLook[] };
  features: {
    title: string;
    lead: string;
    scriptLines: { tag: string; text: string }[];
    voices: string[];
    /** Example prompt for the "character" visual. */
    prompt?: { text: string; tags: string[] };
    items: ModeFeature[];
  };
  steps: {
    title: string;
    lead: string;
    mock: { brief: string; picks: string[] };
    items: { title: string; body: string }[];
  };
  niches: {
    title: string;
    lead: string;
    /** `niche`: slug of a /videos/<slug> page, linked from the card while that page is live. */
    items: { title: string; body: string; hook: string; niche?: string }[];
  };
  /**
   * Optional "short version" under the hero: 3–5 standalone sentences, each
   * with a concrete fact and "CreatVid" named in full, so AI answers can quote
   * any one of them (PSEO_PLAYBOOK §5a). Also listed in /llms-full.txt.
   */
  takeaways?: string[];
  /** In-body links to the guides and free tools that go deeper on this mode. */
  guides: { title: string; lead: string; links: { href: string; label: string; note: string }[] };
  faqs: { q: string; a: string }[];
  faqLead: string;
  cta: { title: string; lead: string; media: [ModeMedia, ModeMedia] };
};

/** Presenter photo in R2, resolved to a public URL on the server. */
export type Presenter = { id: string; label: string; src: string };

/** R2 presenter photos shown on the avatar page (files under avatars/). */
export const PRESENTER_NAMES = ["Bea", "James", "Chloe", "Ethan", "Sophie", "Lukas", "Mia", "Blake", "Freya", "Jade"];

/** Footer + cross-links: every mode page, in display order. */
export const MODE_PAGE_LINKS = [
  { label: "Faceless videos", href: "/faceless-videos" },
  { label: "UGC videos", href: "/ugc-videos" },
  { label: "3D character videos", href: "/3d-character-videos" },
  { label: "Gameplay videos", href: "/gameplay-videos" },
  { label: "AI Film", href: "/ai-film" },
  { label: "AI Clip", href: "/ai-clip" },
] as const;

export { FACELESS_PAGE } from "./content/faceless";
export { AVATAR_PAGE } from "./content/avatar";
export { TALKING_CHARACTER_PAGE } from "./content/talking-character";
export { GAMEPLAY_PAGE } from "./content/gameplay";
export { AI_FILM_PAGE } from "./content/ai-film";
export { AI_CLIP_PAGE } from "./content/ai-clip";
