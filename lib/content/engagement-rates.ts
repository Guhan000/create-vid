// Engagement-rate benchmarks and math for the engagement rate calculator
// (/tools/engagement-rate-calculator) and "What Is a Good Engagement Rate?"
// (/blog/good-engagement-rate). The calculator, the post's charts and both
// motion graphics read from here, so a number is only ever typed once.
//
// Every figure is copied from the study's own page, not from a summary of it.
// Summaries mix up the denominators: one widely shared roundup calls Buffer's
// medians "by followers"; Buffer's methodology says engagements ÷ reach.
// Checked 2026-10-23:
// - Socialinsider, "2026 TikTok Benchmarks", published 2026-04-22: 40.7M
//   videos from 257,010 brand accounts, (likes + comments + shares + saves)
//   ÷ views, averaged per video. 4.20% for 2025 (labelled 2026 on the page),
//   3.85% for the first half of 2026. Tier table by follower count.
// - Socialinsider, "TikTok vs. Reels vs. Shorts", published 2026-08-05,
//   updated 2026-10-21: 35.6M TikToks, 36.7M Reels, 7.5M Shorts from brands
//   with 1K–1M followers, Jan 2025 – Jun 2026, by followers. TikTok counts
//   likes + comments + shares; Reels and Shorts count likes + comments.
// - Dash Social, "2026 Social Media Benchmark Report" (Issue 1, all
//   industries): brands with 1K+ followers (1,361 TikTok, 3,363 Instagram,
//   616 YouTube), Jul 1 – Dec 31 2025, averages. TikTok engagements = likes +
//   comments + shares; Instagram by views = likes + comments + saves + shares.
//   YouTube is reported as interactions per video, with no rate.
// - Buffer, "The State of Social Media Engagement in 2026", published
//   2026-03-05: medians, engagements ÷ reach. The Reels figure comes from its
//   Instagram format analysis, Jan 2022 – Oct 2024. Reply lift: fixed-effects,
//   ~2M posts from 220,000+ accounts.
// - CreatorDB, "YouTube view-count change", published 2026-08-18: 1,466,581
//   channels with 1,000+ subscribers, (likes + comments) ÷ public views,
//   averaged over each channel's 20 latest uploads per format, then the median.
// - Rival IQ (now part of Quid), "2026 Social Media Industry Benchmark
//   Report", published 2026-03-05: 150 random companies per industry, total
//   interactions ÷ followers, all-industry medians, all post types.
// Re-check when a study is republished and bump RATES_CHECKED + updatedAt.

export const RATES_CHECKED = "2026-10-23";

export type EngagementPlatformId = "tiktok" | "instagram" | "youtube";
export type Basis = "views" | "reach" | "followers";
export type Interaction = "likes" | "comments" | "shares" | "saves";

export const INTERACTIONS: { id: Interaction; label: string; one: string }[] = [
  { id: "likes", label: "Likes", one: "like" },
  { id: "comments", label: "Comments", one: "comment" },
  { id: "shares", label: "Shares", one: "share" },
  { id: "saves", label: "Saves", one: "save" },
];
const ALL: Interaction[] = ["likes", "comments", "shares", "saves"];

export type EngagementPlatform = {
  id: EngagementPlatformId;
  name: string;
  /** Interactions the calculator asks for. No Shorts benchmark counts saves, so YouTube skips them. */
  interactions: Interaction[];
  /** What the app calls the people who follow you. */
  audience: "followers" | "subscribers";
  /** Where the per-video numbers are. */
  where: string[];
  /** What the app calls unique accounts reached, if it shows them. */
  reachName: string;
  viewsNote: string;
};

