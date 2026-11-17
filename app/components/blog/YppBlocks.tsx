import { THRESHOLDS } from "@/lib/content/shorts-pay";
import { YPP } from "@/lib/content/youtube-pay";
import {
  APPLY_STEPS,
  REVIEW,
  SHORTS_NOT_EARNING,
  SHORTS_VIEWS_EXCLUDED,
  WATCH_HOURS_EXCLUDED,
  YPP_2027,
  YPP_BASICS,
  YPP_CHECKED,
  YPP_SOURCES,
  shortsPerDay,
  viewsForHours,
} from "@/lib/content/ypp";
import { cn } from "@/lib/utils";
import { Check, X } from "lucide-react";

// MDX blocks for "YouTube Monetization Requirements". Registered in
// mdx-components.tsx. Thresholds come from lib/content/youtube-pay.ts and
// lib/content/shorts-pay.ts (shared with the two money calculators); the rest
// from lib/content/ypp.ts. Divs instead of lists and tables, so .cv-prose list
// and table styles never reach them.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";
const n = (x: number): string => x.toLocaleString("en-US");
const m = (x: number): string => `${x / 1_000_000}M`;
const day = (iso: string): string => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const CHECKED = new Date(`${YPP_CHECKED}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const fan = THRESHOLDS.find((t) => t.id === "expanded")!;
const ads = THRESHOLDS.find((t) => t.id === "ads")!;
const ads2027 = THRESHOLDS.find((t) => t.id === "ads2027")!;

/* ── The two tiers, today and from Feb 2027 ──────────────────────────── */

const TIERS = [
  {
    name: "Fan funding tier",
    unlocks: "Channel memberships, Super Chat, Super Thanks, Super Stickers and YouTube Shopping",
    subs: YPP.fanSubs,
    extra: `${YPP.fanUploads} public uploads in the last 90 days`,
    hours: YPP.fanWatchHours,
    shorts: fan.views90d,
    note: "No change in 2027",
    gold: false,
  },
  {
    name: "Ad revenue tier",
    unlocks: "A share of ad and YouTube Premium revenue on long videos and Shorts, plus everything above",
    subs: YPP.subs,
    extra: null,
    hours: YPP.watchHours,
    shorts: ads.views90d,
    note: `New creators from ${day(YPP.changeDate)}: ${n(YPP.watchHours2027)} hours or ${m(ads2027.views90d)} Shorts views`,
    gold: true,
  },
];

export function YppTiers(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {TIERS.map((t) => (
          <div key={t.name} className={cn("flex flex-col gap-4 rounded-lg border bg-cv-bg-surface p-5", t.gold ? "border-cv-gold-muted" : "border-cv-border")}>
            <div className="flex flex-col gap-1">
              <span className={cn("text-title font-semibold", t.gold ? "text-cv-accent" : "text-cv-text-primary")}>{t.name}</span>
              <span className="text-caption leading-relaxed text-cv-text-secondary">{t.unlocks}</span>
            </div>
            <div className="flex flex-col gap-2 border-t border-cv-border pt-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className={LABEL}>Subscribers</span>
                <span className="font-mono text-body font-semibold tabular-nums text-cv-text-primary">{n(t.subs)}</span>
              </div>
              {t.extra ? (
                <div className="flex items-baseline justify-between gap-3">
                  <span className={LABEL}>And</span>
                  <span className="text-right text-body text-cv-text-primary">{t.extra}</span>
                </div>
              ) : null}
              <div className="flex items-baseline justify-between gap-3">
                <span className={LABEL}>Plus</span>
                <span className="text-right font-mono text-body tabular-nums text-cv-text-primary">{n(t.hours)} watch hours / 12 mo</span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className={LABEL}>Or</span>
                <span className="text-right font-mono text-body tabular-nums text-cv-text-primary">{m(t.shorts)} Shorts views / 90 days</span>
              </div>
            </div>
            <span className={cn("mt-auto rounded-md px-3 py-2 text-caption", t.gold ? "bg-cv-accent-wash text-cv-text-primary" : "bg-cv-bg-elevated text-cv-text-secondary")}>{t.note}</span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        From YouTube Help&apos;s Partner Program and expanded Partner Program pages and its February 2027 changes page, checked {CHECKED}. Watch hours are public long-form hours; Shorts views are
        public Shorts views in the Shorts feed.
      </figcaption>
    </figure>
  );
}

/* ── The six basics ──────────────────────────────────────────────────── */

export function YppBasics(): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2">
      {YPP_BASICS.map((b, i) => (
        <div key={b.title} className="flex gap-3 bg-cv-bg-surface p-4">
          <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-body font-semibold text-cv-text-primary">{b.title}</span>
            <span className="text-caption leading-relaxed text-cv-text-secondary">{b.body}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── What counts and what doesn't ────────────────────────────────────── */

export function YppCounts(): React.ReactElement {
  const cols = [
    { title: "Counts toward 4,000 hours", yes: ["Watch time on public long videos", "Livestreams saved as a public video"], no: WATCH_HOURS_EXCLUDED },
    { title: "Counts toward Shorts views", yes: ["Views of public Shorts in the Shorts feed"], no: SHORTS_VIEWS_EXCLUDED },
    { title: "Earns from the Shorts pool", yes: ["Engaged views of original Shorts"], no: SHORTS_NOT_EARNING },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      {cols.map((c) => (
        <div key={c.title} className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
          <span className="text-body font-semibold text-cv-text-primary">{c.title}</span>
          <div className="flex flex-col gap-2">
            {c.yes.map((y) => (
              <span key={y} className="flex gap-2 text-caption leading-relaxed text-cv-text-primary">
                <Check className="mt-0.5 size-3.5 shrink-0 text-cv-success" strokeWidth={3} aria-label="Counts:" />
                {y}
              </span>
            ))}
            {c.no.map((x) => (
              <span key={x} className="flex gap-2 text-caption leading-relaxed text-cv-text-secondary">
                <X className="mt-0.5 size-3.5 shrink-0 text-cv-danger" strokeWidth={3} aria-label="Doesn't count:" />
                {x}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── What 4,000 and 8,000 hours mean in views ────────────────────────── */

const LENGTHS = [
  { label: "8-minute video", minutes: 8, retention: 0.4 },
  { label: "12-minute video", minutes: 12, retention: 0.35 },
  { label: "20-minute video", minutes: 20, retention: 0.3 },
];

export function HoursMath(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <div className="grid min-w-[600px] grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          {["Video", "Watched per view", `${n(YPP.watchHours)} hours`, `${n(YPP.watchHours2027)} hours`].map((h, i) => (
            <div key={h} className={cn("border-b border-cv-border bg-cv-bg-elevated px-4 py-3", i && "border-l", LABEL)}>
              {h}
            </div>
          ))}
          {LENGTHS.map((l, i) => {
            const avg = l.minutes * l.retention;
            return (
              <div key={l.label} className="contents">
                <div className={cn("px-4 py-3 text-body font-medium text-cv-text-primary", i && "border-t border-cv-border")}>
                  {l.label}
                  <span className="block text-caption font-normal text-cv-text-tertiary">{Math.round(l.retention * 100)}% average view</span>
                </div>
                <div className={cn("border-l border-cv-border px-4 py-3 font-mono text-body tabular-nums text-cv-text-secondary", i && "border-t")}>{avg.toFixed(1)} min</div>
                <div className={cn("border-l border-cv-border px-4 py-3 font-mono text-body tabular-nums text-cv-text-primary", i && "border-t")}>{n(viewsForHours(YPP.watchHours, avg))} views</div>
                <div className={cn("border-l border-cv-border px-4 py-3 font-mono text-body tabular-nums text-cv-accent", i && "border-t")}>{n(viewsForHours(YPP.watchHours2027, avg))} views</div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Fan funding", views: fan.views90d },
          { label: "Ad revenue today", views: ads.views90d },
          { label: "Ad revenue, new creators 2027", views: ads2027.views90d },
        ].map((s) => (
          <div key={s.label} className="flex flex-col gap-1 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
            <span className={LABEL}>{s.label}</span>
            <span className="font-mono text-title font-semibold tabular-nums text-cv-text-primary">{n(shortsPerDay(s.views))}</span>
            <span className="text-caption text-cv-text-secondary">Shorts views a day for 90 days ({m(s.views)})</span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Views needed in 12 months: watch hours × 60 ÷ minutes watched per view. The view lengths are examples, not benchmarks; your own average view duration is in YouTube Studio under
        Analytics.
      </figcaption>
    </figure>
  );
}

/* ── Applying ────────────────────────────────────────────────────────── */

export function ApplySteps(): React.ReactElement {
  return (
    <div className="flex flex-col divide-y divide-cv-border rounded-lg border border-cv-border bg-cv-bg-surface">
      {APPLY_STEPS.map((s, i) => (
        <div key={s.title} className="flex gap-4 p-4 sm:p-5">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-cv-border-strong font-mono text-caption text-cv-text-primary">{i + 1}</span>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-body font-semibold text-cv-text-primary">{s.title}</span>
            <span className="text-caption leading-relaxed text-cv-text-secondary">{s.body}</span>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-x-6 gap-y-2 bg-cv-bg-elevated p-4 sm:p-5">
        {[
          { k: "Review", v: REVIEW.typical },
          { k: "Appeal a rejection", v: `within ${REVIEW.appealDays} days` },
          { k: "Re-apply", v: `after ${REVIEW.reapplyDays} days (${REVIEW.reapplyLaterDays} after a second try)` },
        ].map((x) => (
          <span key={x.k} className="text-caption text-cv-text-secondary">
            <span className="font-semibold text-cv-text-primary">{x.k}:</span> {x.v}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── 2026–2027 timeline ──────────────────────────────────────────────── */

const TIMELINE = [
  { date: YPP_2027.announced, title: "YouTube announces the 2027 changes", body: "Higher entry bars for ad revenue, a monthly Shorts views test for Shorts earnings and new activity rules." },
  { date: YPP_2027.termsBy, title: "Deadline to accept the updated terms", body: "In YouTube Studio, under Earn. Partners who don't accept stop earning from those features on February 1, but stay in the program and can accept later." },
  {
    date: YPP_2027.date,
    title: "New entry bars for new creators",
    body: `${n(YPP.subs)} subscribers plus ${n(YPP.watchHours2027)} watch hours in 365 days or ${m(YPP_2027.shortsViews)} Shorts views in 90 days. Channels already in the program keep their status.`,
  },
  {
    date: YPP_2027.date,
    title: "Shorts earnings need 10M views every month",
    body: `To earn from the Shorts Creator Pool in a month, a channel needs ${m(YPP_2027.shortsPoolViews)} Shorts views over the last 90 days. Falling short doesn't remove you from the program or touch long-form earnings.`,
  },
];

export function YppTimeline(): React.ReactElement {
  return (
    <div className="relative flex flex-col gap-4 pl-6">
      <span className="absolute bottom-2 left-[7px] top-2 w-px bg-cv-border-strong" aria-hidden />
      {TIMELINE.map((t) => (
        <div key={t.title} className="relative flex flex-col gap-1">
          <span className="absolute -left-6 top-1.5 size-[15px] rounded-full border-2 border-cv-accent bg-cv-bg-deep" aria-hidden />
          <span className={LABEL}>{day(t.date)}</span>
          <span className="text-body font-semibold text-cv-text-primary">{t.title}</span>
          <span className="text-caption leading-relaxed text-cv-text-secondary">{t.body}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Sources ─────────────────────────────────────────────────────────── */

export function YppSources(): React.ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
      <span className={LABEL}>Sources · checked {CHECKED}</span>
      {YPP_SOURCES.map((s) => (
        <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="text-caption text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
          {s.label}
        </a>
      ))}
    </div>
  );
}
