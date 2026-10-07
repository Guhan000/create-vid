"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { trackGoal } from "@/lib/analytics/track";
import {
  MIX_PRESETS,
  REGIONS,
  THRESHOLDS,
  blendedRpm,
  earnings,
  formatRpm,
  formatUsd,
  formatViews,
  normalizeMix,
  viewsForTarget,
  type AudienceMix,
  type RegionId,
} from "@/lib/content/shorts-pay";
import { cn } from "@/lib/utils";
import { Check, Circle, Link2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type Mode = "earn" | "goal";
type State = { mode: Mode; views: number; mix: AudienceMix; subs: number; goal: number };

const DEFAULTS: State = { mode: "earn", views: 1_000_000, mix: MIX_PRESETS[1].mix, subs: 1_000, goal: 500 };
const REGION_IDS = REGIONS.map((r) => r.id);

/* Views slider runs on a log scale: 10K → 1B engaged views a month. */
const LOG_MIN = 4;
const LOG_MAX = 9;
const toSlider = (v: number): number => Math.round(((Math.log10(Math.max(v, 10 ** LOG_MIN)) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 1000);
const fromSlider = (s: number): number => {
  const raw = 10 ** (LOG_MIN + (s / 1000) * (LOG_MAX - LOG_MIN));
  const step = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1);
  return Math.round(raw / step) * step;
};

const clampInt = (n: number, max: number): number => (Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0);
const digitsOnly = (s: string): number => Number(s.replace(/[^\d]/g, ""));

/* ── URL state: ?v=1000000&mix=30-20-25-25&subs=1000&goal=500&mode=goal ── */

export type CalculatorParams = Record<string, string | string[] | undefined>;

/** Parses a shared link's query (read on the server, so the first paint already shows those numbers). */
function fromParams(params: CalculatorParams): State {
  const get = (k: string): string | undefined => {
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const out: State = { ...DEFAULTS };
  if (get("mode") === "goal") out.mode = "goal";
  const v = Number(get("v"));
  if (v > 0) out.views = clampInt(v, 10 ** 10);
  const s = Number(get("subs"));
  if (get("subs") !== undefined && s >= 0) out.subs = clampInt(s, 10 ** 9);
  const g = Number(get("goal"));
  if (g > 0) out.goal = clampInt(g, 10 ** 7);
  const parts = (get("mix") ?? "").split("-").map(Number);
  if (parts.length === REGION_IDS.length && parts.every((n) => n >= 0) && parts.some((n) => n > 0)) {
    out.mix = Object.fromEntries(REGION_IDS.map((id, i) => [id, clampInt(parts[i], 100)])) as AudienceMix;
  }
  return out;
}

function toQuery(s: State): string {
  const p = new URLSearchParams();
  if (s.mode === "goal") p.set("mode", "goal");
  p.set(s.mode === "goal" ? "goal" : "v", String(s.mode === "goal" ? s.goal : s.views));
  p.set("mix", REGION_IDS.map((id) => Math.round(s.mix[id])).join("-"));
  p.set("subs", String(s.subs));
  return p.toString();
}

/* ── Pieces ──────────────────────────────────────────────────────────── */

/** Dotted leader line between a label and its value, like a printed statement. */
function LedgerRow({ label, value, sub, strong }: { label: React.ReactNode; value: string; sub?: string; strong?: boolean }): React.ReactElement {
  return (
    <div className="flex items-baseline gap-3 py-2">
      <span className={cn("min-w-0 text-body", strong ? "font-semibold text-cv-text-primary" : "text-cv-text-secondary")}>{label}</span>
      <span className="mb-1 min-w-4 flex-1 border-b border-dotted border-cv-border-strong" aria-hidden />
      <span className="shrink-0 text-right">
        <span className={cn("font-mono tabular-nums", strong ? "text-body-lg font-semibold text-cv-text-primary" : "text-body text-cv-text-primary")}>{value}</span>
        {sub ? <span className="block font-mono text-caption tabular-nums text-cv-text-tertiary sm:ml-2 sm:inline">{sub}</span> : null}
      </span>
    </div>
  );
}

/** One tone per region, from the highest-paying (brightest) down. */
const SWATCH = ["bg-cv-accent", "bg-cv-accent/50", "bg-cv-text-tertiary", "bg-cv-text-disabled"];

/** The audience mix as one stacked bar, so the inputs read as a whole. */
function MixBar({ mix }: { mix: AudienceMix }): React.ReactElement {
  const m = normalizeMix(mix);
  return (
    <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-cv-bg-deep" aria-hidden>
      {REGIONS.map((r, i) =>
        m[r.id] > 0 ? <span key={r.id} className={cn("h-full transition-[width] duration-base ease-cv", SWATCH[i])} style={{ width: `${m[r.id]}%` }} /> : null,
      )}
    </div>
  );
}


/* ── Calculator ──────────────────────────────────────────────────────── */

export function ShortsMoneyCalculator({ params = {} }: { params?: CalculatorParams }): React.ReactElement {
  const [state, setState] = useState<State>(() => fromParams(params));
  const [copied, setCopied] = useState(false);
  const firstRender = useRef(true);
  const { mode, views, mix, subs, goal } = state;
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

  const rpm = useMemo(() => blendedRpm(mix), [mix]);
  const norm = useMemo(() => normalizeMix(mix), [mix]);
  const monthly = earnings(views, rpm);
  const needed = viewsForTarget(goal, rpm);
  const views90d = (mode === "goal" ? needed.mid : views) * 3;
  const presetId = MIX_PRESETS.find((p) => REGION_IDS.every((id) => p.mix[id] === mix[id]))?.id;

  async function copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${toQuery(state)}`);
      setCopied(true);
      trackGoal("tool_copy", { tool: "shorts_money_calculator" });
    } catch {
      // Clipboard blocked: the address bar already holds the same link.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Inputs */}
      <section aria-label="Your channel" className="flex flex-col gap-8 p-5 sm:p-8">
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
          <Field id="smc-views" label="Engaged Shorts views per month" hint="In YouTube Studio: Analytics → Content → Shorts → Engaged views.">
            <Input
              id="smc-views"
              inputMode="numeric"
              autoComplete="off"
              value={views ? views.toLocaleString("en-US") : ""}
              onChange={(e) => set({ views: clampInt(digitsOnly(e.target.value), 10 ** 10) })}
              aria-describedby="smc-views-hint"
              className="font-mono text-body-lg tabular-nums"
            />
            <input
              type="range"
              min={0}
              max={1000}
              value={toSlider(views)}
              onChange={(e) => set({ views: fromSlider(Number(e.target.value)) })}
              aria-label="Engaged views per month"
              aria-valuetext={`${formatViews(views)} views`}
              className="cv-range mt-1"
            />
            <div className="flex justify-between font-mono text-caption text-cv-text-tertiary" aria-hidden>
              <span>10K</span>
              <span>1M</span>
              <span>100M</span>
              <span>1B</span>
            </div>
          </Field>
        ) : (
          <Field id="smc-goal" label="Monthly goal from Shorts ads (USD)" hint="Before tax. Shorts ad revenue only, no sponsors or memberships.">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-body-lg text-cv-text-tertiary">$</span>
              <Input
                id="smc-goal"
                inputMode="numeric"
                autoComplete="off"
                value={goal ? goal.toLocaleString("en-US") : ""}
                onChange={(e) => set({ goal: clampInt(digitsOnly(e.target.value), 10 ** 7) })}
                aria-describedby="smc-goal-hint"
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

        <fieldset className="flex min-w-0 flex-col gap-4">
          <legend className="mb-2 text-label font-medium text-cv-text-primary">Where your viewers are</legend>
          <p className="text-caption text-cv-text-tertiary">Analytics → Audience → Top geographies. Pick a preset or set your own split.</p>
          <div className="flex flex-wrap gap-2">
            {MIX_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={presetId === p.id}
                onClick={() => set({ mix: p.mix })}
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
          <MixBar mix={mix} />
          <div className="flex flex-col gap-4">
            {REGIONS.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-1">
                <label htmlFor={`smc-mix-${r.id}`} className="flex min-w-0 items-center gap-2 text-body text-cv-text-primary">
                  <span className={cn("size-2.5 shrink-0 rounded-xs", SWATCH[i])} aria-hidden />
                  <span className="truncate">{r.label}</span>
                </label>
                <span className="text-right font-mono text-body tabular-nums text-cv-text-primary">{Math.round(norm[r.id])}%</span>
                <input
                  id={`smc-mix-${r.id}`}
                  type="range"
                  min={0}
                  max={100}
                  value={mix[r.id]}
                  onChange={(e) => set({ mix: { ...mix, [r.id as RegionId]: Number(e.target.value) } })}
                  aria-valuetext={`${Math.round(norm[r.id])}% of views`}
                  className="cv-range col-span-2"
                />
              </div>
            ))}
          </div>
        </fieldset>

        <Field id="smc-subs" label="Subscribers" hint="Only used for the eligibility check.">
          <Input
            id="smc-subs"
            inputMode="numeric"
            autoComplete="off"
            value={subs.toLocaleString("en-US")}
            onChange={(e) => set({ subs: clampInt(digitsOnly(e.target.value), 10 ** 9) })}
            aria-describedby="smc-subs-hint"
            className="font-mono tabular-nums"
          />
        </Field>
      </section>

      {/* Statement */}
      <section aria-label="Estimate" className="flex flex-col border-t border-cv-border bg-cv-bg-deep p-5 sm:p-8 lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-cv-border-strong pb-4">
          <p className="font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">Shorts feed ads · estimate</p>
          <p className="font-mono text-caption text-cv-text-tertiary">per month</p>
        </div>

        <div className="py-6" aria-live="polite">
          {mode === "earn" ? (
            <>
              <p className="text-label text-cv-text-secondary">You&apos;d likely earn</p>
              <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatUsd(monthly.mid)}</p>
              <p className="mt-3 text-body text-cv-text-secondary">
                Range <span className="font-mono tabular-nums text-cv-text-primary">{formatUsd(monthly.low)}</span> to{" "}
                <span className="font-mono tabular-nums text-cv-text-primary">{formatUsd(monthly.high)}</span> for {formatViews(views)} engaged views.
              </p>
            </>
          ) : (
            <>
              <p className="text-label text-cv-text-secondary">To make {formatUsd(goal)} a month you need about</p>
              <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatViews(needed.mid)}</p>
              <p className="mt-3 text-body text-cv-text-secondary">
                engaged views a month. Anywhere from <span className="font-mono tabular-nums text-cv-text-primary">{formatViews(needed.low)}</span> to{" "}
                <span className="font-mono tabular-nums text-cv-text-primary">{formatViews(needed.high)}</span>, depending on the month.
              </p>
            </>
          )}
        </div>

        <div className="border-t border-dashed border-cv-border-strong pt-3">
          <p className="pb-1 pt-2 text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Where it comes from</p>
          {REGIONS.map((r, i) => {
            const share = norm[r.id] / 100;
            const regionViews = (mode === "goal" ? needed.mid : views) * share;
            return share > 0 ? (
              <LedgerRow
                key={r.id}
                label={
                  <span className="inline-flex items-center gap-2">
                    <span className={cn("size-2 rounded-xs", SWATCH[i])} aria-hidden />
                    {r.label}
                  </span>
                }
                value={formatUsd((regionViews / 1000) * r.rpm.mid)}
                sub={`${formatViews(regionViews)} × ${formatRpm(r.rpm.mid)}`}
              />
            ) : null;
          })}
          <div className="mt-2 border-t border-cv-border pt-2">
            <LedgerRow label="Your blended RPM" value={formatRpm(rpm.mid)} sub="per 1K" strong />
            {mode === "earn" ? (
              <>
                <LedgerRow label="Per 1M engaged views" value={formatUsd(rpm.mid * 1000)} />
                <LedgerRow label="Per year at this pace" value={formatUsd(monthly.mid * 12)} />
              </>
            ) : null}
          </div>
        </div>

        <div className="mt-6 border-t border-dashed border-cv-border-strong pt-5">
          <p className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Can you earn this yet?</p>
          <p className="mt-1 text-caption text-cv-text-tertiary">
            Assumes {formatViews(views90d)} Shorts views over 90 days ({mode === "goal" ? "your goal pace" : "this month"} × 3).
          </p>
          <ul className="mt-4 flex flex-col gap-3">
            {THRESHOLDS.map((t) => {
              const ok = subs >= t.subs && views90d >= t.views90d;
              return (
                <li key={t.id} className="flex gap-3">
                  {ok ? (
                    <Check className="mt-0.5 size-4 shrink-0 text-cv-success" strokeWidth={2.5} aria-hidden />
                  ) : (
                    <Circle className="mt-0.5 size-4 shrink-0 text-cv-text-disabled" strokeWidth={2} aria-hidden />
                  )}
                  <div className="min-w-0">
                    <p className="text-body text-cv-text-primary">
                      <span className="font-semibold">{t.title}</span> <span className="text-cv-text-secondary">· {t.unlocks}</span>
                      <span className="sr-only">{ok ? ": you qualify." : ": not yet."}</span>
                    </p>
                    <p className="font-mono text-caption text-cv-text-tertiary">
                      {t.subs.toLocaleString("en-US")} subs + {formatViews(t.views90d)} views / 90 days
                    </p>
                    {t.note ? <p className="mt-0.5 text-caption text-cv-text-tertiary">{t.note}</p> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
          <Button variant="secondary" size="sm" icon={copied ? <Check /> : <Link2 />} onClick={() => void copyLink()}>
            {copied ? "Link copied" : "Copy link to this estimate"}
          </Button>
          <p className="text-caption text-cv-text-tertiary">Estimates, not a promise. Real payouts move month to month.</p>
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "shorts_money_calculator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">The math rewards volume. Make Shorts faster.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid writes the script, adds the voice, visuals and captions, so a daily upload schedule stops eating your evenings.</p>
        </div>
        <ModeGenerateButton href="/dashboard/create/faceless" size="md">
          Make a Short
        </ModeGenerateButton>
      </div>
    </div>
  );
}
