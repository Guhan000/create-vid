// Numbers behind the TikTok Money Calculator and the "TikTok vs YouTube Shorts
// vs Reels" post. One file, so the tool and the article never disagree.
//
// TikTok doesn't publish an RPM. The rules (age, followers, 30-day views, the
// one-minute minimum, $50 payout, paid on the 15th) come from TikTok's US
// Creator Rewards terms; the qualified-view definition from TikTok's help
// pages as summarized by the sources below. The RPM figures are estimates
// from creator reports. Re-check all of it when updating RATES_CHECKED, and
// bump updatedAt on the pages that use them.

import type { Rpm } from "./shorts-pay";

export const RATES_CHECKED = "2026-10-13";

/** Audience groups. "other" is every country outside the program: creators report those views pay nothing. */
export type MarketId = "us" | "europe" | "eastAsia" | "latam" | "other";

export type Market = {
  id: MarketId;
  label: string;
  /** Countries in the group, shown as a hint. */
  examples: string;
  rpm: Rpm;
};

/**
 * Typical RPM per 1,000 qualified views comes from per-market creator reports
 * (Elev8or, Sep 2026; Mexico from ttcalculator, 2026), averaged within each
 * group. Low and high are our spread around it (0.45× and 1.4×), matching the
 * $0.20–$1.20 band creators report for the same markets month to month.
 */
const band = (mid: number): Rpm => ({ low: +(mid * 0.45).toFixed(3), mid, high: +(mid * 1.4).toFixed(3) });

export const MARKETS: Market[] = [
  { id: "us", label: "United States", examples: "The highest-paying market", rpm: band(0.85) },
  { id: "europe", label: "UK, Germany, France", examples: "Western Europe in the program", rpm: band(0.63) },
  { id: "eastAsia", label: "Japan, South Korea", examples: "East Asia in the program", rpm: band(0.54) },
  { id: "latam", label: "Brazil, Mexico", examples: "Latin America in the program", rpm: band(0.31) },
  { id: "other", label: "Everywhere else", examples: "Canada, Australia, India, SE Asia…", rpm: { low: 0, mid: 0, high: 0 } },
];

/** The eight countries where Creator Rewards runs, as reported in October 2026. */
export const PROGRAM_COUNTRIES = ["United States", "United Kingdom", "Germany", "France", "Japan", "South Korea", "Brazil", "Mexico"] as const;

/** Per-market typical RPM as reported (USD per 1,000 qualified views). Mexico is an estimate from a wider range. */
export const MARKET_RPM: { country: string; rpm: number; estimate?: boolean }[] = [
  { country: "United States", rpm: 0.85 },
  { country: "United Kingdom", rpm: 0.7 },
  { country: "Germany", rpm: 0.62 },
  { country: "France", rpm: 0.58 },
  { country: "Japan", rpm: 0.55 },
  { country: "South Korea", rpm: 0.52 },
  { country: "Brazil", rpm: 0.32 },
  { country: "Mexico", rpm: 0.3, estimate: true },
];

export type AudienceSplit = Record<MarketId, number>;

export const SPLIT_PRESETS: { id: string; label: string; split: AudienceSplit }[] = [
  { id: "us", label: "Mostly US", split: { us: 70, europe: 10, eastAsia: 0, latam: 5, other: 15 } },
  { id: "west", label: "US + Europe", split: { us: 40, europe: 35, eastAsia: 0, latam: 5, other: 20 } },
  { id: "latam", label: "Brazil & Mexico", split: { us: 10, europe: 0, eastAsia: 0, latam: 70, other: 20 } },
  { id: "global", label: "Global English", split: { us: 35, europe: 15, eastAsia: 0, latam: 5, other: 45 } },
];

/** RPM multipliers by niche on top of the market rate, from the same creator reports. */
export const NICHES: { id: string; label: string; factor: number }[] = [
  { id: "general", label: "General / other", factor: 1 },
  { id: "finance", label: "Finance", factor: 1.3 },
  { id: "business", label: "Business", factor: 1.22 },
  { id: "tech", label: "Tech", factor: 1.18 },
  { id: "beauty", label: "Beauty", factor: 1.05 },
  { id: "fitness", label: "Fitness", factor: 1 },
  { id: "food", label: "Food", factor: 0.95 },
  { id: "gaming", label: "Gaming", factor: 0.9 },
  { id: "entertainment", label: "Entertainment", factor: 0.85 },
];

