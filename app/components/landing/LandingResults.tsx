"use client";

import { useId, useState } from "react";
import { ArrowRight, Check, Mail, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { LoginButton } from "../LoginButton";
import { HoverVideo } from "./HoverVideo";
import { PlatformMark, platformName } from "./PlatformMark";
import { Reveal } from "./Reveal";
import {
  RESULTS,
  STRIP_IDS,
  TICKER,
  visible,
  type FunnelResult,
  type GrowthResult,
  type InboxResult,
  type MonetizedResult,
  type Result,
  type VideoResult,
} from "./results-data";

/* "Posted. Watched. Paid." - the outcome section right under the hero: a
   ticker of wins, then a masonry wall mixing video results with milestone
   cards (monetized, views → buyers, growth, brand deal). Content lives in
   results-data.ts; unverified (sample) entries only render in development. */

/* ── Shared card pieces ─────────────────────────────────────────────── */

function CardShell({
  result,
  className,
  children,
  onActive,
}: {
  result: Result;
  className?: string;
  children: React.ReactNode;
  onActive?: (active: boolean) => void;
}): React.ReactElement {
  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border border-cv-border bg-cv-bg-elevated transition-[border-color] duration-base ease-cv hover:border-cv-border-strong sm:mb-4",
        className,
      )}
      onPointerEnter={(e) => e.pointerType === "mouse" && onActive?.(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && onActive?.(false)}
      onFocus={() => onActive?.(true)}
      onBlur={() => onActive?.(false)}
    >
      {children}
      {result.href ? (
        <a
          href={result.href}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute inset-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cv-accent"
        >
          <span className="sr-only">See this result on {platformName(result.platform)}</span>
        </a>
      ) : null}
    </article>
  );
}

function StatLabel({ result, label }: { result: Exclude<Result, VideoResult>; label: string }): React.ReactElement {
  return (
    <p className="flex items-start gap-2 font-mono text-caption font-medium uppercase [&>svg]:mt-px tracking-[0.08em] text-cv-text-tertiary">
      <PlatformMark platform={result.platform} />
      <span className="min-w-0 leading-snug">{label}</span>
    </p>
  );
}

const BIG = "font-display font-bold leading-none tracking-tight text-cv-text-primary tabular-nums";
const STAT_SHELL = "bg-gradient-to-b from-cv-bg-card to-cv-bg-elevated p-4 sm:p-5";

/* ── Card kinds ─────────────────────────────────────────────────────── */

function VideoCard({ r, last }: { r: VideoResult; last: boolean }): React.ReactElement {
  const [active, setActive] = useState(false);
  return (
    <CardShell result={r} onActive={setActive} className={cn(last && "grow")}>
      <HoverVideo
        sample={r.sample}
        showControl={false}
        active={active}
        className={cn(
          r.shape === "portrait" ? "aspect-[4/5]" : "aspect-square",
          // When this card stretches, the extra height goes to the footage.
          last && "grow",
          "[&>img]:transition-transform [&>img]:duration-slow [&>img]:ease-cv [&>video]:transition-[opacity,transform] [&>video]:ease-cv",
          "group-hover:[&>img]:scale-[1.03] group-hover:[&>video]:scale-[1.03] motion-reduce:group-hover:[&>img]:scale-100 motion-reduce:group-hover:[&>video]:scale-100",
        )}
      >
        <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-caption font-semibold text-white ring-1 ring-inset ring-white/15 backdrop-blur-md">
          <PlatformMark platform={r.platform} />
          {r.placement}
        </span>
        <span
          aria-hidden
          className="pointer-events-none absolute right-3 top-3 flex size-7 items-center justify-center rounded-full bg-black/40 text-white ring-1 ring-inset ring-white/20 backdrop-blur-md transition-opacity duration-base group-data-[playing=true]/video:opacity-0"
        >
          <Play className="ml-px size-3" fill="currentColor" />
        </span>
      </HoverVideo>
      <div className="p-4 sm:p-5">
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className={cn(BIG, "text-[clamp(1.6rem,2.6vw,2.1rem)]")}>{r.value}</span>
          <span className="text-body text-cv-text-secondary">{r.unit}</span>
        </p>
        {r.flow ? (
          <p className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-caption text-cv-text-secondary">
            {r.flow.from}
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <ArrowRight className="size-3 text-cv-accent" aria-label="led to" />
              <span className="text-cv-text-primary">{r.flow.to}</span>
            </span>
          </p>
        ) : null}
        <p className="mt-2 text-caption text-cv-text-tertiary">
          <span className="text-cv-text-secondary">{r.niche}</span> · {r.mode}
          {r.when ? <> · {r.when}</> : null}
        </p>
      </div>
    </CardShell>
  );
}

