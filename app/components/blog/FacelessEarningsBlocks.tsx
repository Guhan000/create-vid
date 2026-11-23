import { estimateVideoCredits } from "@/lib/billing/credits";
import { MIX_PRESETS as SHORTS_MIXES, RATES_CHECKED as SHORTS_CHECKED, SOURCES as SHORTS_SOURCES, blendedRpm, type Rpm } from "@/lib/content/shorts-pay";
import { DEFAULT_QUALIFIED_PCT, RATES_CHECKED as TIKTOK_CHECKED, RULES as TIKTOK_RULES, SOURCES as TIKTOK_SOURCES, SPLIT_PRESETS, tiktokRpm } from "@/lib/content/tiktok-pay";
import { YPP_CHECKED, YPP_SOURCES } from "@/lib/content/ypp";
import { ALL_NICHE_MEDIAN, MIX_PRESETS as LONG_MIXES, NICHE_BY_ID, RATES_CHECKED as LONG_CHECKED, SOURCES as LONG_SOURCES, channelRpm } from "@/lib/content/youtube-pay";
import { STARTER_PLAN, planFor } from "@/lib/content/video-costs";
import { cn } from "@/lib/utils";

// MDX blocks for "How Much Do Faceless YouTube Channels Make?". Registered in
// mdx-components.tsx. Every pay figure is computed from the same data files
// the money calculators use (lib/content/shorts-pay.ts, youtube-pay.ts,
// tiktok-pay.ts), and every cost from the billing rate card
// (lib/billing/credits.ts), so the post can't disagree with the tools or the
// pricing page. Divs instead of lists and tables where .cv-prose styles would
// leak in.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";
/** Whole dollars for earnings and plans; cents only for a single video's cost. */
const usd = (x: number): string => `$${Math.round(x).toLocaleString("en-US")}`;
const cents = (x: number): string => `$${x.toFixed(2)}`;
const views = (x: number): string => (x >= 1_000_000 ? `${+(x / 1_000_000).toFixed(1)}M` : x >= 10_000 ? `${Math.round(x / 1000)}K` : Math.round(x / 100) * 100 >= 1000 ? `${(Math.round(x / 100) / 10).toFixed(1)}K` : String(Math.round(x)));
const month = (iso: string): string => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** Dollars per credit on the entry plan, billed monthly. */
const PER_CREDIT = STARTER_PLAN.monthlyPrice / STARTER_PLAN.credits;

/* ── Audiences used throughout the post: a mostly-US channel and a global one ── */

const SHORTS_US = blendedRpm(SHORTS_MIXES.find((m) => m.id === "us")!.mix);
const SHORTS_GLOBAL = blendedRpm(SHORTS_MIXES.find((m) => m.id === "global")!.mix);
const LONG_US_MIX = LONG_MIXES.find((m) => m.id === "us")!.mix;
const TIKTOK_US = tiktokRpm(SPLIT_PRESETS.find((p) => p.id === "us")!.split);
/** TikTok pays per 1,000 qualified views; the calculator's default share of views that qualify. */
const QUALIFIED = DEFAULT_QUALIFIED_PCT / 100;

const per = (rpm: Rpm, million = 1_000_000, share = 1): Rpm => ({
  low: (million / 1000) * share * rpm.low,
  mid: (million / 1000) * share * rpm.mid,
  high: (million / 1000) * share * rpm.high,
});

/** Exported for the post's prose, so the numbers in sentences match the blocks. */
export const MILLION = {
  shortsUs: per(SHORTS_US),
  shortsGlobal: per(SHORTS_GLOBAL),
  tiktokUs: per(TIKTOK_US, 1_000_000, QUALIFIED),
  longFinance: per(channelRpm(NICHE_BY_ID.finance, LONG_US_MIX)),
  longEntertainment: per(channelRpm(NICHE_BY_ID.entertainment, LONG_US_MIX)),
  longMedian: ALL_NICHE_MEDIAN * 1000,
};

/* ── What 1 million views pays, by format ────────────────────────────── */

const MILLION_ROWS: { label: string; note: string; value: Rpm; short: boolean }[] = [
  { label: "Long video · finance", note: "8+ minutes, mostly US viewers", value: MILLION.longFinance, short: false },
  { label: "Long video · entertainment", note: "8+ minutes, mostly US viewers", value: MILLION.longEntertainment, short: false },
  { label: "Long video · real-channel median", note: "300 monetized channels, all countries", value: { low: MILLION.longMedian, mid: MILLION.longMedian, high: MILLION.longMedian }, short: false },
  { label: "TikTok · over 1 minute", note: `Mostly US, ${DEFAULT_QUALIFIED_PCT}% of views qualified`, value: MILLION.tiktokUs, short: true },
  { label: "YouTube Shorts", note: "Mostly US and UK viewers", value: MILLION.shortsUs, short: true },
  { label: "YouTube Shorts", note: "Mixed global audience", value: MILLION.shortsGlobal, short: true },
];