export const ENGAGEMENT_PLATFORMS: EngagementPlatform[] = [
  {
    id: "tiktok",
    name: "TikTok",
    interactions: ALL,
    audience: "followers",
    where: ["TikTok Studio", "Posts", "Your video", "Overview"],
    reachName: "viewers",
    viewsNote: "Views, likes, comments, shares and saves are all on the video's overview. The Viewers tab shows how many unique people watched.",
  },
  {
    id: "instagram",
    name: "Instagram Reels",
    interactions: ALL,
    audience: "followers",
    where: ["Your Reel", "View insights"],
    reachName: "accounts reached",
    viewsNote: "Insights shows views, accounts reached and every interaction. Mosseri's advice is to read likes and sends (shares) per reach.",
  },
  {
    id: "youtube",
    name: "YouTube Shorts",
    interactions: ["likes", "comments", "shares"],
    audience: "subscribers",
    where: ["YouTube Studio", "Content", "Shorts", "Analytics"],
    reachName: "unique viewers",
    viewsNote: "Use the public view count, not engaged views. Shares are in the Short's analytics under Advanced mode. Saves aren't part of any Shorts benchmark, so they're left out.",
  },
];

export const ENGAGEMENT_PLATFORM_BY_ID = Object.fromEntries(ENGAGEMENT_PLATFORMS.map((p) => [p.id, p])) as Record<EngagementPlatformId, EngagementPlatform>;

export const BASES: { id: Basis; label: string; formula: string; use: string }[] = [
  {
    id: "views",
    label: "By views",
    formula: "interactions ÷ views × 100",
    use: "Judging one video. On short-form many viewers don't follow you, so views are the honest denominator.",
  },
  {
    id: "reach",
    label: "By reach",
    formula: "interactions ÷ unique accounts reached × 100",
    use: "Instagram, where Insights is built around reach. Replays don't inflate it the way they inflate views.",
  },
  {
    id: "followers",
    label: "By followers",
    formula: "interactions ÷ followers × 100",
    use: "Sponsorships. It's the number most brands work out from your public profile, and the one most studies of brand accounts report.",
  },
];

export type StudyId = "socialinsiderTiktok" | "socialinsiderShortForm" | "dash" | "buffer" | "creatordb" | "rivaliq";

export type EngagementStudy = {
  name: string;
  title: string;
  published: string;
  /** Whose accounts and how many, as the study states it. */
  sample: string;
  url: string;
};

export const ENGAGEMENT_STUDIES: Record<StudyId, EngagementStudy> = {
  socialinsiderTiktok: {
    name: "Socialinsider",
    title: "2026 TikTok Benchmarks",
    published: "Apr 2026",
    sample: "40.7M videos from 257,010 brand accounts",
    url: "https://www.socialinsider.io/blog/tiktok-engagement-rate-study/",
  },
  socialinsiderShortForm: {
    name: "Socialinsider",
    title: "TikTok vs. Reels vs. Shorts",
    published: "Aug 2026, updated Oct 2026",
    sample: "79.8M videos from brands with 1K–1M followers",
    url: "https://www.socialinsider.io/blog/tiktok-vs-reels-vs-shorts/",
  },
  dash: {
    name: "Dash Social",
    title: "2026 Social Media Benchmark Report",
    published: "2026",
    sample: "1,361 TikTok and 3,363 Instagram brand accounts with 1K+ followers",
    url: "https://pages.dashsocial.com/hubfs/social-media-benchmark/2026/H1/all-industries.pdf",
  },
  buffer: {
    name: "Buffer",
    title: "The State of Social Media Engagement in 2026",
    published: "Mar 2026",
    sample: "Posts published through Buffer by creators and small businesses",
    url: "https://buffer.com/resources/state-of-social-media-engagement-2026/",
  },
  creatordb: {
    name: "CreatorDB",
    title: "YouTube view-count change",
    published: "Aug 2026",
    sample: "1,466,581 YouTube channels with 1,000+ subscribers",
    url: "https://creatordb.app/research/youtube-view-count-change/",
  },
  rivaliq: {
    name: "Rival IQ",
    title: "2026 Social Media Industry Benchmark Report",
    published: "Mar 2026",
    sample: "150 randomly picked companies in each industry",
    url: "https://www.quid.com/knowledge-hub/resource-library/blog/2026-social-media-industry-benchmark-report",
  },
};

export type FollowerTier = { min: number; max: number; label: string; value: number };

