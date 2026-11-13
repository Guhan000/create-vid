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

export const COMPETITORS_CHECKED = "2026-11-10";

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
 * page, read 2026-10-29 and re-checked 2026-11-10 (unchanged except the new Hobby
 * card). Monthly prices; the FAQ gives the yearly ones.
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
  /** Added 2026-11-10: a "Hobby" card at the same $39, for "occasional, hands-on creation",
   *  with no credit count, publishing or API bullet on the card. Growth stays the reference plan. */
  hobby: { name: "Hobby", monthly: 39 },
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
    { label: "Revid pricing page and pricing FAQ (checked Nov 10, 2026)", href: "https://www.revid.ai/pricing" },
    { label: "Revid home page (checked Nov 10, 2026)", href: "https://www.revid.ai" },
  ],
} as const;

/** Credits for one 30-second video at Revid's own estimate, as a range string. */
export const REVID_30S = `${REVID.creditsPer30s.low}–${REVID.creditsPer30s.high}`;

/* ── Crayo ────────────────────────────────────────────────────────────── */

/**
 * Crayo, from crayo.ai/pricing, the home page, /features, /features/reddit-story,
 * /features/fake-texts and /ios, read 2026-11-10. The per-month prices on the
 * pricing page are the quarterly term: every "Choose" link carries
 * term=quarterly and each card says "Billed $57 every 3 months" for $19.
 * Never call $19 a monthly-billing price.
 */
export const CRAYO = {
  name: "Crayo",
  url: "https://crayo.ai",
  pricingUrl: "https://crayo.ai/pricing",
  checkedAt: "2026-11-10",
  plans: [
    { name: "Hobby", perMonth: 19, billedQuarterly: 57, workflowCredits: 250, voiceoverMinutes: 30, aiImages: 100, exportHours: 2 },
    { name: "Clipper", perMonth: 39, billedQuarterly: 117, workflowCredits: 1_000, voiceoverMinutes: 120, aiImages: 300, exportHours: 10 },
    { name: "Pro", perMonth: 79, billedQuarterly: 237, workflowCredits: 3_000, voiceoverMinutes: 180, aiImages: 500, exportHours: 30 },
  ],
  /** "Crayo charges one workflow credit per finished video." */
  creditPerVideo: 1,
  voices: "100+",
  languages: "\"Most languages\": you provide the text in the language you want",
  publishTo: [] as string[],
  refunds: "No refunds (its pricing FAQ)",
  rollover: "Monthly credits refill and don't roll over; one-time top-ups are separate.",
  features: [
    "Reddit Story: a pasted or written story turned into a narrated, captioned video",
    "Fake Text Chat videos",
    "AutoClip and Find Viral Moments for clipping long uploads",
    "Gameplay or stock backgrounds (no games named on its pages)",
    "AI images, voice changer, face swap and a browser video editor",
    "Twelve free browser tools with no account",
    "iPhone and iPad app; no Android app yet",
  ],
  sources: [
    { label: "Crayo pricing page and pricing FAQ (checked Nov 10, 2026)", href: "https://crayo.ai/pricing" },
    { label: "Crayo Reddit Story feature page (checked Nov 10, 2026)", href: "https://crayo.ai/features/reddit-story" },
    { label: "Crayo features page (checked Nov 10, 2026)", href: "https://crayo.ai/features" },
    { label: "Crayo iPhone app page (checked Nov 10, 2026)", href: "https://crayo.ai/ios" },
  ],
} as const;

/* ── CreatVid (from the product code, never typed by hand) ───────────── */

