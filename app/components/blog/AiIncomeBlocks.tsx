import Link from "next/link";
import { VideoLoop } from "@/app/components/blog/VideoLoop";
import { DAILY_BARS, INCOME_CHECKED, INCOME_SOURCES, ROUTES, RULES, THRESHOLDS_CHECKED } from "@/lib/content/ai-video-income";
import { contentAssetUrl } from "@/lib/content/assets";
import { cn } from "@/lib/utils";

// MDX blocks for "How to Make Money With AI Videos" (B56). Registered in
// mdx-components.tsx. Every threshold comes from lib/content/ai-video-income.ts,
// which imports the platform numbers from the money calculators' data files.
// Divs instead of lists where .cv-prose styles would leak in.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";
const date = (iso: string): string => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const views = (x: number): string => (x >= 10_000 ? `${Math.round(x / 1000).toLocaleString("en-US")}K` : x >= 1000 ? `${(Math.round(x / 100) / 10).toFixed(1)}K` : String(Math.round(x)));

/* ── The seven routes ────────────────────────────────────────────────── */

export function IncomeRoutes(): React.ReactElement {
  return (
    <figure className="not-prose flex flex-col gap-3">
      <div className="flex flex-col gap-3">
        {ROUTES.map((r, i) => (
          <div key={r.id} className={cn("flex flex-col gap-4 rounded-lg border bg-cv-bg-surface p-5", r.noAudience ? "border-cv-gold-muted" : "border-cv-border")}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="flex items-baseline gap-3">
                <span className="font-mono text-caption tabular-nums text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <span className={cn("text-title font-semibold", r.noAudience ? "text-cv-accent" : "text-cv-text-primary")}>{r.name}</span>
              </span>
              {r.noAudience ? <span className="rounded-full bg-cv-accent-wash px-2.5 py-0.5 text-caption text-cv-text-primary">No audience needed</span> : null}
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-3 border-t border-cv-border pt-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1">
                <span className={LABEL}>Who pays</span>
                <span className="text-body text-cv-text-primary">{r.payer}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className={LABEL}>You need first</span>
                <span className="text-body text-cv-text-primary">{r.needs}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className={LABEL}>How it pays</span>
                <span className="text-body text-cv-text-primary">{r.paid}</span>
              </div>
            </div>
            <div className="flex flex-col gap-2 rounded-md bg-cv-bg-elevated px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
              <span className="text-caption leading-relaxed text-cv-text-secondary">{r.watch}</span>
              <Link href={r.fit.href} className="shrink-0 text-caption font-medium text-cv-accent underline decoration-cv-gold-muted underline-offset-4 hover:text-cv-text-primary">
                {r.fit.label}
              </Link>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Ordered by how much audience each route needs before it can pay. Gold routes pay without any followers. YouTube thresholds checked {date(THRESHOLDS_CHECKED.youtube)}, TikTok&apos;s {date(THRESHOLDS_CHECKED.tiktok)}, Meta&apos;s and the disclosure rules {date(INCOME_CHECKED)}.
      </figcaption>
    </figure>
  );
}

/* ── Views a day to qualify ──────────────────────────────────────────── */

export function DailyBars(): React.ReactElement {
  // Log scale: TikTok's bar and YouTube's 2027 bar differ by almost two orders of magnitude.
  const top = Math.log10(Math.max(...DAILY_BARS.map((b) => b.perDay)));
  const bottom = Math.log10(Math.min(...DAILY_BARS.map((b) => b.perDay))) - 0.6;
  const width = (v: number): number => ((Math.log10(v) - bottom) / (top - bottom)) * 100;
  return (
    <figure className="not-prose flex flex-col gap-3">
      <div className="flex flex-col divide-y divide-cv-border overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        {DAILY_BARS.map((b) => (
          <div key={b.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 p-4">
            <div className="min-w-0">
              <p className={cn("text-body font-semibold", b.gold ? "text-cv-accent" : "text-cv-text-primary")}>{b.label}</p>
              <p className="text-caption text-cv-text-tertiary">{b.note}</p>
            </div>
            <p className="whitespace-nowrap font-mono text-body tabular-nums text-cv-text-primary">{views(b.perDay)} a day</p>
            <div className="relative col-span-2 h-2 rounded-full bg-cv-bg-deep" aria-hidden>
              <span className={cn("absolute inset-y-0 left-0 rounded-full", b.gold ? "bg-cv-accent" : "bg-cv-border-strong")} style={{ width: `${width(b.perDay)}%` }} />
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Our math: each platform&apos;s view bar divided by the days it counts over, on a log scale. These are averages to stay above the bar, before the follower or subscriber count, which you need as well.
      </figcaption>
    </figure>
  );
}

/* ── Two real client-style videos ────────────────────────────────────── */

const CLIENT_SAMPLES = [
  {
    src: contentAssetUrl("niche/ai-video-ads/sneaker-ugc-ad-web.mp4"),
    poster: contentAssetUrl("niche/ai-video-ads/sneaker-ugc-ad.webp"),
    label: "A CreatVid UGC ad: an AI presenter shows a pair of sneakers from the seller's own product photo",
    caption: "Online store · UGC with the product",
  },
  {
    src: contentAssetUrl("niche/ai-promo-video/bakery-brand-story-web.mp4"),
    poster: contentAssetUrl("niche/ai-promo-video/bakery-brand-story.webp"),
    label: "A CreatVid AI Film brand story for a neighborhood bakery, with dialogue and sound from the scene",
    caption: "Local business · AI Film brand story",
  },
];

export function ClientSamples(): React.ReactElement {
  return (
    <figure className="not-prose flex flex-col gap-3">
      <div className="mx-auto grid w-full max-w-[600px] grid-cols-2 gap-4">
        {CLIENT_SAMPLES.map((s) => (
          <div key={s.src} className="flex flex-col gap-2">
            <VideoLoop src={s.src} poster={s.poster} label={s.label} aspect="9/16" sound />
            <span className="text-center text-caption text-cv-text-secondary">{s.caption}</span>
          </div>
        ))}
      </div>
      <figcaption className="text-center text-caption text-cv-text-tertiary">Real CreatVid output, the kind of video a business pays for. Sound is off until you turn it on.</figcaption>
    </figure>
  );
}

/* ── US rules by route ───────────────────────────────────────────────── */

export function IncomeRules(): React.ReactElement {
  return (
    <figure className="not-prose flex flex-col gap-3">
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table className="w-full min-w-[620px] text-left text-body">
          <caption className="sr-only">US rules that apply to money from AI videos, with the source for each</caption>
          <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
            <tr>
              <th scope="col" className="w-[24%] px-4 py-3 font-semibold">When</th>
              <th scope="col" className="px-4 py-3 font-semibold">The rule</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cv-border">
            {RULES.map((r) => (
              <tr key={r.area} className="align-top">
                <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">{r.area}</th>
                <td className="px-4 py-3 text-cv-text-secondary">
                  <span className="block">{r.rule}</span>
                  <a href={r.source.href} target="_blank" rel="noopener noreferrer" className="mt-1.5 block text-caption text-cv-text-tertiary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
                    {r.source.label}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">US rules, read on each source on {date(INCOME_CHECKED)}. A summary, not legal or tax advice: ask a tax professional about your own situation.</figcaption>
    </figure>
  );
}

/* ── Sources ─────────────────────────────────────────────────────────── */

export function IncomeSources(): React.ReactElement {
  return (
    <div className="not-prose flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
      <p className="text-body font-semibold text-cv-text-primary">Sources</p>
      <div className="flex flex-col gap-1.5">
        {INCOME_SOURCES.map((s) => (
          <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="text-caption text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
            {s.label}
          </a>
        ))}
      </div>
      <p className="text-caption text-cv-text-tertiary">
        Disclosure, Meta and tax rules read {date(INCOME_CHECKED)}; YouTube thresholds checked {date(THRESHOLDS_CHECKED.youtube)} and TikTok&apos;s {date(THRESHOLDS_CHECKED.tiktok)}. Platforms change them often; each source above is the page to re-check.
      </p>
    </div>
  );
}