/** Share of raw For You views that end up qualified, as a planning default (creator reports put it at 50–70%). */
export const DEFAULT_QUALIFIED_PCT = 60;

export const RULES = {
  minAge: 18,
  followers: 10_000,
  views30d: 100_000,
  minSeconds: 60,
  perVideoQualified: 1_000,
  payoutMin: 50,
  payoutDay: 15,
  forYouSeconds: 5,
  termsUpdated: "2026-07-20",
} as const;

export const SOURCES = {
  terms: {
    label: "TikTok: Creator Rewards Program terms, US (updated Jul 20, 2026)",
    href: "https://www.tiktok.com/legal/page/global/creator-rewards-program-us/en",
  },
  newsroom: {
    label: "TikTok Newsroom: Introducing the new Creator Rewards Program (Mar 18, 2024)",
    href: "https://newsroom.tiktok.com/introducing-the-new-creator-rewards-program",
  },
  qualified: {
    label: "TokConnect: Creator Rewards rules and qualified views, citing TikTok's help pages (Oct 2026)",
    href: "https://tokconnect.com/guides/tiktok-creator-rewards-program/",
  },
  marketRpm: {
    label: "Elev8or: TikTok Creator Rewards RPM by market and niche (Sep 2026)",
    href: "https://www.elev8or.io/blog/tiktok-creator-rewards-rpm-2026",
  },
  rangeRpm: {
    label: "Fluxnote: TikTok Creator Rewards RPM and qualified views (Jun 2026)",
    href: "https://fluxnote.io/guides/tiktok-creator-rewards-program-rpm",
  },
  mexico: {
    label: "TT Calculator: How much TikTok pays in Mexico (2026)",
    href: "https://ttcalculator.net/learn/tiktok-pay-mexico-earnings/",
  },
} as const;

/* ── Math ─────────────────────────────────────────────────────────────── */

export function normalizeSplit(split: AudienceSplit): AudienceSplit {
  const total = MARKETS.reduce((s, m) => s + Math.max(0, split[m.id]), 0);
  if (total <= 0) return { us: 20, europe: 20, eastAsia: 20, latam: 20, other: 20 };
  return Object.fromEntries(MARKETS.map((m) => [m.id, (Math.max(0, split[m.id]) / total) * 100])) as AudienceSplit;
}

/** RPM per 1,000 qualified views across the whole audience (the "other" share earns 0). */
export function tiktokRpm(split: AudienceSplit, nicheFactor = 1): Rpm {
  const s = normalizeSplit(split);
  const pick = (k: keyof Rpm): number => MARKETS.reduce((sum, m) => sum + (s[m.id] / 100) * m.rpm[k], 0) * nicheFactor;
  return { low: pick("low"), mid: pick("mid"), high: pick("high") };
}

/** Average RPM per 1,000 qualified views from program countries only (the views that are paid). */
export function programRpm(split: AudienceSplit, nicheFactor = 1): number {
  const s = normalizeSplit(split);
  const paidShare = 1 - s.other / 100;
  return paidShare > 0 ? tiktokRpm(split, nicheFactor).mid / paidShare : 0;
}

export type Funnel = { views: number; longViews: number; qualified: number };

/** Total views → views on videos over a minute → qualified views. */
export function qualifiedViews(views: number, longPct: number, qualifiedPct: number): Funnel {
  const longViews = views * (longPct / 100);
  return { views, longViews, qualified: longViews * (qualifiedPct / 100) };
}

export function rewards(qualified: number, rpm: Rpm): Rpm {
  return { low: (qualified / 1000) * rpm.low, mid: (qualified / 1000) * rpm.mid, high: (qualified / 1000) * rpm.high };
}

/** Total monthly views needed to earn `target` USD. `low` uses the high RPM (fewest views). */
export function viewsForTarget(target: number, rpm: Rpm, longPct: number, qualifiedPct: number): Rpm {
  const toTotal = (q: number): number => (longPct > 0 && qualifiedPct > 0 ? q / (longPct / 100) / (qualifiedPct / 100) : Infinity);
  const q = (r: number): number => (r > 0 ? (target / r) * 1000 : Infinity);
  return { low: toTotal(q(rpm.high)), mid: toTotal(q(rpm.mid)), high: toTotal(q(rpm.low)) };
}

/** Months until the balance first reaches the payout minimum, at a steady monthly amount. */
export function monthsToFirstPayout(monthly: number): number | null {
  if (monthly <= 0) return null;
  return Math.ceil(RULES.payoutMin / monthly);
}
