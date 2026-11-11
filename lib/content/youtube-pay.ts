// Numbers behind the YouTube Money Calculator (/tools/youtube-money-calculator):
// long-form ad pay by niche, audience country and season, plus the Partner
// Program bars. Shorts live in ./shorts-pay.ts (the Shorts calculator); this
// file is long videos only.
//
// YouTube doesn't publish RPMs. The niche ranges are creator-reported US
// figures, the country factors and seasons come from a second compiled
// source, and the real-channel medians from AIR Media-Tech's study of 300
// monetized channels. The YPP bars come from YouTube Help as reported by
// Tubefilter. Re-check all of it when updating RATES_CHECKED, and bump the
// tool's updatedAt when a number changes.

import type { Rpm } from "./shorts-pay";

export const RATES_CHECKED = "2026-11-11";

/** Creators keep 55% of net ad revenue from long-form watch-page ads (45% on Shorts). */
export const LONG_FORM_SHARE = 0.55;

/** Mid-roll ad breaks are only available on videos 8 minutes or longer. */
export const MIDROLL_MIN_MINUTES = 8;

export type NicheId =
  | "finance"
  | "legal"
  | "business"
  | "tech"
  | "health"
  | "education"
  | "diy"
  | "food"
  | "travel"
  | "lifestyle"
  | "gaming"
  | "entertainment"
  | "music";

export type Niche = {
  id: NicheId;
  label: string;
  /** Creator-reported RPM for US viewers, USD per 1,000 long-form views (Fluxnote, Jun 2026). */
  us: { low: number; high: number };
  /** Median RPM across all countries from AIR Media-Tech's 300-channel study, when it has the category. */
  median?: { value: number; category: string; fewChannels?: boolean };
};

export const NICHES: Niche[] = [
  { id: "finance", label: "Personal finance & investing", us: { low: 20, high: 40 }, median: { value: 2.01, category: "Business & Finance", fewChannels: true } },
  { id: "legal", label: "Legal & real estate", us: { low: 20, high: 35 } },
  { id: "business", label: "Business & entrepreneurship", us: { low: 15, high: 30 }, median: { value: 2.01, category: "Business & Finance", fewChannels: true } },
  { id: "tech", label: "Tech & software", us: { low: 15, high: 25 }, median: { value: 2.33, category: "Gadgets & Tech" } },
  { id: "health", label: "Health & fitness", us: { low: 8, high: 15 }, median: { value: 1.23, category: "Health & Sport" } },
  { id: "education", label: "Education & how-to", us: { low: 8, high: 15 }, median: { value: 10.22, category: "Education & Science" } },
  { id: "diy", label: "DIY & home improvement", us: { low: 8, high: 14 }, median: { value: 2.39, category: "Crafting & Handmade" } },
  { id: "food", label: "Food & cooking", us: { low: 6, high: 12 }, median: { value: 2.25, category: "Food & Cooking", fewChannels: true } },
  { id: "travel", label: "Travel", us: { low: 6, high: 12 } },
  { id: "lifestyle", label: "Vlogs & lifestyle", us: { low: 3, high: 6 }, median: { value: 2.98, category: "Lifestyle" } },
  { id: "gaming", label: "Gaming", us: { low: 2, high: 5 }, median: { value: 2.05, category: "Gaming" } },
  { id: "entertainment", label: "Entertainment & comedy", us: { low: 2, high: 5 }, median: { value: 2.43, category: "Entertainment" } },
  { id: "music", label: "Music", us: { low: 1, high: 3 }, median: { value: 2.28, category: "Music" } },
];

export const NICHE_BY_ID: Record<NicheId, Niche> = Object.fromEntries(NICHES.map((n) => [n.id, n])) as Record<NicheId, Niche>;

/** All-niche median RPM in AIR Media-Tech's study (all countries mixed). */
export const ALL_NICHE_MEDIAN = 2.3;
/** AIR Media-Tech's kids & teens median, quoted on the page: it's why kids' channels are a hard long-form business. */
export const KIDS_MEDIAN = 0.33;