export type Benchmark = {
  id: string;
  platform: EngagementPlatformId;
  basis: Basis;
  study: StudyId;
  /** Percent, as published. */
  value: number;
  stat: "average" | "median";
  /** The interactions the study added up. The calculator compares like for like. */
  counts: Interaction[];
  period: string;
  note?: string;
  /** Same metric split by account size, where the study publishes it. */
  tiers?: FollowerTier[];
};

export const BENCHMARKS: Benchmark[] = [
  {
    id: "tt-views-si",
    platform: "tiktok",
    basis: "views",
    study: "socialinsiderTiktok",
    value: 4.2,
    stat: "average",
    counts: ALL,
    period: "2025",
    note: "3.85% in the first half of 2026.",
    tiers: [
      { min: 1_000, max: 5_000, label: "1K–5K", value: 4.4 },
      { min: 5_000, max: 10_000, label: "5K–10K", value: 4.0 },
      { min: 10_000, max: 50_000, label: "10K–50K", value: 3.9 },
      { min: 50_000, max: 100_000, label: "50K–100K", value: 3.75 },
      { min: 100_000, max: 1_000_000, label: "100K–1M", value: 3.95 },
    ],
  },
  { id: "tt-views-dash", platform: "tiktok", basis: "views", study: "dash", value: 3.4, stat: "average", counts: ["likes", "comments", "shares"], period: "Jul–Dec 2025" },
  { id: "tt-reach-dash", platform: "tiktok", basis: "reach", study: "dash", value: 4.4, stat: "average", counts: ["likes", "comments", "shares"], period: "Jul–Dec 2025" },
  { id: "tt-followers-si", platform: "tiktok", basis: "followers", study: "socialinsiderShortForm", value: 2.6, stat: "average", counts: ["likes", "comments", "shares"], period: "2026" },
  { id: "tt-followers-riq", platform: "tiktok", basis: "followers", study: "rivaliq", value: 2.01, stat: "median", counts: ALL, period: "2025" },
  { id: "ig-views-dash", platform: "instagram", basis: "views", study: "dash", value: 2.7, stat: "average", counts: ALL, period: "Jul–Dec 2025" },
  { id: "ig-reach-buffer", platform: "instagram", basis: "reach", study: "buffer", value: 3.31, stat: "median", counts: ALL, period: "Jan 2022 – Oct 2024", note: "Carousels: 6.90%. Reels reach more people and earn a lower rate." },
  { id: "ig-followers-si", platform: "instagram", basis: "followers", study: "socialinsiderShortForm", value: 0.45, stat: "average", counts: ["likes", "comments"], period: "2026" },
  { id: "ig-followers-riq", platform: "instagram", basis: "followers", study: "rivaliq", value: 0.3, stat: "median", counts: ALL, period: "2025", note: "All Instagram post types, not only Reels." },
  { id: "yt-views-cdb", platform: "youtube", basis: "views", study: "creatordb", value: 2.59, stat: "median", counts: ["likes", "comments"], period: "To Aug 2026", note: "Long videos: 3.67% on the same measure." },
  { id: "yt-followers-si", platform: "youtube", basis: "followers", study: "socialinsiderShortForm", value: 0.3, stat: "average", counts: ["likes", "comments"], period: "2026" },
  { id: "yt-followers-riq", platform: "youtube", basis: "followers", study: "rivaliq", value: 0.21, stat: "median", counts: ALL, period: "2025", note: "All YouTube videos, not only Shorts." },
];

export function benchmarksFor(platform: EngagementPlatformId, basis?: Basis): Benchmark[] {
  return BENCHMARKS.filter((b) => b.platform === platform && (!basis || b.basis === basis));
}

/** The tier a follower count falls in, if the benchmark has tiers and the count is inside them. */
export function tierFor(b: Benchmark, followers: number): FollowerTier | undefined {
  return b.tiers?.find((t) => followers >= t.min && followers < t.max);
}

/* ── Account-size data for the post (same studies, split by size) ───── */

/** Dash Social, Instagram, all formats: the same accounts on two denominators. */
export const INSTAGRAM_SIZE_SPLIT: { label: string; views: number; followers: number }[] = [
  { label: "Under 190K", views: 2.0, followers: 0.5 },
  { label: "190K–1.1M", views: 1.8, followers: 0.4 },
  { label: "1.1M+", views: 1.9, followers: 0.3 },
];

