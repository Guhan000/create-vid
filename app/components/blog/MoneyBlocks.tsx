import { InViewMotion } from "./InViewMotion";
import {
  COUNTRY_RPM,
  MIX_PRESETS,
  POOL_EXAMPLE,
  REGIONS,
  SOURCES,
  THRESHOLDS,
  blendedRpm,
  earnings,
  formatRpm,
  formatUsd,
  formatViews,
  normalizeMix,
  type AudienceMix,
} from "@/lib/content/shorts-pay";
import { toolPath } from "@/lib/content/tools";
import { cn } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

// MDX blocks for posts about Shorts money. Registered in mdx-components.tsx.
// Every number comes from lib/content/shorts-pay.ts, the same file the
// calculator reads, so the article and the tool always agree.

const CALC = toolPath("youtube-shorts-money-calculator");
const usd = (n: number): string => `$${n.toLocaleString("en-US")}`;

/* ── Pool split: YouTube's own worked example, step by step ──────────── */

function Bar({ parts, delay }: { parts: { pct: number; tone: string; label?: string }[]; delay: number }): React.ReactElement {
  return (
    <div className="flex h-9 w-full gap-0.5 overflow-hidden rounded-md bg-cv-bg-deep">
      {parts.map((p, i) => (
        <span
          key={i}
          className={cn("animate-cv-fill flex h-full items-center overflow-hidden whitespace-nowrap px-2.5 font-mono text-caption font-semibold", p.tone)}
          style={{ width: `${p.pct}%`, animationDelay: `${delay}s` }}
        >
          {p.label}
        </span>
      ))}
    </div>
  );
}

/**
 * YouTube's example from its Shorts monetization policy: $100K of ads in one
 * country, a music split, a 1% share of views and the 45% revenue share. The
 * third and fourth bars zoom into the 1% slice so it's visible at all.
 */
export function PoolSplit({ caption }: { caption?: string }): React.ReactElement {
  const e = POOL_EXAMPLE;
  const poolPct = (e.creatorPool / e.adRevenue) * 100;
  const steps = [
    {
      n: "1",
      title: "Ads shown between Shorts in one country, one month",
      value: usd(e.adRevenue),
      parts: [{ pct: 100, tone: "bg-cv-text-disabled text-cv-bg-deep", label: "All Shorts feed ad revenue" }],
    },
    {
      n: "2",
      title: "Part pays for music, the rest becomes the Creator Pool",
      value: usd(e.creatorPool),
      parts: [
        { pct: poolPct, tone: "bg-cv-gold text-cv-accent-ink", label: "Creator Pool" },
        { pct: 100 - poolPct, tone: "bg-cv-bg-card text-cv-text-tertiary", label: "Music" },
      ],
    },
    {
      n: "3",
      title: "You had 1% of engaged views, so 1% of the pool is yours",
      value: usd(e.allocated),
      parts: [
        { pct: 1.5, tone: "bg-cv-accent" },
        { pct: 98.5, tone: "bg-cv-gold/25 text-cv-text-tertiary", label: "Everyone else's views" },
      ],
    },
    {
      n: "4",
      title: "Zoomed into your 1%: you keep 45%",
      value: usd(e.payout),
      parts: [
        { pct: e.creatorCut * 100, tone: "bg-cv-accent text-cv-accent-ink", label: `You ${usd(e.payout)}` },
        { pct: 100 - e.creatorCut * 100, tone: "bg-cv-bg-card text-cv-text-tertiary", label: `YouTube ${usd(e.allocated - e.payout)}` },
      ],
    },
  ];

  return (
    <figure>
      <InViewMotion>
        <div
          role="img"
          aria-label={`YouTube's example: ${usd(e.adRevenue)} of Shorts feed ads; ${usd(e.musicShare)} goes to music licensing, leaving a ${usd(e.creatorPool)} Creator Pool. A creator with 1% of engaged views is allocated ${usd(e.allocated)} and keeps 45%, ${usd(e.payout)}.`}
          className="flex flex-col gap-6 rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:p-7"
        >
          {steps.map((s, i) => (
            <div key={s.n}>
              {i === 3 ? (
                // the zoom: lines from the 1% sliver out to the full width of the next bar
                <svg viewBox="0 0 100 14" preserveAspectRatio="none" className="-mt-4 mb-1 h-5 w-full" aria-hidden>
                  <path d="M0 0 L0 14 M1.5 0 L100 14" stroke="var(--cv-border-strong)" strokeWidth="0.4" strokeDasharray="1.2 1.2" vectorEffect="non-scaling-stroke" fill="none" />
                </svg>
              ) : null}
              <div className="mb-2 flex items-baseline justify-between gap-4">
                <div className="text-body text-cv-text-secondary">
                  <span className="mr-2 font-mono text-cv-text-tertiary">{s.n}</span>
                  {s.title}
                </div>
                <div className={cn("shrink-0 font-mono text-body-lg font-semibold tabular-nums", i === 3 ? "text-cv-accent" : "text-cv-text-primary")}>{s.value}</div>
              </div>
              <Bar parts={s.parts} delay={i * 1.1} />
            </div>
          ))}
        </div>
      </InViewMotion>
      <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">
        {caption ?? "YouTube's own example."}{" "}
        <a href={SOURCES.monetization.href} target="_blank" rel="noopener noreferrer" data-plain className="underline underline-offset-2">
          Source
        </a>
      </figcaption>
    </figure>
  );
}

/* ── Shorts RPM by country: a range chart ────────────────────────────── */