/** Typical = the middle of the reported US range. */
export function usRpm(niche: Niche): Rpm {
  return { low: niche.us.low, mid: (niche.us.low + niche.us.high) / 2, high: niche.us.high };
}

export type RegionId = "us" | "anglo" | "europe" | "latam" | "southAsia" | "other";

export type Region = {
  id: RegionId;
  label: string;
  examples: string;
  /** Share of the US rate a view from here earns. */
  factor: number;
  /** Creator RPM range reported for a country in the group (USD per 1,000 views), for the page table. */
  reported?: string;
  /** No published figure: the factor is our assumption. */
  assumed?: boolean;
};

/**
 * Factors are each group's reported country RPM midpoint divided by the US
 * midpoint ($3–$11, so $7), from YT Money Calculator's 2026 country table:
 * Australia $4–$9, Canada and the UK $3–$8 (averaged: 0.84); Germany $2–$5 and
 * France $1.65–$3.50 (0.43); Brazil $0.80–$2 (0.20); India $0.50–$2, Pakistan
 * $0.40–$1.50 and Bangladesh $0.30–$1.20 (0.14). "Everywhere else" has no
 * published figure, so it's set to the Latin America factor and labeled.
 */
export const REGIONS: Region[] = [
  { id: "us", label: "United States", examples: "The highest-paying audience", factor: 1, reported: "$3–$11" },
  { id: "anglo", label: "Canada, UK, Australia", examples: "Also New Zealand", factor: 0.84, reported: "$3–$9" },
  { id: "europe", label: "Western Europe", examples: "Germany, France, Spain, Italy…", factor: 0.43, reported: "$1.65–$5" },
  { id: "latam", label: "Latin America", examples: "Brazil, Mexico, Argentina…", factor: 0.2, reported: "$0.80–$2" },
  { id: "southAsia", label: "India & South Asia", examples: "India, Pakistan, Bangladesh", factor: 0.14, reported: "$0.30–$2" },
  { id: "other", label: "Everywhere else", examples: "Southeast Asia, Africa, Middle East…", factor: 0.2, assumed: true },
];

export type AudienceMix = Record<RegionId, number>;

export const MIX_PRESETS: { id: string; label: string; mix: AudienceMix }[] = [
  { id: "us", label: "Mostly US", mix: { us: 70, anglo: 10, europe: 5, latam: 5, southAsia: 5, other: 5 } },
  { id: "english", label: "English-speaking", mix: { us: 45, anglo: 25, europe: 10, latam: 5, southAsia: 10, other: 5 } },
  { id: "global", label: "Global", mix: { us: 25, anglo: 10, europe: 15, latam: 15, southAsia: 20, other: 15 } },
  { id: "india", label: "Mostly India", mix: { us: 5, anglo: 3, europe: 2, latam: 0, southAsia: 80, other: 10 } },
];

export type SeasonId = "typical" | "q1" | "q3" | "q4";

/** Seasonal swing vs a typical month (YT Money Calculator: Q1 −30–50%, Q3 +10–20%, Q4 +30–60%; midpoints used). */
export const SEASONS: { id: SeasonId; label: string; months: string; factor: number; swing: string }[] = [
  { id: "typical", label: "Typical", months: "Apr–Jun", factor: 1, swing: "baseline" },
  { id: "q1", label: "Jan–Mar", months: "Jan–Mar", factor: 0.6, swing: "−30% to −50%" },
  { id: "q3", label: "Jul–Sep", months: "Jul–Sep", factor: 1.15, swing: "+10% to +20%" },
  { id: "q4", label: "Oct–Dec", months: "Oct–Dec", factor: 1.45, swing: "+30% to +60%" },
];

/* ── Partner Program bars (long-form path) ───────────────────────────── */

export const YPP = {
  /** Ads and Premium revenue, today. */
  subs: 1_000,
  watchHours: 4_000,
  /** New applicants from this date need double the watch hours; current partners are grandfathered. */
  changeDate: "2027-02-01",
  watchHours2027: 8_000,
  /** Fan funding (memberships, Super Thanks, Shopping): unchanged in 2027. */
  fanSubs: 500,
  fanWatchHours: 3_000,
  fanUploads: 3,
} as const;