/** Dash Social, TikTok, by views: big brands score highest, not lowest. */
export const TIKTOK_SIZE_SPLIT: { label: string; views: number }[] = [
  { label: "Under 40K", views: 2.9 },
  { label: "40K–230K", views: 2.7 },
  { label: "230K+", views: 4.0 },
];

/**
 * Instagram formats on two denominators: Dash Social by views (Jul – Dec
 * 2025) and Buffer by reach (Jan 2022 – Oct 2024). The ranking flips.
 */
export const INSTAGRAM_FORMATS: { format: string; byViews: number; byReach: number }[] = [
  { format: "Reels", byViews: 2.7, byReach: 3.31 },
  { format: "Carousels", byViews: 1.4, byReach: 6.9 },
  { format: "Single images", byViews: 1.3, byReach: 4.44 },
];

/**
 * CreatorDB, Shorts against long videos, (likes + comments) ÷ public views.
 * Within the same channel, a Short's rate is ~78% of its long videos', likes
 * per view are at parity (98%) and comments per view are 31%.
 */
export const SHORTS_VS_LONG = { shorts: 2.59, long: 3.67, sameChannelPct: 78, likesPct: 98, commentsPct: 31 };

/** Buffer: lift in engagement on posts where the account replied to comments, against the same account's other posts. */
export const REPLY_LIFT: { platform: string; lift: number }[] = [
  { platform: "Threads", lift: 42 },
  { platform: "LinkedIn", lift: 30 },
  { platform: "Instagram", lift: 21 },
  { platform: "Facebook", lift: 9.5 },
  { platform: "X", lift: 8 },
];

/* ── Math ────────────────────────────────────────────────────────────── */

export type Counts = Record<Interaction, number>;

export function sumCounts(counts: Counts, which: Interaction[] = ALL): number {
  return which.reduce((s, k) => s + (Number.isFinite(counts[k]) ? counts[k] : 0), 0);
}

/** Percent, or null when the denominator is missing. */
export function engagementRate(interactions: number, denominator: number): number | null {
  return denominator > 0 ? (interactions / denominator) * 100 : null;
}

export type Verdict = { id: "well-below" | "below" | "typical" | "above" | "well-above"; label: string };

/**
 * Our reading of a rate against a published figure: a ratio, not a grade the
 * studies give. "Typical" is within -15% / +20% of it.
 */
export function verdictFor(ratio: number): Verdict {
  if (ratio < 0.5) return { id: "well-below", label: "Well below" };
  if (ratio < 0.85) return { id: "below", label: "Below" };
  if (ratio <= 1.2) return { id: "typical", label: "About typical" };
  if (ratio <= 2) return { id: "above", label: "Above" };
  return { id: "well-above", label: "Well above" };
}

export function formatRate(pct: number | null): string {
  if (pct === null || !Number.isFinite(pct)) return "–";
  if (pct >= 100) return `${Math.round(pct).toLocaleString("en-US")}%`;
  if (pct >= 10) return `${pct.toFixed(1)}%`;
  return `${pct.toFixed(2)}%`;
}

/** Published values keep the precision they were published with (3.4% stays 3.4%, 4.20% stays 4.20%). */
export function formatPublished(b: Pick<Benchmark, "value" | "study">): string {
  return b.study === "dash" ? `${b.value.toFixed(1)}%` : `${b.value.toFixed(2)}%`;
}

export function countsLabel(which: Interaction[]): string {
  if (which.length === ALL.length) return "likes, comments, shares and saves";
  const names = which.map((w) => INTERACTIONS.find((i) => i.id === w)!.label.toLowerCase());
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/* ── The worked example (calculator defaults, the post, both graphics) ─ */

export const EXAMPLE = {
  platform: "tiktok" as EngagementPlatformId,
  views: 20_000,
  reach: 16_000,
  followers: 4_800,
  counts: { likes: 820, comments: 34, shares: 61, saves: 85 } satisfies Counts,
  /** Same video, if it had been posted by a big account. */
  bigFollowers: 250_000,
};
