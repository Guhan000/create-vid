// Numbers behind the Shorts Money Calculator and the "how much does YouTube
// pay for Shorts" post. One file, so the tool and the article never disagree.
//
// YouTube doesn't publish Shorts RPM. The mechanics (pool, music split, 45%,
// thresholds) come from YouTube's help center; the RPM ranges are estimates
// compiled from public creator reports. Re-check both when updating
// RATES_CHECKED, and bump updatedAt on the pages that use them.

export const RATES_CHECKED = "2026-10-07";

export type Rpm = { low: number; mid: number; high: number };

/** Audience regions, grouped by what a Short earns per 1,000 engaged views there (creator's net, after the 45% share). */
export type RegionId = "top" | "europe" | "latam" | "southAsia";

export type Region = {
  id: RegionId;
  /** Short label for inputs and ledger rows. */
  label: string;
  /** Example countries, shown as a hint. */
  examples: string;
  rpm: Rpm;
};

export const REGIONS: Region[] = [
  { id: "top", label: "US, UK, Canada, Australia, Germany", examples: "Highest ad prices", rpm: { low: 0.08, mid: 0.14, high: 0.25 } },
  { id: "europe", label: "Rest of Western Europe", examples: "France, Spain, Italy, Netherlands", rpm: { low: 0.05, mid: 0.08, high: 0.12 } },
  { id: "latam", label: "Latin America", examples: "Brazil, Mexico, Argentina, Colombia", rpm: { low: 0.02, mid: 0.035, high: 0.05 } },
  { id: "southAsia", label: "India & Southeast Asia", examples: "India, Indonesia, the Philippines", rpm: { low: 0.008, mid: 0.015, high: 0.03 } },
];

/** Share of engaged views per region, in percent. Doesn't have to add up to 100; it's normalized. */
export type AudienceMix = Record<RegionId, number>;

export const MIX_PRESETS: { id: string; label: string; mix: AudienceMix }[] = [
  { id: "us", label: "Mostly US & UK", mix: { top: 70, europe: 10, latam: 10, southAsia: 10 } },
  { id: "global", label: "Mixed global", mix: { top: 30, europe: 20, latam: 25, southAsia: 25 } },
  { id: "latam", label: "Mostly Latin America", mix: { top: 10, europe: 5, latam: 70, southAsia: 15 } },
  { id: "asia", label: "Mostly India & SE Asia", mix: { top: 5, europe: 5, latam: 10, southAsia: 80 } },
];

/** Per-country ranges as published by the source below (per 1,000 views, USD). */
export const COUNTRY_RPM: { country: string; low: number; high: number }[] = [
  { country: "United States", low: 0.1, high: 0.32 },
  { country: "Australia", low: 0.1, high: 0.19 },
  { country: "United Kingdom", low: 0.09, high: 0.17 },
  { country: "Germany", low: 0.09, high: 0.16 },
  { country: "Canada", low: 0.08, high: 0.16 },
  { country: "France", low: 0.06, high: 0.1 },
  { country: "Brazil", low: 0.03, high: 0.05 },
  { country: "Mexico", low: 0.03, high: 0.04 },
  { country: "Philippines", low: 0.02, high: 0.03 },
  { country: "India", low: 0.01, high: 0.02 },
  { country: "Indonesia", low: 0.01, high: 0.02 },
];

