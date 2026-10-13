"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Select } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { trackGoal } from "@/lib/analytics/track";
import { formatRpm, formatUsd, formatViews } from "@/lib/content/shorts-pay";
import {
  DEFAULT_QUALIFIED_PCT,
  MARKETS,
  NICHES,
  RULES,
  SPLIT_PRESETS,
  monthsToFirstPayout,
  normalizeSplit,
  programRpm,
  qualifiedViews,
  rewards,
  tiktokRpm,
  viewsForTarget,
  type AudienceSplit,
  type MarketId,
} from "@/lib/content/tiktok-pay";
import { cn } from "@/lib/utils";
import { AlertTriangle, Check, Circle, Link2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type Mode = "earn" | "goal";
type State = {
  mode: Mode;
  views: number;
  longPct: number;
  qualifiedPct: number;
  split: AudienceSplit;
  niche: string;
  followers: number;
  videos: number;
  goal: number;
};

const DEFAULTS: State = {
  mode: "earn",
  views: 1_000_000,
  longPct: 80,
  qualifiedPct: DEFAULT_QUALIFIED_PCT,
  split: SPLIT_PRESETS[1].split,
  niche: "general",
  followers: 10_000,
  videos: 20,
  goal: 500,
};
const MARKET_IDS = MARKETS.map((m) => m.id);

/* Views slider runs on a log scale: 10K → 500M total views a month. */
const LOG_MIN = 4;
const LOG_MAX = Math.log10(5e8);
const toSlider = (v: number): number => Math.round(((Math.log10(Math.max(v, 10 ** LOG_MIN)) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 1000);
const fromSlider = (s: number): number => {
  const raw = 10 ** (LOG_MIN + (s / 1000) * (LOG_MAX - LOG_MIN));
  const step = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1);
  return Math.round(raw / step) * step;
};

const clampInt = (n: number, max: number, min = 0): number => (Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min);
const digitsOnly = (s: string): number => Number(s.replace(/[^\d]/g, ""));
const pct = (n: number): string => `${Math.round(n)}%`;

/* ── URL state: ?v=1000000&long=80&q=60&split=40-35-0-5-20&niche=finance&f=10000&n=20 ── */

export type CalculatorParams = Record<string, string | string[] | undefined>;

/** Parses a shared link's query (read on the server, so the first paint already shows those numbers). */
function fromParams(params: CalculatorParams): State {
  const get = (k: string): string | undefined => {
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const num = (k: string): number | null => {
    const raw = get(k);
    if (raw === undefined || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };
  const out: State = { ...DEFAULTS };
  if (get("mode") === "goal") out.mode = "goal";
  const v = num("v");
  if (v !== null && v > 0) out.views = clampInt(v, 10 ** 10);
  const long = num("long");
  if (long !== null) out.longPct = clampInt(long, 100);
  const q = num("q");
  if (q !== null) out.qualifiedPct = clampInt(q, 100, 10);
  const f = num("f");
  if (f !== null) out.followers = clampInt(f, 10 ** 9);
  const n = num("n");
  if (n !== null) out.videos = clampInt(n, 1000, 1);
  const g = num("goal");
  if (g !== null && g > 0) out.goal = clampInt(g, 10 ** 7);
  const niche = get("niche");
  if (niche && NICHES.some((x) => x.id === niche)) out.niche = niche;
  const parts = (get("split") ?? "").split("-").map(Number);
  if (parts.length === MARKET_IDS.length && parts.every((x) => x >= 0) && parts.some((x) => x > 0)) {
    out.split = Object.fromEntries(MARKET_IDS.map((id, i) => [id, clampInt(parts[i], 100)])) as AudienceSplit;
  }
  return out;
}

function toQuery(s: State): string {
  const p = new URLSearchParams();
  if (s.mode === "goal") p.set("mode", "goal");
  p.set(s.mode === "goal" ? "goal" : "v", String(s.mode === "goal" ? s.goal : s.views));
  p.set("long", String(s.longPct));
  p.set("q", String(s.qualifiedPct));
  p.set("split", MARKET_IDS.map((id) => Math.round(s.split[id])).join("-"));
  p.set("niche", s.niche);
  p.set("f", String(s.followers));
  p.set("n", String(s.videos));
  return p.toString();
}

/* ── Pieces ──────────────────────────────────────────────────────────── */

/** Dotted leader line between a label and its value, like a printed statement. */
function LedgerRow({ label, value, sub, strong, muted }: { label: React.ReactNode; value: string; sub?: string; strong?: boolean; muted?: boolean }): React.ReactElement {
  return (
    <div className="flex items-baseline gap-3 py-2">
      <span className={cn("min-w-0 text-body", strong ? "font-semibold text-cv-text-primary" : muted ? "text-cv-text-tertiary" : "text-cv-text-secondary")}>{label}</span>
      <span className="mb-1 min-w-4 flex-1 border-b border-dotted border-cv-border-strong" aria-hidden />
      <span className="shrink-0 text-right">
        <span className={cn("font-mono tabular-nums", strong ? "text-body-lg font-semibold text-cv-text-primary" : muted ? "text-body text-cv-text-tertiary" : "text-body text-cv-text-primary")}>{value}</span>
        {sub ? <span className="block font-mono text-caption tabular-nums text-cv-text-tertiary sm:ml-2 sm:inline">{sub}</span> : null}
      </span>
    </div>
  );
}

/** One tone per market group, brightest pays most; "everywhere else" is hatched-dim because it pays nothing. */
const SWATCH: Record<MarketId, string> = {
  us: "bg-cv-accent",
  europe: "bg-cv-accent/60",
  eastAsia: "bg-cv-accent/35",
  latam: "bg-cv-text-tertiary",
  other: "bg-cv-bg-card",
};

function SplitBar({ split }: { split: AudienceSplit }): React.ReactElement {
  const s = normalizeSplit(split);
  return (
    <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-cv-bg-deep" aria-hidden>
      {MARKETS.map((m) =>
        s[m.id] > 0 ? <span key={m.id} className={cn("h-full transition-[width] duration-base ease-cv", SWATCH[m.id])} style={{ width: `${s[m.id]}%` }} /> : null,
      )}
    </div>
  );
}

/** A labelled percent slider with its value on the right. */
function PercentSlider({ id, label, hint, value, min = 0, onChange }: { id: string; label: string; hint: React.ReactNode; value: number; min?: number; onChange: (n: number) => void }): React.ReactElement {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-label font-medium text-cv-text-primary">
          {label}
        </label>
        <span className="font-mono text-body tabular-nums text-cv-text-primary">{value}%</span>
      </div>
      <input id={id} type="range" min={min} max={100} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-describedby={`${id}-hint`} aria-valuetext={`${value}%`} className="cv-range" />
      <p id={`${id}-hint`} className="text-caption text-cv-text-tertiary">
        {hint}
      </p>
    </div>
  );
}

/* ── Calculator ──────────────────────────────────────────────────────── */

export function TikTokMoneyCalculator({ params = {} }: { params?: CalculatorParams }): React.ReactElement {
  const [state, setState] = useState<State>(() => fromParams(params));
  const [copied, setCopied] = useState(false);
  const firstRender = useRef(true);
  const { mode, views, longPct, qualifiedPct, split, niche, followers, videos, goal } = state;
  const set = (patch: Partial<State>): void => setState((s) => ({ ...s, ...patch }));

  // Once someone changes an input, the address follows, so it can be bookmarked or shared.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const t = window.setTimeout(() => window.history.replaceState(null, "", `?${toQuery(state)}`), 250);
    return () => window.clearTimeout(t);
  }, [state]);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const nicheFactor = NICHES.find((n) => n.id === niche)?.factor ?? 1;
  const rpm = useMemo(() => tiktokRpm(split, nicheFactor), [split, nicheFactor]);
  const norm = useMemo(() => normalizeSplit(split), [split]);
  const needed = viewsForTarget(goal, rpm, longPct, qualifiedPct);
  const totalViews = mode === "goal" ? needed.mid : views;
  const funnel = qualifiedViews(Number.isFinite(totalViews) ? totalViews : 0, longPct, qualifiedPct);
  const paidQualified = funnel.qualified * (1 - norm.other / 100);
  const monthly = rewards(funnel.qualified, rpm);
  const perVideo = videos > 0 ? funnel.qualified / videos : 0;
  const firstPayout = monthsToFirstPayout(monthly.mid);
  const effectiveRpm = funnel.views > 0 ? (monthly.mid / funnel.views) * 1000 : 0;
  const presetId = SPLIT_PRESETS.find((p) => MARKET_IDS.every((id) => p.split[id] === split[id]))?.id;
  const unreachable = mode === "goal" && !Number.isFinite(needed.mid);

  const checks = [
    { ok: followers >= RULES.followers, title: `${RULES.followers.toLocaleString("en-US")} followers`, detail: `You have ${followers.toLocaleString("en-US")}.` },
    { ok: funnel.views >= RULES.views30d, title: `${formatViews(RULES.views30d)} views in the last 30 days`, detail: `Assumes ${formatViews(funnel.views)} a month${mode === "goal" ? " (your goal pace)" : ""}.` },
    { ok: longPct > 0, title: "Videos at least 1 minute long", detail: longPct > 0 ? `${longPct}% of your views are on them.` : "None of your views are on eligible videos." },
    { ok: null, title: "18 or older, personal account, living in a program country", detail: "US, UK, Germany, France, Japan, South Korea, Brazil or Mexico." },
  ];

  async function copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${toQuery(state)}`);
      setCopied(true);
      trackGoal("tool_copy", { tool: "tiktok_money_calculator" });
    } catch {
      // Clipboard blocked: the address bar already holds the same link.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Inputs */}
      <section aria-label="Your account" className="flex min-w-0 flex-col gap-8 p-5 sm:p-8">
        <SegmentedControl<Mode>
          aria-label="What do you want to work out?"
          value={mode}
          onChange={(m) => set({ mode: m })}
          className="self-start"
          options={[
            { value: "earn", label: "What will I earn?" },
            { value: "goal", label: "Views for a goal" },
          ]}
        />

        {mode === "earn" ? (
          <Field id="tmc-views" label="Total video views per month" hint="In TikTok Studio → Analytics: total video views over the last 28 days.">
            <Input
              id="tmc-views"
              inputMode="numeric"
              autoComplete="off"
              value={views ? views.toLocaleString("en-US") : ""}
              onChange={(e) => set({ views: clampInt(digitsOnly(e.target.value), 10 ** 10) })}
              aria-describedby="tmc-views-hint"
              className="font-mono text-body-lg tabular-nums"
            />
            <input
              type="range"
              min={0}
              max={1000}
              value={toSlider(views)}
              onChange={(e) => set({ views: fromSlider(Number(e.target.value)) })}
              aria-label="Total views per month"
              aria-valuetext={`${formatViews(views)} views`}
              className="cv-range mt-1"
            />
            <div className="flex justify-between font-mono text-caption text-cv-text-tertiary" aria-hidden>
              <span>10K</span>
              <span>1M</span>
              <span>100M</span>
              <span>500M</span>
            </div>
          </Field>
        ) : (
          <Field id="tmc-goal" label="Monthly goal from Creator Rewards (USD)" hint="Before tax. Creator Rewards only, no gifts, Shop commissions or brand deals.">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-body-lg text-cv-text-tertiary">$</span>
              <Input
                id="tmc-goal"
                inputMode="numeric"
                autoComplete="off"
                value={goal ? goal.toLocaleString("en-US") : ""}
                onChange={(e) => set({ goal: clampInt(digitsOnly(e.target.value), 10 ** 7) })}
                aria-describedby="tmc-goal-hint"
                className="pl-7 font-mono text-body-lg tabular-nums"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[100, 500, 1000, 3000].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => set({ goal: g })}
                  className={cn(
                    "rounded-full border px-3 py-1 font-mono text-caption transition-colors duration-fast",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                    goal === g ? "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary" : "border-cv-border text-cv-text-secondary hover:text-cv-text-primary",
                  )}
                >
                  ${g.toLocaleString("en-US")}
                </button>
              ))}
            </div>
          </Field>
        )}

        <PercentSlider
          id="tmc-long"
          label="Views on videos over 1 minute"
          value={longPct}
          onChange={(n) => set({ longPct: n })}
          hint="Creator Rewards only pays on videos at least a minute long. Views on shorter videos earn nothing here."
        />

        <PercentSlider
          id="tmc-qualified"
          label="Views that qualify"
          value={qualifiedPct}
          min={10}
          onChange={(n) => set({ qualifiedPct: n })}
          hint={
            <>
              Unique For You views watched {RULES.forYouSeconds}+ seconds, not paid or promoted. Creators report 50–70%. Once you&apos;re in, the Creator Rewards dashboard shows your real number.
            </>
          }
        />

        <fieldset className="flex min-w-0 flex-col gap-4">
          <legend className="mb-2 text-label font-medium text-cv-text-primary">Where your viewers are</legend>
          <p className="text-caption text-cv-text-tertiary">TikTok Studio → Analytics shows where your viewers are. Creators report that views from outside the program&apos;s eight countries pay nothing.</p>
          <div className="flex flex-wrap gap-2">
            {SPLIT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={presetId === p.id}
                onClick={() => set({ split: p.split })}
                className={cn(
                  "rounded-full border px-3 py-1 text-caption font-medium transition-colors duration-fast",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                  presetId === p.id ? "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary" : "border-cv-border text-cv-text-secondary hover:text-cv-text-primary",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <SplitBar split={split} />
          <div className="flex flex-col gap-4">
            {MARKETS.map((m) => (
              <div key={m.id} className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-1">
                <label htmlFor={`tmc-split-${m.id}`} className="flex min-w-0 items-center gap-2 text-body text-cv-text-primary">
                  <span className={cn("size-2.5 shrink-0 rounded-xs border border-cv-border-strong", SWATCH[m.id])} aria-hidden />
                  <span className="truncate">{m.label}</span>
                  {m.id === "other" ? <span className="shrink-0 text-caption text-cv-text-tertiary">· $0</span> : null}
                </label>
                <span className="text-right font-mono text-body tabular-nums text-cv-text-primary">{pct(norm[m.id])}</span>
                <input
                  id={`tmc-split-${m.id}`}
                  type="range"
                  min={0}
                  max={100}
                  value={split[m.id]}
                  onChange={(e) => set({ split: { ...split, [m.id]: Number(e.target.value) } })}
                  aria-valuetext={`${pct(norm[m.id])} of views`}
                  className="cv-range col-span-2"
                />
              </div>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <Field id="tmc-niche" label="Niche" hint="Advertisers pay more around some topics.">
            <Select id="tmc-niche" value={niche} onChange={(e) => set({ niche: e.target.value })} aria-describedby="tmc-niche-hint">
              {NICHES.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label} {n.factor === 1 ? "" : `(${n.factor > 1 ? "+" : "−"}${Math.round(Math.abs(n.factor - 1) * 100)}%)`}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="tmc-videos" label="Videos over 1 min / month" hint="For the per-video minimum.">
            <Input
              id="tmc-videos"
              inputMode="numeric"
              autoComplete="off"
              value={String(videos)}
              onChange={(e) => set({ videos: clampInt(digitsOnly(e.target.value), 1000, 1) })}
              aria-describedby="tmc-videos-hint"
              className="font-mono tabular-nums"
            />
          </Field>
        </div>

        <Field id="tmc-followers" label="Followers" hint="Only used for the eligibility check.">
          <Input
            id="tmc-followers"
            inputMode="numeric"
            autoComplete="off"
            value={followers.toLocaleString("en-US")}
            onChange={(e) => set({ followers: clampInt(digitsOnly(e.target.value), 10 ** 9) })}
            aria-describedby="tmc-followers-hint"
            className="font-mono tabular-nums"
          />
        </Field>
      </section>

      {/* Statement */}
      <section aria-label="Estimate" className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep p-5 sm:p-8 lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-cv-border-strong pb-4">
          <p className="font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">Creator Rewards · estimate</p>
          <p className="font-mono text-caption text-cv-text-tertiary">per month</p>
        </div>

        <div className="py-6" aria-live="polite">
          {mode === "earn" ? (
            <>
              <p className="text-label text-cv-text-secondary">You&apos;d likely earn</p>
              <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatUsd(monthly.mid)}</p>
              <p className="mt-3 text-body text-cv-text-secondary">
                Range <span className="font-mono tabular-nums text-cv-text-primary">{formatUsd(monthly.low)}</span> to{" "}
                <span className="font-mono tabular-nums text-cv-text-primary">{formatUsd(monthly.high)}</span> for {formatViews(views)} total views.
              </p>
            </>
          ) : unreachable ? (
            <>
              <p className="text-label text-cv-text-secondary">To make {formatUsd(goal)} a month</p>
              <p className="mt-1 font-display text-[clamp(2rem,3vw+1rem,3rem)] font-bold leading-tight tracking-tight text-cv-text-secondary">No amount of views gets there</p>
              <p className="mt-3 text-body text-cv-text-secondary">With no views on videos over a minute, or no viewers in program countries, Creator Rewards pays nothing. Raise those first.</p>
            </>
          ) : (
            <>
              <p className="text-label text-cv-text-secondary">To make {formatUsd(goal)} a month you need about</p>
              <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatViews(needed.mid)}</p>
              <p className="mt-3 text-body text-cv-text-secondary">
                total views a month. Anywhere from <span className="font-mono tabular-nums text-cv-text-primary">{formatViews(needed.low)}</span> to{" "}
                <span className="font-mono tabular-nums text-cv-text-primary">{formatViews(needed.high)}</span>, depending on the month.
              </p>
            </>
          )}
        </div>

        {!unreachable ? (
          <>
            <div className="border-t border-dashed border-cv-border-strong pt-3">
              <p className="pb-1 pt-2 text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">From views to paid views</p>
              <LedgerRow label="Total views" value={formatViews(funnel.views)} />
              <LedgerRow label="On videos over 1 minute" value={formatViews(funnel.longViews)} sub={`× ${longPct}%`} />
              <LedgerRow label="Qualified" value={formatViews(funnel.qualified)} sub={`× ${qualifiedPct}%`} />
              <LedgerRow label="From program countries" value={formatViews(paidQualified)} sub={`× ${pct(100 - norm.other)}`} strong />
            </div>

            <div className="mt-4 border-t border-dashed border-cv-border-strong pt-3">
              <p className="pb-1 pt-2 text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Where it comes from</p>
              {MARKETS.map((m) => {
                const share = norm[m.id] / 100;
                if (share <= 0) return null;
                const q = funnel.qualified * share;
                const r = m.rpm.mid * nicheFactor;
                return (
                  <LedgerRow
                    key={m.id}
                    muted={m.id === "other"}
                    label={
                      <span className="inline-flex items-center gap-2">
                        <span className={cn("size-2 rounded-xs border border-cv-border-strong", SWATCH[m.id])} aria-hidden />
                        {m.label}
                      </span>
                    }
                    value={formatUsd((q / 1000) * r)}
                    sub={m.id === "other" ? "not paid" : `${formatViews(q)} × ${formatRpm(r)}`}
                  />
                );
              })}
              <div className="mt-2 border-t border-cv-border pt-2">
                <LedgerRow label="RPM, program countries" value={formatRpm(programRpm(split, nicheFactor))} sub="per 1K paid views" strong />
                <LedgerRow label="Per 1K total views" value={formatRpm(effectiveRpm)} sub="what your view counter earns" />
                {mode === "earn" ? <LedgerRow label="Per year at this pace" value={formatUsd(monthly.mid * 12)} /> : null}
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              {perVideo > 0 && perVideo < RULES.perVideoQualified ? (
                <p className="flex gap-2 rounded-md border border-cv-warning/30 bg-cv-warning/8 p-3 text-caption text-cv-warning">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span>
                    That&apos;s about {Math.round(perVideo).toLocaleString("en-US")} qualified views per video. A video earns nothing until it passes {RULES.perVideoQualified.toLocaleString("en-US")}, so fewer, stronger
                    videos would pay more than this estimate shows.
                  </span>
                </p>
              ) : null}
              {firstPayout !== null && firstPayout > 1 ? (
                <p className="text-caption text-cv-text-tertiary">
                  TikTok pays once your balance reaches ${RULES.payoutMin}. At this pace that takes about <span className="font-mono text-cv-text-secondary">{firstPayout}</span> months.
                </p>
              ) : firstPayout === 1 ? (
                <p className="text-caption text-cv-text-tertiary">
                  Above the ${RULES.payoutMin} minimum: paid around the {RULES.payoutDay}th of the following month.
                </p>
              ) : null}
            </div>
          </>
        ) : null}

        <div className="mt-6 border-t border-dashed border-cv-border-strong pt-5">
          <p className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Can you join Creator Rewards?</p>
          <ul className="mt-4 flex flex-col gap-3">
            {checks.map((c) => (
              <li key={c.title} className="flex gap-3">
                {c.ok === true ? (
                  <Check className="mt-0.5 size-4 shrink-0 text-cv-success" strokeWidth={2.5} aria-hidden />
                ) : c.ok === false ? (
                  <Circle className="mt-0.5 size-4 shrink-0 text-cv-text-disabled" strokeWidth={2} aria-hidden />
                ) : (
                  <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center font-mono text-caption text-cv-text-tertiary" aria-hidden>
                    ?
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-body text-cv-text-primary">
                    <span className="font-semibold">{c.title}</span>
                    <span className="sr-only">{c.ok === true ? ": met." : c.ok === false ? ": not yet." : ": check this yourself."}</span>
                  </p>
                  <p className="text-caption text-cv-text-tertiary">{c.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
          <Button variant="secondary" size="sm" icon={copied ? <Check /> : <Link2 />} onClick={() => void copyLink()}>
            {copied ? "Link copied" : "Copy link to this estimate"}
          </Button>
          <p className="text-caption text-cv-text-tertiary">Estimates, not a promise. TikTok doesn&apos;t publish its rates.</p>
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "tiktok_money_calculator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Only videos over a minute pay. Make them faster.</p>
          <p className="mt-1 text-body text-cv-text-secondary">Pick 90 seconds in CreatVid and get a scripted, voiced, captioned vertical video that clears TikTok&apos;s one-minute rule.</p>
        </div>
        <ModeGenerateButton href="/dashboard/create/faceless" size="md">
          Make a 90s video
        </ModeGenerateButton>
      </div>
    </div>
  );
}