export const SOURCES = {
  nicheUs: {
    label: "Fluxnote: YouTube RPM by niche in the USA (updated Jun 26, 2026)",
    href: "https://fluxnote.io/guides/youtube-rpm-by-niche-usa-2026",
  },
  country: {
    label: "YT Money Calculator: YouTube RPM benchmarks by niche and country (Mar 2026, links checked Nov 2026)",
    href: "https://ytmoneycalculator.com/blog/average-youtube-rpm/",
  },
  medians: {
    label: "AIR Media-Tech: median RPM and CPM by niche, 300 channels, May 2025–May 2026 (updated Jul 1, 2026)",
    href: "https://air.io/en/air-data-findings/which-youtube-niche-makes-the-most-money-in-2026-ranked-by-real-rpm-and-cpm",
  },
  ypp2027: {
    label: "Tubefilter: YouTube's 2027 Partner Program changes (Aug 10, 2026)",
    href: "https://www.tubefilter.com/2026/08/10/youtube-partner-program-ad-eligibility-requirements-shorts/",
  },
  yppHelp: {
    label: "YouTube Help: YouTube Partner Program overview & eligibility",
    href: "https://support.google.com/youtube/answer/72851?hl=en",
  },
  rpmHelp: {
    label: "YouTube Help: Understand your RPM",
    href: "https://support.google.com/youtube/answer/9314357?hl=en",
  },
  midroll: {
    label: "YouTube Help: Manage mid-roll ad breaks in long videos",
    href: "https://support.google.com/youtube/answer/6175006",
  },
} as const;

/* ── Math ─────────────────────────────────────────────────────────────── */

export const REGION_IDS: RegionId[] = REGIONS.map((r) => r.id);

export function normalizeMix(mix: AudienceMix): AudienceMix {
  const total = REGIONS.reduce((s, r) => s + Math.max(0, mix[r.id] || 0), 0);
  if (total <= 0) return { us: 100, anglo: 0, europe: 0, latam: 0, southAsia: 0, other: 0 };
  return Object.fromEntries(REGIONS.map((r) => [r.id, (Math.max(0, mix[r.id] || 0) / total) * 100])) as AudienceMix;
}

/** Share of the US rate the whole audience earns (0–1). */
export function mixFactor(mix: AudienceMix): number {
  const m = normalizeMix(mix);
  return REGIONS.reduce((s, r) => s + (m[r.id] / 100) * r.factor, 0);
}

/** Estimated RPM for a niche, audience and season. */
export function channelRpm(niche: Niche, mix: AudienceMix, seasonFactor = 1): Rpm {
  const base = usRpm(niche);
  const f = mixFactor(mix) * seasonFactor;
  return { low: base.low * f, mid: base.mid * f, high: base.high * f };
}

export function earnings(views: number, rpm: Rpm): Rpm {
  return { low: (views / 1000) * rpm.low, mid: (views / 1000) * rpm.mid, high: (views / 1000) * rpm.high };
}

/** Views a month needed to earn `target` USD. `low` uses the high RPM (fewest views). */
export function viewsForTarget(target: number, rpm: Rpm): Rpm {
  const v = (r: number): number => (r > 0 ? (target / r) * 1000 : Infinity);
  return { low: v(rpm.high), mid: v(rpm.mid), high: v(rpm.low) };
}

/** Watch hours a year from long-form views at an average view duration (minutes). */
export function yearlyWatchHours(monthlyViews: number, avgMinutes: number): number {
  return (monthlyViews * Math.max(0, avgMinutes) * 12) / 60;
}

/** Months of steady views until a rolling 12-month total reaches `hours` (null if it never does). */
export function monthsToHours(monthlyViews: number, avgMinutes: number, hours: number): number | null {
  const perMonth = (monthlyViews * Math.max(0, avgMinutes)) / 60;
  if (perMonth <= 0) return null;
  const months = Math.ceil(hours / perMonth);
  return months <= 12 ? months : null;
}
