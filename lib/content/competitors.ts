// Relative imports: the blog Remotion bundle (OG cards) has no "@/" alias.
import { PUBLIC_BILLING_PLANS } from "../billing/credits";
import { NARRATION_LANGUAGE_COUNT_LABEL } from "../video-script/language-display";
import { COST_30, COST_60, STARTER_PLAN, n } from "./video-costs";

// Facts about other AI video tools, for the comparison pages (/compare/...,
// /alternatives/...) and future "best X" posts. A fact about a competitor is
// typed here once, with the page it came from and the day it was checked,
// so two CreatVid pages can never disagree about it.
//
// Rules (docs/seo/PSEO_PLAYBOOK.md §4b): only what the tool's own site says,
// copied from its pages, never from a review or a summary. Prices change
// often: re-check every quarter and before any edit, then bump COMPETITORS_CHECKED
// and the pages' updatedAt. Competitor pages go live only with the user's
// approval.

export const COMPETITORS_CHECKED = "2026-10-29";

export type Source = { label: string; href: string };

export type Competitor = {
  slug: string;
  name: string;
  url: string;
  /** One line: what the product is, in its own terms. */
  what: string;
  /** Entry price as the pricing page shows it; null when the page doesn't show a number. */
  startingPrice: { label: string; note: string } | null;
  freePlan: string;
  /** Platforms it posts to directly, as its own site lists them. Empty when the site doesn't say. */
  autoPost: string[];
  bestFor: string;
  watchOut: string;
  sources: Source[];
};

/* ── Revid ────────────────────────────────────────────────────────────── */

/**
 * Revid, from revid.ai/pricing (plan cards + the pricing FAQ) and the home
 * page, read 2026-10-29. Monthly prices; the FAQ gives the yearly ones.
 */
export const REVID = {
  name: "Revid",
  url: "https://www.revid.ai",
  pricingUrl: "https://www.revid.ai/pricing",
  plans: [
    { name: "Growth", monthly: 39, yearly: 32, credits: 2_000, note: "Shown as $99, discounted to $39 \"locked in forever\"" },
    { name: "Elite", monthly: 89, yearly: 74, credits: 5_000, note: "Offered to subscribers as an upgrade" },
    { name: "Ultra", monthly: 199, yearly: 166, credits: 12_000, note: "Scales to 200,000 credits for $2,799 a month" },
  ],
  /** Revid's own estimate for "a typical 30-second video with Pro moving images and a voiceover". */
  creditsPer30s: { low: 40, high: 80 },
  /** Revid's own estimate of what Growth's 2,000 credits make. */
  growthVideos: { low: 25, high: 50 },
  publishTo: ["TikTok", "Instagram", "YouTube", "X"],
  voiceLanguages: "70+",
  freeCredits: "New accounts get free credits to try it, with no card. The amount isn't stated.",
  rollover: "Plan credits reset each renewal. Top-up packs (1,000 credits for $49) don't expire.",
  features: [
    "Remix library of 3M+ viral videos",
    "Auto-Mode workers that make and post on a schedule (3 on Growth, 10 on Ultra)",
    "Watches 5 channels (Growth) or 50 (Ultra) for ideas",
    "API, MCP server and CLI on every plan",
    "Avatars, face swaps, podcasts, music videos",
    "Seedance 2.5 and other models, up to 4K",
    "Multi-minute videos from a prompt, link, PDF or audio file",
  ],
  sources: [
    { label: "Revid pricing page and pricing FAQ (checked Oct 29, 2026)", href: "https://www.revid.ai/pricing" },
    { label: "Revid home page (checked Oct 29, 2026)", href: "https://www.revid.ai" },
  ],
} as const;

/** Credits for one 30-second video at Revid's own estimate, as a range string. */
export const REVID_30S = `${REVID.creditsPer30s.low}–${REVID.creditsPer30s.high}`;

/* ── CreatVid (from the product code, never typed by hand) ───────────── */

const STARTER = STARTER_PLAN;
const TOP_PLAN = PUBLIC_BILLING_PLANS[PUBLIC_BILLING_PLANS.length - 1];