export const SOURCES = {
  monetization: {
    label: "YouTube Help: YouTube Shorts monetization policies",
    href: "https://support.google.com/youtube/answer/12504220?hl=en",
  },
  ypp: {
    label: "YouTube Help: YouTube Partner Program overview & eligibility",
    href: "https://support.google.com/youtube/answer/72851?hl=en",
  },
  expandedYpp: {
    label: "YouTube Help: Overview of the expanded YouTube Partner Program",
    href: "https://support.google.com/youtube/answer/13429240?hl=en",
  },
  ypp2027: {
    label: "Tubefilter: YouTube's 2027 Partner Program changes (Aug 10, 2026)",
    href: "https://www.tubefilter.com/2026/08/10/youtube-partner-program-ad-eligibility-requirements-shorts/",
  },
  viewCount: {
    label: "PPC Land: YouTube changes how Shorts views are counted (Mar 2025)",
    href: "https://ppc.land/youtube-changes-how-shorts-views-are-counted-from-march-31/",
  },
  countryRpm: {
    label: "Fluxnote: YouTube Shorts RPM by country (Jun 2026)",
    href: "https://fluxnote.io/guides/youtube-shorts-rpm-by-country",
  },
  averageRpm: {
    label: "YT Money Calculator: Average YouTube RPM 2026 (Mar 2026)",
    href: "https://ytmoneycalculator.com/blog/average-youtube-rpm/",
  },
} as const;

/** YouTube's own worked example from the monetization policy page. */
export const POOL_EXAMPLE = {
  adRevenue: 100_000,
  creatorPool: 90_000,
  musicShare: 10_000,
  totalViews: 100_000_000,
  yourViews: 1_000_000,
  allocated: 900,
  creatorCut: 0.45,
  payout: 405,
} as const;

export type Threshold = { id: string; title: string; unlocks: string; subs: number; views90d: number; note?: string };

/** Shorts-path thresholds (qualified Shorts views in the last 90 days). */
export const THRESHOLDS: Threshold[] = [
  { id: "expanded", title: "Expanded YPP", unlocks: "Fan funding and Shopping", subs: 500, views90d: 3_000_000, note: "Also needs 3 public uploads in the last 90 days." },
  { id: "ads", title: "Full YPP", unlocks: "Shorts ad revenue", subs: 1_000, views90d: 10_000_000 },
  {
    id: "ads2027",
    title: "Full YPP from Feb 1, 2027",
    unlocks: "Shorts ad revenue, new applicants",
    subs: 1_000,
    views90d: 20_000_000,
    note: "Channels already in the program keep their status, but need 10M Shorts views per 90 days to keep earning from Shorts ads.",
  },
];

/* ── Math ─────────────────────────────────────────────────────────────── */

export function normalizeMix(mix: AudienceMix): AudienceMix {
  const total = REGIONS.reduce((s, r) => s + Math.max(0, mix[r.id]), 0);
  if (total <= 0) return { top: 25, europe: 25, latam: 25, southAsia: 25 };
  return Object.fromEntries(REGIONS.map((r) => [r.id, (Math.max(0, mix[r.id]) / total) * 100])) as AudienceMix;
}

/** Blended RPM for an audience mix. */
export function blendedRpm(mix: AudienceMix): Rpm {
  const m = normalizeMix(mix);
  const pick = (k: keyof Rpm): number => REGIONS.reduce((s, r) => s + (m[r.id] / 100) * r.rpm[k], 0);
  return { low: pick("low"), mid: pick("mid"), high: pick("high") };
}

export function earnings(views: number, rpm: Rpm): Rpm {
  return { low: (views / 1000) * rpm.low, mid: (views / 1000) * rpm.mid, high: (views / 1000) * rpm.high };
}

/** Engaged views per month needed to earn `target` USD. `low` uses the high RPM (fewest views). */
export function viewsForTarget(target: number, rpm: Rpm): Rpm {
  return { low: (target / rpm.high) * 1000, mid: (target / rpm.mid) * 1000, high: (target / rpm.low) * 1000 };
}

/* ── Formatting ───────────────────────────────────────────────────────── */

export function formatUsd(n: number): string {
  const digits = n < 10 ? 2 : 0;
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** RPM with enough precision to tell $0.008 from $0.015. */
export function formatRpm(n: number): string {
  return `$${n < 0.1 ? n.toFixed(3) : n.toFixed(2)}`;
}

export function formatViews(n: number): string {
  if (n >= 1_000_000_000) return `${+(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `${+(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`;
  return String(Math.round(n));
}
