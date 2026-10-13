import { InViewMotion } from "./InViewMotion";
import { REGIONS, blendedRpm, earnings, formatRpm, formatUsd, formatViews, type AudienceMix } from "@/lib/content/shorts-pay";
import { DEFAULT_QUALIFIED_PCT, MARKETS, NICHES, RULES, qualifiedViews, rewards, tiktokRpm, type AudienceSplit } from "@/lib/content/tiktok-pay";
import { toolPath } from "@/lib/content/tools";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Minus } from "lucide-react";
import Link from "next/link";

// MDX blocks for posts comparing TikTok, YouTube Shorts and Instagram Reels
// pay. Registered in mdx-components.tsx. TikTok numbers come from
// lib/content/tiktok-pay.ts and Shorts numbers from lib/content/shorts-pay.ts,
// the files the two calculators read, so the post always agrees with them.

const TIKTOK_CALC = toolPath("tiktok-money-calculator");
const SHORTS_CALC = toolPath("youtube-shorts-money-calculator");

/** "us-europe-eastAsia-latam-other" percentages → TikTok split. */
function parseSplit(s: string): AudienceSplit {
  const p = s.split("-").map(Number);
  return Object.fromEntries(MARKETS.map((m, i) => [m.id, p[i] ?? 0])) as AudienceSplit;
}
/** "top-europe-latam-southAsia" percentages → Shorts mix. */
function parseMix(s: string): AudienceMix {
  const p = s.split("-").map(Number);
  return Object.fromEntries(REGIONS.map((r, i) => [r.id, p[i] ?? 0])) as AudienceMix;
}

type Line = { platform: string; amount: number; low: number; high: number; detail: string; status: string; href?: string; linkLabel?: string };

/**
 * One video, three paychecks. `views` is the counter each platform pays on:
 * total TikTok views (run through the qualified filter) and engaged Shorts
 * views. `tiktok` and `shorts` describe the same audience in each platform's
 * own groups.
 */
