import type { Sample } from "./landing-samples";
import { SHOWCASE } from "./showcase-samples";

/*
 * Results shown on the landing: the hero's chips, the "Posted. Watched.
 * Paid." ticker and wall, and the strip above pricing.
 *
 * EVERY ENTRY BELOW IS SAMPLE DATA. Replace each one with a real result
 * (your own test channel, or a creator who agreed to be featured), add the
 * link to the live post as `href`, swap in its footage (`sample`), then set
 * `verified: true`.
 *
 * Unverified entries render in development only. A production build hides
 * them, and a section with nothing verified hides itself, so sample numbers
 * can never reach the live site by accident. To preview samples on a deployed
 * build, set NEXT_PUBLIC_SHOW_SAMPLE_RESULTS=1 for that build.
 */

export const SHOW_SAMPLE_RESULTS =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SHOW_SAMPLE_RESULTS === "1";

export function visible<T extends { verified: boolean }>(items: readonly T[]): T[] {
  return items.filter((item) => item.verified || SHOW_SAMPLE_RESULTS);
}

export type Platform = "tiktok" | "youtube" | "instagram" | "store";

type Base = {
  id: string;
  /** True only once the numbers are real and the post can be linked. */
  verified: boolean;
  /** Link to the live post or public proof. Cards with a link open it in a new tab. */
  href?: string;
};

export type VideoResult = Base & {
  kind: "video";
  platform: Platform;
  /** Where it was posted, shown on the video ("TikTok", "Shorts", "Reels"). */
  placement: string;
  value: string;
  unit: string;
  niche: string;
  mode: string;
  when?: string;
  /** Optional conversion line under the number, e.g. clicks → orders. */
  flow?: { from: string; to: string };
  sample: Sample;
  shape: "portrait" | "square";
};

export type MonetizedResult = Base & {
  kind: "monetized";
  platform: Platform;
  label: string;
  value: string;
  caption: string;
  checks: { label: string; done: boolean }[];
};

export type FunnelResult = Base & {
  kind: "funnel";
  platform: Platform;
  label: string;
  value: string;
  caption: string;
  /** `pct` is the bar width relative to the first step (100). */
  steps: { label: string; value: string; pct: number }[];
};

export type GrowthResult = Base & {
  kind: "growth";
  platform: Platform;
  label: string;
  value: string;
  caption: string;
  /** Follower counts over time, oldest first; drawn as a sparkline. */
  points: number[];
};

export type InboxResult = Base & {
  kind: "inbox";
  platform: Platform;
  label: string;
  from: string;
  time: string;
  subject: string;
  preview: string;
  caption: string;
};

export type Result = VideoResult | MonetizedResult | FunnelResult | GrowthResult | InboxResult;