export function CountryRpmChart(): React.ReactElement {
  const max = 0.35;
  const ticks = [0, 0.1, 0.2, 0.3];
  return (
    <figure>
      <div className="rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:p-7">
        <div className="text-title font-semibold text-cv-text-primary">Shorts RPM by viewer country</div>
        <div className="text-caption text-cv-text-tertiary">USD per 1,000 views, creator&apos;s share. Bar spans the reported low to high.</div>
        {/* a list, not a <table>: .cv-prose table styles would restyle the rows */}
        <ul className="mt-5 flex flex-col gap-1.5" style={{ listStyle: "none", padding: 0 }}>
          {COUNTRY_RPM.map((c) => {
            const flip = c.high / max > 0.72;
            return (
              <li
                key={c.country}
                className="group grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]"
                style={{ margin: 0, padding: 0 }}
                title={`${c.country}: ${formatRpm(c.low)} to ${formatRpm(c.high)} per 1,000 views`}
              >
                <span className="truncate text-body text-cv-text-secondary">{c.country}</span>
                <span className="relative h-7">
                  {ticks.map((t) => (
                    <span key={t} className="absolute inset-y-0 w-px bg-cv-border" style={{ left: `${(t / max) * 100}%` }} aria-hidden />
                  ))}
                  <span
                    className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-cv-accent transition-[height] duration-fast group-hover:h-3.5"
                    style={{ left: `${(c.low / max) * 100}%`, width: `max(6px, ${((c.high - c.low) / max) * 100}%)` }}
                    aria-hidden
                  />
                  <span
                    className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap font-mono text-caption tabular-nums text-cv-text-primary"
                    style={flip ? { right: `${100 - (c.low / max) * 100}%`, paddingRight: 8 } : { left: `${(c.high / max) * 100}%`, paddingLeft: 8 }}
                  >
                    ${c.low.toFixed(2)}–${c.high.toFixed(2)}
                  </span>
                </span>
              </li>
            );
          })}
          <li className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]" style={{ margin: 0, padding: 0 }} aria-hidden>
            <span />
            <span className="relative h-5">
              {ticks.map((t, i) => (
                // narrow screens: label every other tick so they never touch
                <span
                  key={t}
                  className={cn("absolute font-mono text-caption text-cv-text-tertiary", i > 0 && "-translate-x-1/2", i % 2 === 0 && "hidden sm:inline")}
                  style={{ left: `${(t / max) * 100}%` }}
                >
                  ${t.toFixed(2)}
                </span>
              ))}
            </span>
          </li>
        </ul>
      </div>
      <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">
        Estimates compiled from creator reports, published June 2026.{" "}
        <a href={SOURCES.countryRpm.href} target="_blank" rel="noopener noreferrer" data-plain className="underline underline-offset-2">
          Source
        </a>
      </figcaption>
    </figure>
  );
}

/* ── Worked example: a channel's numbers, opened in the calculator ───── */

/** A scenario computed with the calculator's math. `mix` is a preset id or "top-europe-latam-southAsia" percentages. */
export function CalcExample({ title, views, mix, subs, note }: { title: string; views: number; mix: string; subs: number; note: string }): React.ReactElement {
  const preset = MIX_PRESETS.find((p) => p.id === mix);
  const parts = mix.split("-").map(Number);
  const m: AudienceMix = preset?.mix ?? { top: parts[0] ?? 0, europe: parts[1] ?? 0, latam: parts[2] ?? 0, southAsia: parts[3] ?? 0 };
  const norm = normalizeMix(m);
  const rpm = blendedRpm(m);
  const pay = earnings(views, rpm);
  const query = new URLSearchParams({ v: String(views), mix: REGIONS.map((r) => Math.round(m[r.id])).join("-"), subs: String(subs) });
  // Today's Shorts ad-revenue bar; a channel under it earns nothing from the pool yet.
  const bar = THRESHOLDS.find((t) => t.id === "ads");
  const eligible = !bar || (subs >= bar.subs && views * 3 >= bar.views90d);
  const audience = REGIONS.filter((r) => norm[r.id] >= 10)
    .map((r) => `${Math.round(norm[r.id])}% ${r.label}`)
    .join(" · ");

  return (
    <aside className="overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-surface">
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div className="p-5 sm:p-6">
          <div className="font-semibold text-cv-text-primary">{title}</div>
          <div className="mt-1 font-mono text-caption leading-relaxed text-cv-text-tertiary">
            {formatViews(views)} engaged views / month · {subs.toLocaleString("en-US")} subs
            <br />
            {audience}
          </div>
          <div className="mt-3 text-body text-cv-text-secondary">{note}</div>
        </div>
        <div className="flex flex-col justify-center border-t border-dashed border-cv-border-strong bg-cv-bg-deep p-5 sm:border-l sm:border-t-0 sm:p-6">
          <div className="text-caption text-cv-text-tertiary">{eligible ? "Likely per month" : "Not paid yet · once eligible"}</div>
          <div className={cn("font-display text-3xl font-bold tracking-tight tabular-nums", eligible ? "text-cv-accent" : "text-cv-text-secondary")}>
            {formatUsd(pay.mid)}
          </div>
          <div className="font-mono text-caption tabular-nums text-cv-text-tertiary">
            {formatUsd(pay.low)}–{formatUsd(pay.high)} · RPM {formatRpm(rpm.mid)}
          </div>
          <Link href={`${CALC}?${query.toString()}`} data-plain className="mt-3 inline-flex items-center gap-1 text-label font-semibold text-cv-text-primary underline-offset-4 hover:underline">
            Open in calculator
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </aside>
  );
}