export function MillionViews(): React.ReactElement {
  // Log scale: a Short and a finance video differ by two orders of magnitude.
  const top = Math.log10(Math.max(...MILLION_ROWS.map((r) => r.value.high)));
  const bottom = Math.log10(Math.min(...MILLION_ROWS.map((r) => r.value.low))) - 0.2;
  const pos = (v: number): number => ((Math.log10(v) - bottom) / (top - bottom)) * 100;
  return (
    <figure className="not-prose flex flex-col gap-3">
      <div className="flex flex-col divide-y divide-cv-border overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        {MILLION_ROWS.map((r) => (
          <div key={`${r.label}-${r.note}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 p-4">
            <div className="min-w-0">
              <p className={cn("text-body font-semibold", r.short ? "text-cv-accent" : "text-cv-text-primary")}>{r.label}</p>
              <p className="text-caption text-cv-text-tertiary">{r.note}</p>
            </div>
            <p className="whitespace-nowrap font-mono text-body tabular-nums text-cv-text-primary">
              {r.value.low === r.value.high ? usd(r.value.mid) : `${usd(r.value.low)}–${usd(r.value.high)}`}
            </p>
            <div className="relative col-span-2 h-2 rounded-full bg-cv-bg-deep" aria-hidden>
              <span
                className={cn("absolute inset-y-0 rounded-full", r.short ? "bg-cv-accent" : "bg-cv-border-strong")}
                style={{ left: `${pos(r.value.low)}%`, width: `${Math.max(1.5, pos(r.value.high) - pos(r.value.low))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        What the creator keeps from 1 million views, in USD, on a log scale. Long-video ranges are creator-reported US rates adjusted for a mostly-US audience; Shorts and TikTok ranges come from the same data as our money calculators. Rates checked {[...new Set([LONG_CHECKED, SHORTS_CHECKED, TIKTOK_CHECKED].map(month))].join(" and ")}.
      </figcaption>
    </figure>
  );
}

/* ── What a video costs, and the views that pay it back ──────────────── */

const FULL = { pipelineVersion: 2, aspect: "9:16", hasVoiceover: true, hasMusic: true, hasCaptions: true } as const;

const COST_ROWS: { video: string; mode: string; credits: number; tiktok: boolean }[] = [
  { video: "30s Short", mode: "Faceless · Moving image or Stock", credits: estimateVideoCredits({ family: "faceless", videoType: "moving", imageQuality: "low", ...FULL, durationSeconds: 30 }).total, tiktok: false },
  { video: "30s Short", mode: "Gameplay · story over parkour", credits: estimateVideoCredits({ family: "gameplay", ...FULL, durationSeconds: 30 }).total, tiktok: false },
  { video: "60s Short", mode: "Faceless · Moving image or Stock", credits: estimateVideoCredits({ family: "faceless", videoType: "moving", imageQuality: "low", ...FULL, durationSeconds: 60 }).total, tiktok: false },
  { video: "90s video", mode: "Faceless · Moving image", credits: estimateVideoCredits({ family: "faceless", videoType: "moving", imageQuality: "low", ...FULL, durationSeconds: 90 }).total, tiktok: true },
  { video: "30s film", mode: "AI Film · dialogue + sound", credits: estimateVideoCredits({ family: "ai_film", durationSeconds: 30, aspect: "9:16", aiFilmQuality: "high", hasCaptions: true }).total, tiktok: false },
  { video: "30s Short", mode: "3D Character · talking", credits: estimateVideoCredits({ family: "talking_character", talkingCharacterQuality: "high", ...FULL, durationSeconds: 30 }).total, tiktok: false },
];

/** Exported for the prose: the cheapest daily Short in dollars and the views that pay it back. */
export const CHEAPEST = { credits: COST_ROWS[0].credits, dollars: COST_ROWS[0].credits * PER_CREDIT, shortsViews: ((COST_ROWS[0].credits * PER_CREDIT) / SHORTS_US.mid) * 1000 };

export function CostPerVideo(): React.ReactElement {
  return (
    <figure className="not-prose flex flex-col gap-3">
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table className="w-full min-w-[620px] text-left text-body">
          <caption className="sr-only">What a faceless video costs in CreatVid and the views it takes to pay it back</caption>
          <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Video</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Credits</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Cost</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Shorts views to pay back</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">TikTok views</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cv-border">
            {COST_ROWS.map((r) => {
              const dollars = r.credits * PER_CREDIT;
              return (
                <tr key={`${r.video}-${r.mode}`} className="align-top">
                  <td className="px-4 py-3">
                    <span className="block font-medium text-cv-text-primary">{r.video}</span>
                    <span className="block text-caption font-normal text-cv-text-tertiary">{r.mode}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{r.credits.toLocaleString("en-US")}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-primary">{cents(dollars)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{views((dollars / SHORTS_US.mid) * 1000)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">
                    {r.tiktok ? <span className="text-cv-accent">{views((dollars / (TIKTOK_US.mid * QUALIFIED)) * 1000)}</span> : <span title="TikTok only pays for videos over one minute">n/a</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Our math. Cost at the {STARTER_PLAN.name} plan&apos;s ${STARTER_PLAN.monthlyPrice} for {STARTER_PLAN.credits.toLocaleString("en-US")}{" "}credits a month, 9:16 with voice, music and captions. Views to pay back use the typical rate for a mostly-US audience
        and only count once the channel is monetized. TikTok&apos;s Creator Rewards only pays for videos over {TIKTOK_RULES.minSeconds / 60} minute.
      </figcaption>
    </figure>
  );
}

/* ── Three channels, worked out ──────────────────────────────────────── */

type Channel = { name: string; plan: string; monthlyViews: number | null; perDay: number; note: string };

const CHANNELS: Channel[] = [
  { name: "Months 1 to 3", plan: "One Short a day, not monetized yet", monthlyViews: null, perDay: 1, note: "Shorts views don't pay until the channel is in the Partner Program. This is the stretch most faceless channels quit in." },
  { name: "Monetized", plan: "One Short a day, 4M views a month", monthlyViews: 4_000_000, perDay: 1, note: "Past the 10M-views-in-90-days bar. The production bill is now a small slice of what the channel earns." },
  { name: "Scaled", plan: "Three Shorts a day, 15M views a month", monthlyViews: 15_000_000, perDay: 3, note: "Same format, more shots on goal. Views rarely scale with uploads one to one, so treat this as a ceiling." },
];

export function ChannelMath(): React.ReactElement {
  return (
    <figure className="not-prose flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {CHANNELS.map((c, i) => {
          const credits = c.perDay * 30 * CHEAPEST.credits;
          const plan = planFor(credits);
          const cost = plan?.monthlyPrice ?? 0;
          const revenue = c.monthlyViews ? per(SHORTS_US, c.monthlyViews) : null;
          const profit = revenue ? revenue.mid - cost : -cost;
          return (
            <div key={c.name} className={cn("flex flex-col gap-4 rounded-lg border bg-cv-bg-surface p-5", i === 1 ? "border-cv-gold-muted" : "border-cv-border")}>
              <div className="flex flex-col gap-1">
                <span className={cn("text-title font-semibold", i === 1 ? "text-cv-accent" : "text-cv-text-primary")}>{c.name}</span>
                <span className="text-caption text-cv-text-secondary">{c.plan}</span>
              </div>
              <div className="flex flex-col gap-2 border-t border-cv-border pt-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className={LABEL}>Ad revenue</span>
                  <span className="text-right font-mono text-body tabular-nums text-cv-text-primary">{revenue ? `${usd(revenue.low)}–${usd(revenue.high)}` : "$0"}</span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className={LABEL}>Shorts</span>
                  <span className="text-right font-mono text-body tabular-nums text-cv-text-primary">{c.perDay * 30} a month</span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className={LABEL}>Credits</span>
                  <span className="text-right font-mono text-body tabular-nums text-cv-text-primary">{credits.toLocaleString("en-US")}</span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className={LABEL}>{plan ? `${plan.name} plan` : "Plan"}</span>
                  <span className="text-right font-mono text-body tabular-nums text-cv-text-primary">{plan ? `$${plan.monthlyPrice}` : "Top-ups"}</span>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-cv-border pt-2">
                  <span className={LABEL}>Typical month</span>
                  <span className={cn("text-right font-mono text-body-lg font-semibold tabular-nums", profit >= 0 ? "text-cv-success" : "text-cv-text-secondary")}>
                    {profit >= 0 ? `+${usd(profit)}` : `−${usd(-profit)}`}
                  </span>
                </div>
              </div>
              <span className="mt-auto text-caption leading-relaxed text-cv-text-tertiary">{c.note}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Our math, not a promise. 30-second Moving image Shorts at {CHEAPEST.credits} credits each, on the smallest monthly plan that covers them. Revenue at the low to high Shorts rate for a mostly-US audience; Typical month is the middle rate minus the plan. Sponsorships, affiliate links and other platforms not included.
      </figcaption>
    </figure>
  );
}

/* ── Sources ─────────────────────────────────────────────────────────── */

const SOURCE_LIST: { label: string; href: string }[] = [
  LONG_SOURCES.nicheUs,
  LONG_SOURCES.medians,
  LONG_SOURCES.country,
  SHORTS_SOURCES.monetization,
  SHORTS_SOURCES.countryRpm,
  SHORTS_SOURCES.averageRpm,
  TIKTOK_SOURCES.terms,
  TIKTOK_SOURCES.marketRpm,
  ...YPP_SOURCES.slice(0, 2),
];

export function EarningsSources(): React.ReactElement {
  return (
    <div className="not-prose flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
      <p className="text-body font-semibold text-cv-text-primary">Sources</p>
      <div className="flex flex-col gap-1.5">
        {SOURCE_LIST.map((s) => (
          <a key={s.href + s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="text-caption text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
            {s.label}
          </a>
        ))}
      </div>
      <p className="text-caption text-cv-text-tertiary">Partner Program rules checked {month(YPP_CHECKED)}. YouTube and TikTok don&apos;t publish rates; every RPM above is an estimate from creator reports.</p>
    </div>
  );
}