function MonetizedCard({ r, last }: { r: MonetizedResult; last: boolean }): React.ReactElement {
  return (
    <CardShell result={r} className={cn(STAT_SHELL, last && "grow")}>
      <StatLabel result={r} label={r.label} />
      <p className={cn(BIG, "mt-5 whitespace-nowrap text-[clamp(1.55rem,3.4vw,2.75rem)]")}>{r.value}</p>
      <p className="mt-2 text-label text-cv-text-secondary">{r.caption}</p>
      <ul className="mt-auto flex flex-col gap-3 pt-5">
        {r.checks.map((c) => (
          <li key={c.label}>
            <span className="flex items-center justify-between gap-2 text-caption text-cv-text-secondary">
              {c.label}
              {c.done ? <Check className="size-3.5 shrink-0 text-cv-accent" aria-label="reached" /> : null}
            </span>
            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-cv-border">
              <span className={cn("block h-full rounded-full bg-cv-accent", c.done ? "w-full" : "w-3/5")} />
            </span>
          </li>
        ))}
      </ul>
    </CardShell>
  );
}

function FunnelCard({ r, last }: { r: FunnelResult; last: boolean }): React.ReactElement {
  return (
    <CardShell result={r} className={cn(STAT_SHELL, last && "grow")}>
      <StatLabel result={r} label={r.label} />
      <p className={cn(BIG, "mt-5 whitespace-nowrap text-[clamp(1.55rem,3.4vw,2.75rem)]")}>{r.value}</p>
      <p className="mt-2 text-label text-cv-text-secondary">{r.caption}</p>
      <ol className="mt-auto flex flex-col gap-3 pt-5">
        {r.steps.map((s) => (
          <li key={s.label}>
            <span className="flex items-center justify-between gap-2 text-caption text-cv-text-secondary">
              {s.label}
              <span className="font-mono font-semibold text-cv-text-primary">{s.value}</span>
            </span>
            <span
              className="mt-1.5 block h-2 rounded-sm bg-gradient-to-r from-cv-gold to-cv-accent"
              style={{ width: `${Math.max(6, Math.min(100, s.pct))}%` }}
            />
          </li>
        ))}
      </ol>
    </CardShell>
  );
}

const SPARK_W = 200;
const SPARK_H = 64;