export function PayCompare({
  title,
  views,
  seconds,
  tiktok,
  shorts,
  niche = "general",
  note,
  caption,
}: {
  title?: string;
  views: number;
  seconds: number;
  tiktok: string;
  shorts: string;
  niche?: string;
  note?: string;
  caption?: string;
}): React.ReactElement {
  const split = parseSplit(tiktok);
  const mix = parseMix(shorts);
  const factor = NICHES.find((n) => n.id === niche)?.factor ?? 1;
  const long = seconds >= RULES.minSeconds;
  const funnel = qualifiedViews(views, long ? 100 : 0, DEFAULT_QUALIFIED_PCT);
  const tRpm = tiktokRpm(split, factor);
  const t = rewards(funnel.qualified, tRpm);
  const sRpm = blendedRpm(mix);
  const s = earnings(views, sRpm);
  const tQuery = new URLSearchParams({ v: String(views), long: long ? "100" : "0", q: String(DEFAULT_QUALIFIED_PCT), split: tiktok, niche });
  const sQuery = new URLSearchParams({ v: String(views), mix: shorts, subs: "1000" });

  const lines: Line[] = [
    {
      platform: "TikTok",
      amount: t.mid,
      low: t.low,
      high: t.high,
      detail: long
        ? `${formatViews(funnel.qualified)} qualified views × ${formatRpm(tRpm.mid)} per 1K`
        : `Under ${RULES.minSeconds} seconds: Creator Rewards doesn't pay this video`,
      status: "Creator Rewards",
      href: `${TIKTOK_CALC}?${tQuery.toString()}`,
      linkLabel: "Open in TikTok calculator",
    },
    {
      platform: "YouTube Shorts",
      amount: s.mid,
      low: s.low,
      high: s.high,
      detail: `${formatViews(views)} engaged views × ${formatRpm(sRpm.mid)} per 1K`,
      status: "Shorts feed ads",
      href: `${SHORTS_CALC}?${sQuery.toString()}`,
      linkLabel: "Open in Shorts calculator",
    },
    {
      platform: "Instagram Reels",
      amount: 0,
      low: 0,
      high: 0,
      detail: "No per-view pay unless Instagram invites you to a bonus",
      status: "Invite-only bonuses",
    },
  ];
  const max = Math.max(...lines.map((l) => l.high), 1);
  const best = lines.reduce((a, b) => (b.amount > a.amount ? b : a));

  return (
    <figure>
      <InViewMotion>
        <div className="overflow-hidden rounded-xl border border-cv-border bg-cv-bg-elevated">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-cv-border px-5 py-4 sm:px-7">
            <div className="text-title font-semibold text-cv-text-primary">{title ?? "One video, three paychecks"}</div>
            <div className="font-mono text-caption text-cv-text-tertiary">
              {formatViews(views)} views · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} long
            </div>
          </div>
          {/* a list, not a <table>: .cv-prose table styles would restyle the rows */}
          <ul className="flex flex-col divide-y divide-cv-border" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {lines.map((l, i) => (
              <li key={l.platform} style={{ margin: 0, padding: 0 }}>
                <div className="px-5 py-5 sm:px-7">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="min-w-0">
                    <span className="font-semibold text-cv-text-primary">{l.platform}</span>
                    <span className="ml-2 text-caption text-cv-text-tertiary">{l.status}</span>
                  </div>
                  <div className={cn("shrink-0 font-mono text-body-lg font-semibold tabular-nums", l === best && l.amount > 0 ? "text-cv-accent" : l.amount > 0 ? "text-cv-text-primary" : "text-cv-text-tertiary")}>
                    {formatUsd(l.amount)}
                  </div>
                </div>
                <div className="relative mt-2.5 h-2.5 overflow-hidden rounded-full bg-cv-bg-deep" aria-hidden>
                  {/* range underlay, then the typical value */}
                  <span className="absolute inset-y-0 rounded-full bg-cv-gold/20" style={{ left: `${(l.low / max) * 100}%`, width: `${((l.high - l.low) / max) * 100}%` }} />
                  <span
                    className={cn("animate-cv-fill absolute inset-y-0 left-0 rounded-full", l === best && l.amount > 0 ? "bg-cv-accent" : "bg-cv-text-tertiary")}
                    style={{ width: `${(l.amount / max) * 100}%`, animationDelay: `${i * 0.4}s` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-caption">
                  <span className="text-cv-text-secondary">{l.detail}</span>
                  {l.amount > 0 ? (
                    <span className="font-mono tabular-nums text-cv-text-tertiary">
                      {formatUsd(l.low)}–{formatUsd(l.high)}
                    </span>
                  ) : null}
                </div>
                {l.href ? (
                  <Link href={l.href} data-plain className="mt-2 inline-flex items-center gap-1 text-caption font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                    {l.linkLabel}
                    <ArrowRight className="size-3" aria-hidden />
                  </Link>
                ) : null}
                </div>
              </li>
            ))}
          </ul>
          {note ? <div className="border-t border-dashed border-cv-border-strong bg-cv-bg-deep px-5 py-4 text-body text-cv-text-secondary sm:px-7">{note}</div> : null}
        </div>
      </InViewMotion>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}

/* ── The length rule: which programs pay at which video length ───────── */

const LENGTHS = [
  { label: "0:30", seconds: 30 },
  { label: "0:45", seconds: 45 },
  { label: "1:01", seconds: 61 },
  { label: "1:30", seconds: 90 },
];

const PROGRAMS: { name: string; pays: (s: number) => boolean; note: string }[] = [
  { name: "TikTok Creator Rewards", pays: (s) => s >= RULES.minSeconds, note: "Only videos of a minute or more" },
  { name: "YouTube Shorts ads", pays: () => true, note: "Any Short, up to 3 minutes" },
  { name: "Instagram Reels", pays: () => false, note: "No per-view pay at any length" },
];

export function LengthRule({ caption }: { caption?: string }): React.ReactElement {
  return (
    <figure>
      <div
        role="img"
        aria-label="Which programs pay at each video length. TikTok Creator Rewards pays only at 1:01 and 1:30. YouTube Shorts pays at all four lengths. Instagram Reels pays per view at none."
        className="overflow-x-auto rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:p-7"
      >
        <div className="grid min-w-[440px] grid-cols-[minmax(9rem,1.4fr)_repeat(4,minmax(0,1fr))] gap-x-2 gap-y-3">
          <span />
          {LENGTHS.map((l) => (
            <span key={l.label} className="text-center font-mono text-caption text-cv-text-tertiary">
              {l.label}
            </span>
          ))}
          {PROGRAMS.map((p) => (
            <div key={p.name} className="contents">
              <div className="min-w-0 self-center">
                <div className="text-body font-semibold text-cv-text-primary">{p.name}</div>
                <div className="text-caption text-cv-text-tertiary">{p.note}</div>
              </div>
              {LENGTHS.map((l) => {
                const ok = p.pays(l.seconds);
                return (
                  <span
                    key={l.label}
                    className={cn(
                      "flex h-11 items-center justify-center rounded-md border",
                      ok ? "border-cv-success/30 bg-cv-success/10 text-cv-success" : "border-cv-border bg-cv-bg-deep text-cv-text-disabled",
                    )}
                  >
                    {ok ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : <Minus className="size-4" aria-hidden />}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">
        {caption ?? "Per-view pay by video length. TikTok's line is its US Creator Rewards terms: “at least 1 minute.”"}
      </figcaption>
    </figure>
  );
}