/** "A, B and C": the list style every CreatVid page uses (no Oxford comma). */
export function andList(items: readonly string[], conjunction: "and" | "or" = "and"): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${conjunction} ${items[items.length - 1]}`;
}

/** "A, B or C". */
export function orList(items: readonly string[]): string {
  return andList(items, "or");
}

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
  /** 60-second gameplay story: narration, captions, music over a licensed clip. */
  gameplay60: COST_60.gameplay,
  starterGameplay60: Math.floor(STARTER.credits / COST_60.gameplay),
  gameplay30: COST_30.gameplay,
  starterGameplay30: Math.floor(STARTER.credits / COST_30.gameplay),
  /** Mirror of GAMEPLAY_GAMES in lib/gameplay/catalog.ts (5 clips each), which can't be
   *  imported here: it uses the "@/" alias the blog Remotion bundle lacks. Update both. */
  games: ["Minecraft", "Subway Surfer", "Temple Run", "GTA 5", "Steep Surfing"],
  gameplayClips: 25,
  /** Platforms CreatVid auto-posts to for every user. Mirrors VISIBLE_PLATFORMS in
   *  app/dashboard/schedule-post/components/schedule-ui.tsx (X stays off). Update both. */
  publishTo: ["YouTube", "TikTok", "Instagram", "Facebook", "Threads"],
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
    sources: [{ label: "AutoShorts.ai home page and plans (checked Nov 10, 2026)", href: "https://autoshorts.ai" }],
  },
  {
    slug: "crayo",
    name: "Crayo",
    url: "https://crayo.ai",
    what: "Reddit story and fake text videos, AI clips and a long list of small editing tools, on web and iPhone.",
    startingPrice: { label: "$19/month", note: "Hobby, billed quarterly ($57 every 3 months): 250 workflow credits, 30 AI voiceover minutes" },
    freePlan: "No free plan listed; yearly billing saves up to 48%",
    autoPost: [],
    bestFor: "Reddit story and fake text formats, with an iPhone app for editing on the go.",
    watchOut: "Its pages don't list direct posting, and voiceover minutes are capped per plan.",
    sources: [
      { label: "Crayo pricing (checked Nov 10, 2026)", href: "https://crayo.ai/pricing" },
      { label: "Crayo home page (checked Nov 10, 2026)", href: "https://crayo.ai" },
    ],
  },
  {
    slug: "invideo",
    name: "InVideo AI",
    url: "https://invideo.io",
    what: "An AI video editor with an agent that assembles longer videos from stock footage and AI generations, with team seats.",
    startingPrice: { label: "$4/month per seat", note: "Basic, billed yearly (shown as 50% off $9): 190 credits a seat; no monthly price shown" },
    freePlan: "No free plan shown on the pricing page",
    autoPost: [],
    bestFor: "Longer, edited videos with stock footage, and teams that share one workspace.",
    watchOut: "Credits are spent across many models, so the number of finished Shorts per month is hard to predict.",
    sources: [{ label: "InVideo pricing (checked Nov 10, 2026)", href: "https://invideo.io/pricing" }],
  },
  {
    slug: "faceless-video",
    name: "Faceless.video",
    url: "https://faceless.video",
    what: "Makes faceless reels from a content source and posts them on a schedule, one connected account per series.",
    startingPrice: { label: "$20/month", note: "Starter: 30 credits, up to 15 videos a month, 1 social account" },
    freePlan: "No free plan listed: you customize a video, then pick a paid plan to generate it",
    autoPost: ["TikTok", "Instagram", "YouTube"],
    bestFor: "Autopilot posting where you only review drafts, or get them by email to post yourself.",
    watchOut: "Each subscription (series) posts to one account, and Starter connects only one.",
    sources: [
      { label: "Faceless.video home page (checked Nov 10, 2026)", href: "https://faceless.video" },
      { label: "Faceless.video pricing (checked Nov 10, 2026)", href: "https://faceless.video/pricing" },
    ],
  },
  {
    slug: "fliki",
    name: "Fliki",
    url: "https://fliki.ai",
    what: "Turns scripts, blog posts and slides into voiced videos with stock media, with a large voice library.",
    startingPrice: null,
    freePlan: "Free forever: 3 credits a month, 720p with a Fliki watermark",
    // Its pricing table has a "YouTube publishing" row, marked not included on Free.
    autoPost: ["YouTube (paid plans)"],
    bestFor: "Voice-led explainers in many languages, and trying the tool before paying.",
    watchOut: "The free plan is watermarked at 720p; paid prices aren't shown on the pricing page.",
    sources: [{ label: "Fliki pricing (checked Nov 10, 2026)", href: "https://fliki.ai/pricing" }],
  },
  {
    slug: "revid",
    name: "Revid",
    url: "https://www.revid.ai",
    what: "A toolkit of 100+ AI video tools, including Subway Surfers, Minecraft parkour and Temple Run story generators, that publishes to four apps.",
    startingPrice: { label: "$39/month", note: "Growth: 2,000 credits, shown as a discount from $99" },
    freePlan: "No free plan; new accounts get free credits with no card (amount not stated)",
    autoPost: ["TikTok", "Instagram", "YouTube", "X"],
    bestFor: "Creators who want many video types in one subscription, posted to X as well.",
    watchOut: "Each render's credit cost is an estimate that depends on the visuals you pick.",
    sources: [
      { label: "Revid tools page (checked Nov 10, 2026)", href: "https://www.revid.ai/tools" },
      { label: "Revid pricing (checked Nov 10, 2026)", href: "https://www.revid.ai/pricing" },
    ],
  },
  {
    slug: "capcut",
    name: "CapCut",
    url: "https://www.capcut.com",
    what: "A general video editor: you bring the story and the gameplay footage, then add its text to speech and auto captions by hand.",
    startingPrice: { label: "Free tools", note: "Text to speech and AI captions are free on CapCut Web; the Pro price isn't on its pricing page" },
    freePlan: "Free text to speech (200+ voices) and free AI captions on CapCut Web",
    autoPost: [],
    bestFor: "Editing every Reddit story by hand at no cost, if you already have gameplay footage you're allowed to use.",
    watchOut: "Nothing is automated: you write, time and caption each video yourself.",
    sources: [
      { label: "CapCut text to speech (checked Nov 10, 2026)", href: "https://www.capcut.com/tools/text-to-speech" },
      { label: "CapCut AI caption generator (checked Nov 10, 2026)", href: "https://www.capcut.com/tools/ai-caption-generator" },
    ],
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