function sparkPath(points: number[]): { line: string; area: string; end: [number, number] } {
  const max = Math.max(...points, 1);
  const min = Math.min(...points);
  const step = points.length > 1 ? SPARK_W / (points.length - 1) : 0;
  const xy = points.map((p, i): [number, number] => [
    i * step,
    SPARK_H - 4 - ((p - min) / (max - min || 1)) * (SPARK_H - 8),
  ]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  return { line, area: `${line} L${SPARK_W} ${SPARK_H} L0 ${SPARK_H} Z`, end: xy[xy.length - 1] };
}

function GrowthCard({ r, last }: { r: GrowthResult; last: boolean }): React.ReactElement {
  const gradientId = useId();
  const { line, area, end } = sparkPath(r.points);
  return (
    <CardShell result={r} className={cn(STAT_SHELL, last && "grow")}>
      <StatLabel result={r} label={r.label} />
      <p className={cn(BIG, "mt-5 whitespace-nowrap text-[clamp(1.55rem,3.4vw,2.75rem)]")}>{r.value}</p>
      <p className="mt-2 text-label text-cv-text-secondary">{r.caption}</p>
      <div className="mt-auto pt-5">
      <svg viewBox={`0 0 ${SPARK_W} ${SPARK_H}`} className="block h-auto w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--cv-accent)", stopOpacity: 0.32 }} />
            <stop offset="1" style={{ stopColor: "var(--cv-accent)", stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="var(--cv-accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={end[0]} cy={end[1]} r={3.5} fill="var(--cv-accent)" />
      </svg>
      </div>
    </CardShell>
  );
}

function InboxCard({ r, last }: { r: InboxResult; last: boolean }): React.ReactElement {
  return (
    <CardShell result={r} className={cn(STAT_SHELL, last && "grow")}>
      <StatLabel result={r} label={r.label} />
      <div className="mt-4 rounded-lg border border-cv-border-strong bg-cv-bg-surface p-3.5">
        <p className="flex items-center justify-between gap-2 text-caption text-cv-text-tertiary">
          <span className="flex min-w-0 items-center gap-1.5">
            <Mail className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{r.from}</span>
          </span>
          <span className="shrink-0 font-mono">{r.time}</span>
        </p>
        <p className="mt-2 text-body font-semibold text-cv-text-primary">{r.subject}</p>
        <p className="mt-1 text-caption text-cv-text-secondary">{r.preview}</p>
      </div>
      <p className="mt-3 text-label text-cv-text-secondary">{r.caption}</p>
    </CardShell>
  );
}

/** `last`: the final card in its column stretches so every column ends on one line. */
function ResultCard({ r, last }: { r: Result; last: boolean }): React.ReactElement {
  switch (r.kind) {
    case "video":
      return <VideoCard r={r} last={last} />;
    case "monetized":
      return <MonetizedCard r={r} last={last} />;
    case "funnel":
      return <FunnelCard r={r} last={last} />;
    case "growth":
      return <GrowthCard r={r} last={last} />;
    case "inbox":
      return <InboxCard r={r} last={last} />;
  }
}

/* ── Masonry wall ───────────────────────────────────────────────────── */

/* Cards go, in data order, into whichever column is shortest so far (the
   Pinterest rule), using a height estimate per card at that layout's column
   width. Done per breakpoint, so phones (2), tablets (3) and desktops (4)
   each get balanced columns. */
function estimateHeight(r: Result, colWidth: number): number {
  switch (r.kind) {
    case "video":
      return (r.shape === "portrait" ? 1.25 : 1) * colWidth + 112 + (r.flow ? 24 : 0);
    case "monetized":
      return 262;
    case "funnel":
      return 312;
    case "growth":
      return 190 + 0.32 * (colWidth - 40);
    case "inbox":
      return colWidth < 220 ? 250 : 215;
  }
}

function splitColumns(items: readonly Result[], count: number, colWidth: number): Result[][] {
  const h = (r: Result): number => estimateHeight(r, colWidth) + 16;
  const total = (c: readonly Result[]): number => c.reduce((sum, r) => sum + h(r), 0);
  let columns: Result[][] = Array.from({ length: count }, () => []);
  const heights = new Array<number>(count).fill(0);
  for (const item of items) {
    const target = heights.indexOf(Math.min(...heights));
    columns[target].push(item);
    heights[target] += h(item);
  }

  // Then even the column ends out: keep the best single move or swap
  // between any two columns until nothing narrows the tallest-shortest gap.
  const spread = (cols: Result[][]): number => {
    const hs = cols.map(total);
    return Math.max(...hs) - Math.min(...hs);
  };
  for (let round = 0; round < 40; round++) {
    let best: Result[][] | null = null;
    let bestSpread = spread(columns) - 1;
    for (let p = 0; p < count; p++) {
      for (let q = 0; q < count; q++) {
        if (p === q) continue;
        for (const a of columns[p]) {
          for (const b of [null, ...columns[q]]) {
            const from = columns[p].filter((r) => r !== a).concat(b ? [b] : []);
            if (from.length === 0) continue;
            const to = columns[q].filter((r) => r !== b).concat(a);
            const next = columns.map((c, i) => (i === p ? from : i === q ? to : c));
            const sp = spread(next);
            if (sp < bestSpread) {
              bestSpread = sp;
              best = next;
            }
          }
        }
      }
    }
    if (!best) break;
    columns = best;
  }

  // Inside a column, keep the data-file order.
  const rank = new Map(items.map((r, i) => [r, i]));
  return columns.map((c) => [...c].sort((x, y) => (rank.get(x) ?? 0) - (rank.get(y) ?? 0)));
}

function Wall({
  results,
  count,
  colWidth,
  className,
}: {
  results: readonly Result[];
  count: number;
  colWidth: number;
  className: string;
}): React.ReactElement {
  const columns = splitColumns(results, count, colWidth);
  return (
    <div
      className={cn("gap-3 sm:gap-4", className)}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {columns.map((column, ci) => (
        <div key={ci} className="flex min-w-0 flex-col gap-3 sm:gap-4">
          {column.map((r, i) => (
            <ResultCard key={r.id} r={r} last={i === column.length - 1} />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ── Ticker ─────────────────────────────────────────────────────────── */

function Ticker(): React.ReactElement | null {
  const items = visible(TICKER);
  if (items.length === 0) return null;
  return (
    <div className="cv-marquee-pausable relative overflow-hidden border-y border-cv-border bg-cv-bg-surface/60 py-3.5 [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]">
      {/* Two identical runs; each item carries its own right padding so -50% loops without a jump. */}
      <div className="animate-cv-marquee flex w-max" style={{ "--cv-marquee-duration": "52s" } as React.CSSProperties}>
        {[0, 1].map((run) => (
          <ul key={run} className="flex" aria-hidden={run === 1 || undefined}>
            {items.map((t) => (
              <li
                key={t.id}
                className="inline-flex items-center gap-2 whitespace-nowrap pr-10 font-mono text-label text-cv-text-secondary sm:pr-14"
              >
                <PlatformMark platform={t.platform} />
                {t.lead ? <span>{t.lead}</span> : null}
                <span className="font-semibold text-cv-text-primary">{t.value}</span>
                {t.tail ? <span>{t.tail}</span> : null}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

function SampleNotice({ items }: { items: readonly { verified: boolean }[] }): React.ReactElement | null {
  if (!items.some((i) => !i.verified)) return null;
  return (
    <p className="mb-4 inline-flex items-center gap-2 rounded-md border border-dashed border-cv-gold-muted px-3 py-1.5 font-mono text-caption text-cv-accent">
      Sample data · hidden on the live site until each result is verified
    </p>
  );
}

/* ── Section ────────────────────────────────────────────────────────── */

export function LandingResults(): React.ReactElement | null {
  const results = visible(RESULTS);
  if (results.length === 0) return null;

  return (
    <section id="results" className="scroll-mt-24 pb-20 pt-6 sm:pb-24 sm:pt-10" aria-labelledby="results-heading">
      <Ticker />

      <div className="mx-auto max-w-page px-4 pt-14 sm:px-6 sm:pt-20 lg:px-10">
        <Reveal className="mb-10 flex flex-col gap-4 md:mb-12 md:flex-row md:items-end md:justify-between md:gap-10">
          <h2
            id="results-heading"
            className="font-display text-[clamp(2.3rem,6.4vw,3.75rem)] font-bold leading-[1.02] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Posted. Watched. <span className="text-cv-accent">Paid.</span>
          </h2>
          <p className="max-w-[380px] text-base leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Real channels, real numbers, and the mode that made each one. Views, followers, payouts and sales.
          </p>
        </Reveal>

        <SampleNotice items={results} />

        <Reveal delay={0.08}>
          <Wall results={results} count={2} colWidth={175} className="grid md:hidden" />
          <Wall results={results} count={3} colWidth={230} className="hidden md:grid lg:hidden" />
          <Wall results={results} count={4} colWidth={268} className="hidden lg:grid" />
        </Reveal>

        <div className="mt-4 flex flex-col-reverse items-start gap-4 border-t border-cv-border pt-6 sm:mt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-caption text-cv-text-tertiary">Results vary by niche, consistency and platform.</p>
          <LoginButton className="h-11 w-auto gap-2 whitespace-nowrap rounded-md border-0 bg-cv-accent px-5 text-body font-semibold text-cv-accent-ink shadow-glow hover:brightness-[1.08] md:w-auto dark:border-0 dark:hover:brightness-[1.08]">
            Make your first one
            <ArrowRight className="size-4" aria-hidden />
          </LoginButton>
        </div>
      </div>
    </section>
  );
}

/* ── Slim proof strip above pricing ─────────────────────────────────── */

function stripSummary(r: Result): { value: string; unit?: string; meta: string; poster?: string } {
  switch (r.kind) {
    case "video":
      return { value: r.value, unit: r.unit, meta: `${r.niche} · ${r.mode}`, poster: r.sample.poster };
    case "monetized":
      return { value: r.value, meta: r.caption };
    case "funnel":
      return { value: r.value, meta: r.caption };
    case "growth":
      return { value: r.value, meta: r.caption };
    case "inbox":
      return { value: r.subject, meta: r.caption };
  }
}

export function LandingResultsStrip(): React.ReactElement | null {
  const byId = new Map(visible(RESULTS).map((r) => [r.id, r]));
  const items = STRIP_IDS.map((id) => byId.get(id)).filter((r): r is Result => Boolean(r));
  if (items.length === 0) return null;

  return (
    <section aria-label="Results made with CreatVid" className="mx-auto max-w-page px-4 pt-6 sm:px-6 lg:px-10">
      <Reveal className="flex flex-col gap-4 rounded-2xl border border-cv-border bg-cv-bg-surface p-4 sm:p-5 lg:flex-row lg:items-center lg:gap-6">
        <p className="shrink-0 font-mono text-caption font-medium uppercase tracking-[0.12em] text-cv-text-tertiary lg:w-36">
          Made with CreatVid
        </p>
        <ul className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          {items.map((r) => {
            const s = stripSummary(r);
            return (
              <li key={r.id} className="relative flex min-w-0 items-center gap-3 rounded-xl border border-cv-border bg-cv-bg-elevated p-2.5 pr-3">
                {s.poster ? (
                  // eslint-disable-next-line @next/next/no-img-element -- small first-frame poster from R2
                  <img
                    src={s.poster}
                    alt=""
                    width={40}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="h-14 w-10 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <span className="flex h-14 w-10 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-card">
                    <PlatformMark platform={r.platform} className="size-4" />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="flex items-baseline gap-1.5">
                    <span className="truncate font-display text-section font-bold tracking-tight text-cv-text-primary tabular-nums">
                      {s.value}
                    </span>
                    {s.unit ? <span className="text-caption text-cv-text-secondary">{s.unit}</span> : null}
                  </span>
                  <span className="mt-0.5 block truncate text-caption text-cv-text-tertiary">{s.meta}</span>
                </span>
                {r.href ? (
                  <a
                    href={r.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute inset-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent"
                  >
                    <span className="sr-only">See this result</span>
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Reveal>
    </section>
  );
}