/** Wall order. CSS columns fill top to bottom, so mixing kinds here keeps each column varied. */
export const RESULTS: readonly Result[] = [
  {
    kind: "video",
    id: "history-tiktok",
    verified: false,
    platform: "tiktok",
    placement: "TikTok",
    value: "2.4M",
    unit: "views",
    niche: "History stories",
    mode: "AI Scenes",
    when: "6 days",
    sample: SHOWCASE.results.history,
    shape: "portrait",
  },
  {
    kind: "monetized",
    id: "ypp-41-days",
    verified: false,
    platform: "youtube",
    label: "YouTube Partner Program",
    value: "41 days",
    caption: "From first upload to monetized",
    checks: [
      { label: "1,000 subscribers", done: true },
      { label: "10M Shorts views in 90 days", done: true },
    ],
  },
  {
    kind: "video",
    id: "skincare-reels",
    verified: false,
    platform: "instagram",
    placement: "Reels",
    value: "870K",
    unit: "views",
    niche: "Skincare ad",
    mode: "UGC",
    flow: { from: "1,920 clicks", to: "214 orders" },
    sample: SHOWCASE.results.skincare,
    shape: "square",
  },
  {
    kind: "funnel",
    id: "ugc-funnel",
    verified: false,
    platform: "store",
    label: "Views into buyers",
    value: "$14,580",
    caption: "From 3 UGC ads in 30 days",
    steps: [
      { label: "Views", value: "312K", pct: 100 },
      { label: "Link clicks", value: "7.4K", pct: 46 },
      { label: "Orders", value: "486", pct: 18 },
    ],
  },
  {
    kind: "video",
    id: "reddit-shorts",
    verified: false,
    platform: "youtube",
    placement: "Shorts",
    value: "1.1M",
    unit: "views",
    niche: "Reddit stories",
    mode: "Gameplay",
    when: "12 days",
    sample: SHOWCASE.results.gameplay,
    shape: "portrait",
  },
  {
    kind: "growth",
    id: "new-channel-30d",
    verified: false,
    platform: "tiktok",
    label: "First 30 days",
    value: "0 → 18.2K",
    caption: "Followers on a new channel, posting one video a day on autopilot",
    points: [0, 120, 410, 900, 1500, 2600, 3900, 5600, 8100, 11400, 14700, 18200],
  },
  {
    kind: "video",
    id: "kids-explainer",
    verified: false,
    platform: "tiktok",
    placement: "TikTok",
    value: "640K",
    unit: "views",
    niche: "Kids explainers",
    mode: "3D Character",
    sample: SHOWCASE.results.kids,
    shape: "square",
  },
  {
    kind: "inbox",
    id: "brand-deal",
    verified: false,
    platform: "store",
    label: "Inbox",
    from: "partnerships@brand",
    time: "9:41",
    subject: "Paid collab: 3 videos, $1,200",
    preview: "Loved your channel’s stories. Can we talk rates?",
    caption: "First brand deal after 22 videos",
  },
  {
    kind: "video",
    id: "halloween-film",
    verified: false,
    platform: "youtube",
    placement: "Shorts",
    value: "3.2M",
    unit: "views",
    niche: "Halloween sketch",
    mode: "AI Film",
    when: "3 days",
    sample: SHOWCASE.results.film,
    shape: "portrait",
  },
  {
    kind: "video",
    id: "noir-clip",
    verified: false,
    platform: "instagram",
    placement: "Reels",
    value: "505K",
    unit: "views",
    niche: "Trend hook",
    mode: "AI Clip",
    sample: SHOWCASE.results.aiClip,
    shape: "square",
  },
];

/** Running wins in the ticker above the wall. The value is shown bold. */
export type TickerItem = { id: string; verified: boolean; platform: Platform; lead?: string; value: string; tail?: string };

export const TICKER: readonly TickerItem[] = [
  { id: "t1", verified: false, platform: "tiktok", value: "+12,480", tail: "views in the last hour" },
  { id: "t2", verified: false, platform: "youtube", lead: "Channel", value: "monetized", tail: "· History Shorts" },
  { id: "t3", verified: false, platform: "store", lead: "Order", value: "#1042 · $49", tail: "from a UGC ad" },
  { id: "t4", verified: false, platform: "instagram", lead: "Reel passed", value: "500K", tail: "views" },
  { id: "t5", verified: false, platform: "youtube", value: "+3,140", tail: "subscribers this week" },
  { id: "t6", verified: false, platform: "store", lead: "Brand deal:", value: "$1,200", tail: "for 3 videos" },
  { id: "t7", verified: false, platform: "tiktok", lead: "Gameplay story hit", value: "1.1M", tail: "views" },
];

/** The result chip shown on the hero carousel's center phone, keyed by slide id (HeroCarousel.tsx). */
export type HeroChip = {
  verified: boolean;
  platform: Platform;
  value: number;
  /** Compact (2.4M) or full (3,140) number. */
  compact: boolean;
  prefix?: string;
  unit: string;
  trend?: boolean;
};

export const HERO_CHIPS: Readonly<Record<string, HeroChip>> = {
  "ai-scenes": { verified: false, platform: "tiktok", value: 2_400_000, compact: true, unit: "views", trend: true },
  ugc: { verified: false, platform: "store", value: 214, compact: false, unit: "orders" },
  "3d-character": { verified: false, platform: "tiktok", value: 412_000, compact: true, unit: "views" },
  "ai-film": { verified: false, platform: "youtube", value: 3_200_000, compact: true, unit: "views", trend: true },
  "ai-clip": { verified: false, platform: "instagram", value: 505_000, compact: true, unit: "views" },
  stock: { verified: false, platform: "youtube", value: 3_140, compact: false, prefix: "+", unit: "subs" },
  moving: { verified: false, platform: "tiktok", value: 870_000, compact: true, unit: "views" },
};

/** Result ids repeated in the slim strip above pricing. */
export const STRIP_IDS = ["halloween-film", "ugc-funnel", "ypp-41-days"] as const;