export const CREATVID = {
  name: "CreatVid",
  plans: PUBLIC_BILLING_PLANS.map((p) => ({ name: p.name, monthly: p.monthlyPrice, yearly: p.annualMonthlyPrice, credits: p.credits })),
  starter: STARTER,
  top: TOP_PLAN,
  /** 30-second faceless video, stock or animated images, voice + music + captions. */
  credits30: COST_30.stock,
  credits60: COST_60.stock,
  starterVideos30: Math.floor(STARTER.credits / COST_30.stock),
  starterVideos60: Math.floor(STARTER.credits / COST_60.stock),
  publishTo: ["YouTube", "TikTok"],
  voiceLanguages: NARRATION_LANGUAGE_COUNT_LABEL,
  lengths: "30, 60 or 90 seconds",
  aspects: "9:16, 16:9 or 1:1",
} as const;

/* ── Other tools on the alternatives page ────────────────────────────── */

export const OTHER_TOOLS: Competitor[] = [
  {
    slug: "autoshorts",
    name: "AutoShorts.ai",
    url: "https://autoshorts.ai",
    what: "Runs one faceless \"series\" per plan: you pick a topic and it makes and posts a video on a set schedule.",
    startingPrice: { label: "$19/month", note: "Starter posts 3 times a week; Daily ($39) posts once a day" },
    freePlan: "Listed, but marked \"temporarily paused\"",
    autoPost: ["TikTok", "YouTube", "Instagram"],
    bestFor: "One hands-off channel that should post on a fixed schedule with no review.",
    watchOut: "Each plan covers one series, so a second channel means a second plan.",
    sources: [{ label: "AutoShorts.ai home page and plans (checked Oct 29, 2026)", href: "https://autoshorts.ai" }],
  },
  {
    slug: "crayo",
    name: "Crayo",
    url: "https://crayo.ai",
    what: "Reddit story and fake text videos, AI clips and a long list of small editing tools, on web and iPhone.",
    startingPrice: { label: "$19/month", note: "Hobby: 250 workflow credits, 30 AI voiceover minutes" },
    freePlan: "No free plan listed; yearly billing saves up to 48%",
    autoPost: [],
    bestFor: "Reddit story and fake text formats, with an iPhone app for editing on the go.",
    watchOut: "Its pricing page doesn't list direct posting, and voiceover minutes are capped per plan.",
    sources: [
      { label: "Crayo pricing (checked Oct 29, 2026)", href: "https://crayo.ai/pricing" },
      { label: "Crayo home page (checked Oct 29, 2026)", href: "https://crayo.ai" },
    ],
  },
  {
    slug: "invideo",
    name: "InVideo AI",
    url: "https://invideo.io",
    what: "An AI video editor with an agent that assembles longer videos from stock footage and AI generations, with team seats.",
    startingPrice: { label: "$9/month per seat", note: "Basic, billed monthly: 190 credits" },
    freePlan: "No free plan shown on the pricing page",
    autoPost: [],
    bestFor: "Longer, edited videos with stock footage, and teams that share one workspace.",
    watchOut: "Credits are spent across many models, so the number of finished Shorts per month is hard to predict.",
    sources: [{ label: "InVideo pricing (checked Oct 29, 2026)", href: "https://invideo.io/pricing" }],
  },
  {
    slug: "faceless-video",
    name: "Faceless.video",
    url: "https://faceless.video",
    what: "Makes faceless reels from a content source and posts them on a schedule, one connected account per series.",
    startingPrice: null,
    freePlan: "Not stated on the home page",
    autoPost: ["TikTok", "Instagram", "YouTube"],
    bestFor: "Autopilot posting where you only review drafts, or get them by email to post yourself.",
    watchOut: "Each subscription (series) posts to one account; prices are on a separate page.",
    sources: [{ label: "Faceless.video home page (checked Oct 29, 2026)", href: "https://faceless.video" }],
  },
  {
    slug: "fliki",
    name: "Fliki",
    url: "https://fliki.ai",
    what: "Turns scripts, blog posts and slides into voiced videos with stock media, with a large voice library.",
    startingPrice: null,
    freePlan: "Free forever: 3 credits a month, 720p with a Fliki watermark",
    autoPost: [],
    bestFor: "Voice-led explainers in many languages, and trying the tool before paying.",
    watchOut: "The free plan is watermarked at 720p; paid prices aren't shown on the pricing page.",
    sources: [{ label: "Fliki pricing (checked Oct 29, 2026)", href: "https://fliki.ai/pricing" }],
  },
];

export function otherTool(slug: string): Competitor {
  const tool = OTHER_TOOLS.find((t) => t.slug === slug);
  if (!tool) throw new Error(`Unknown tool: ${slug}`);
  return tool;
}

/** "$29/month" */
export function usdPerMonth(usd: number): string {
  return `$${n(usd)}/month`;
}
