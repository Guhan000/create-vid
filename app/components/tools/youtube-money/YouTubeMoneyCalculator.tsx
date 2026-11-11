"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Select } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { trackGoal } from "@/lib/analytics/track";
import { formatRpm, formatUsd, formatViews, type Rpm } from "@/lib/content/shorts-pay";
import {
  MIX_PRESETS,
  NICHES,
  NICHE_BY_ID,
  REGIONS,
  REGION_IDS,
  SEASONS,
  YPP,
  channelRpm,
  earnings,
  monthsToHours,
  normalizeMix,
  viewsForTarget,
  yearlyWatchHours,
  type AudienceMix,
  type NicheId,
  type RegionId,
  type SeasonId,
} from "@/lib/content/youtube-pay";
import { cn } from "@/lib/utils";
import { Check, Circle, Link2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type Mode = "earn" | "goal";
type State = {
  mode: Mode;
  views: number;
  goal: number;
  niche: NicheId;
  mix: AudienceMix;
  season: SeasonId;
  /** Your own RPM from YouTube Studio, in cents (0 = not set). Cents keep the input an integer. */
  ownRpmCents: number;
  subs: number;
  /** Average view duration in minutes. */
  avd: number;
};

const DEFAULTS: State = {
  mode: "earn",
  views: 100_000,
  goal: 1_000,
  niche: "education",
  mix: MIX_PRESETS[0].mix,
  season: "typical",
  ownRpmCents: 0,
  subs: 1_000,
  avd: 4,
};

/* Views slider runs on a log scale: 1K → 100M long-form views a month. */
const LOG_MIN = 3;
const LOG_MAX = 8;
const toSlider = (v: number): number => Math.round(((Math.log10(Math.max(v, 10 ** LOG_MIN)) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 1000);
const fromSlider = (s: number): number => {
  const raw = 10 ** (LOG_MIN + (s / 1000) * (LOG_MAX - LOG_MIN));
  const step = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1);
  return Math.round(raw / step) * step;
};

const clampInt = (n: number, max: number, min = 0): number => (Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min);
const digitsOnly = (s: string): number => Number(s.replace(/[^\d]/g, ""));
const pct = (n: number): string => `${Math.round(n)}%`;
const hours = (n: number): string => Math.round(n).toLocaleString("en-US");

/* ── URL state: ?v=100000&niche=education&mix=70-10-5-5-5-5&s=q4&rpm=850&subs=1000&avd=4 ── */

function fromQuery(search: string): State | null {
  const p = new URLSearchParams(search);
  if (![...p.keys()].some((k) => ["v", "goal", "niche", "mix", "s", "rpm", "subs", "avd", "mode"].includes(k))) return null;
  const num = (k: string): number | null => {
    const raw = p.get(k);
    if (raw === null || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };
  const out: State = { ...DEFAULTS };
  if (p.get("mode") === "goal") out.mode = "goal";
  const v = num("v");
  if (v !== null && v > 0) out.views = clampInt(v, 10 ** 10);
  const g = num("goal");
  if (g !== null && g > 0) out.goal = clampInt(g, 10 ** 8);
  const niche = p.get("niche");
  if (niche && niche in NICHE_BY_ID) out.niche = niche as NicheId;
  const season = p.get("s");
  if (season && SEASONS.some((x) => x.id === season)) out.season = season as SeasonId;
  const rpm = num("rpm");
  if (rpm !== null) out.ownRpmCents = clampInt(rpm, 100_000);
  const subs = num("subs");
  if (subs !== null) out.subs = clampInt(subs, 10 ** 9);
  const avd = num("avd");
  if (avd !== null) out.avd = Math.min(180, Math.max(0, Math.round(avd * 10) / 10));
  const parts = (p.get("mix") ?? "").split("-").map(Number);
  if (parts.length === REGION_IDS.length && parts.every((x) => Number.isFinite(x) && x >= 0) && parts.some((x) => x > 0)) {
    out.mix = Object.fromEntries(REGION_IDS.map((id, i) => [id, clampInt(parts[i], 100)])) as AudienceMix;
  }
  return out;
}

function toQuery(s: State): string {
  const p = new URLSearchParams();
  if (s.mode === "goal") p.set("mode", "goal");
  p.set(s.mode === "goal" ? "goal" : "v", String(s.mode === "goal" ? s.goal : s.views));
  p.set("niche", s.niche);
  p.set("mix", REGION_IDS.map((id) => Math.round(s.mix[id])).join("-"));
  if (s.season !== "typical") p.set("s", s.season);
  if (s.ownRpmCents > 0) p.set("rpm", String(s.ownRpmCents));
  p.set("subs", String(s.subs));
  p.set("avd", String(s.avd));
  return p.toString();
}

/* ── Pieces ──────────────────────────────────────────────────────────── */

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

/** Brightest pays most. */
const SWATCH: Record<RegionId, string> = {
  us: "bg-cv-accent",
  anglo: "bg-cv-accent/70",
  europe: "bg-cv-accent/45",
  latam: "bg-cv-text-tertiary",
  southAsia: "bg-cv-text-disabled",
  other: "bg-cv-bg-card",
};

function MixBar({ mix }: { mix: AudienceMix }): React.ReactElement {
  const m = normalizeMix(mix);
  return (
    <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-cv-bg-deep" aria-hidden>
      {REGIONS.map((r) => (m[r.id] > 0 ? <span key={r.id} className={cn("h-full transition-[width] duration-base ease-cv", SWATCH[r.id])} style={{ width: `${m[r.id]}%` }} /> : null))}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }): React.ReactElement {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 pointer-coarse:py-2 text-caption font-medium transition-colors duration-fast",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        active ? "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary" : "border-cv-border text-cv-text-secondary hover:text-cv-text-primary",
      )}
    >
      {children}
    </button>
  );
}

/* ── Calculator ──────────────────────────────────────────────────────── */

export function YouTubeMoneyCalculator(): React.ReactElement {
  const [state, setState] = useState<State>(DEFAULTS);
  const [copied, setCopied] = useState(false);
  // The RPM box keeps what was typed ("6." mid-entry); the state holds cents.
  const [rpmText, setRpmText] = useState("");
  const touched = useRef(false);
  const { mode, views, goal, niche, mix, season, ownRpmCents, subs, avd } = state;
  const set = (patch: Partial<State>): void => {
    touched.current = true;
    setState((s) => ({ ...s, ...patch }));
  };

  // A shared link's numbers are read in the browser, so the page itself stays static and fast.
  useEffect(() => {
    const fromLink = fromQuery(window.location.search);
    if (!fromLink) return;
    const frame = window.requestAnimationFrame(() => {
      setState(fromLink);
      if (fromLink.ownRpmCents > 0) setRpmText((fromLink.ownRpmCents / 100).toFixed(2));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Once someone changes an input, the address follows, so it can be bookmarked or shared.
  useEffect(() => {
    if (!touched.current) return;
    const t = window.setTimeout(() => window.history.replaceState(null, "", `?${toQuery(state)}`), 250);
    return () => window.clearTimeout(t);
  }, [state]);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const nicheData = NICHE_BY_ID[niche];
  const seasonData = SEASONS.find((s) => s.id === season) ?? SEASONS[0];
  const norm = useMemo(() => normalizeMix(mix), [mix]);
  const ownRpm = ownRpmCents / 100;
  const rpm: Rpm = useMemo(
    () => (ownRpm > 0 ? { low: ownRpm, mid: ownRpm, high: ownRpm } : channelRpm(nicheData, mix, seasonData.factor)),
    [ownRpm, nicheData, mix, seasonData.factor],
  );
  const needed = viewsForTarget(goal, rpm);
  const monthlyViews = mode === "goal" ? (Number.isFinite(needed.mid) ? needed.mid : 0) : views;
  const monthly = earnings(monthlyViews, rpm);
  const presetId = MIX_PRESETS.find((p) => REGION_IDS.every((id) => p.mix[id] === mix[id]))?.id;
  const unreachable = mode === "goal" && !Number.isFinite(needed.mid);

  const watchHours = yearlyWatchHours(monthlyViews, avd);
  const toNow = monthsToHours(monthlyViews, avd, YPP.watchHours);
  const to2027 = monthsToHours(monthlyViews, avd, YPP.watchHours2027);
  const median = nicheData.median;

  const checks = [
    { ok: subs >= YPP.subs, title: `${YPP.subs.toLocaleString("en-US")} subscribers`, detail: `You have ${subs.toLocaleString("en-US")}.` },
    {
      ok: watchHours >= YPP.watchHours,
      title: `${YPP.watchHours.toLocaleString("en-US")} public watch hours in 12 months`,
      detail:
        watchHours >= YPP.watchHours
          ? `This pace banks about ${hours(watchHours)} a year${toNow && toNow > 1 ? `, enough in ${toNow} months` : ""}.`
          : `This pace banks about ${hours(watchHours)} a year. Raise views or watch time.`,
    },
    {
      ok: watchHours >= YPP.watchHours2027,
      title: `${YPP.watchHours2027.toLocaleString("en-US")} hours if you apply from Feb 1, 2027`,
      detail:
        watchHours >= YPP.watchHours2027
          ? `Covered${to2027 && to2027 > 1 ? ` after about ${to2027} months` : ""}. Channels already in the program keep their place.`
          : "New applicants from that date need double the hours. Channels already in keep their place.",
    },
  ];

  async function copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${toQuery(state)}`);
      setCopied(true);
      trackGoal("tool_copy", { tool: "youtube_money_calculator" });
    } catch {
      // Clipboard blocked: the address bar already holds the same link.
    }
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Inputs */}
      <section aria-label="Your channel" className="flex min-w-0 flex-col gap-8 p-5 sm:p-8">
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
          <Field id="ymc-views" label="Long-form views per month" hint="YouTube Studio → Analytics → Content → Videos. Leave Shorts out: they pay from a separate pool.">
            <Input
              id="ymc-views"
              inputMode="numeric"
              autoComplete="off"
              value={views ? views.toLocaleString("en-US") : ""}
              onChange={(e) => set({ views: clampInt(digitsOnly(e.target.value), 10 ** 10) })}
              aria-describedby="ymc-views-hint"
              className="font-mono text-body-lg tabular-nums"
            />
            <input
              type="range"
              min={0}
              max={1000}
              value={toSlider(views)}
              onChange={(e) => set({ views: fromSlider(Number(e.target.value)) })}
              aria-label="Long-form views per month"
              aria-valuetext={`${formatViews(views)} views`}
              className="cv-range mt-1"
            />
            <div className="flex justify-between font-mono text-caption text-cv-text-tertiary" aria-hidden>
              <span>1K</span>
              <span>100K</span>
              <span>10M</span>
              <span>100M</span>
            </div>
          </Field>
        ) : (
          <Field id="ymc-goal" label="Monthly goal from ads (USD)" hint="Before tax. AdSense ad and Premium revenue only, no sponsors or memberships.">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-body-lg text-cv-text-tertiary">$</span>
              <Input
                id="ymc-goal"
                inputMode="numeric"
                autoComplete="off"
                value={goal ? goal.toLocaleString("en-US") : ""}
                onChange={(e) => set({ goal: clampInt(digitsOnly(e.target.value), 10 ** 8) })}
                aria-describedby="ymc-goal-hint"
                className="pl-7 font-mono text-body-lg tabular-nums"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[500, 1000, 3000, 10000].map((g) => (
                <Chip key={g} active={goal === g} onClick={() => set({ goal: g })}>
                  <span className="font-mono">${g.toLocaleString("en-US")}</span>
                </Chip>
              ))}
            </div>
          </Field>
        )}

        <Field id="ymc-niche" label="Niche" hint="What advertisers pay to reach your viewers. Finance can pay over ten times what music does.">
          <Select id="ymc-niche" value={niche} onChange={(e) => set({ niche: e.target.value as NicheId })} aria-describedby="ymc-niche-hint" disabled={ownRpm > 0}>
            {NICHES.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label} (US ${n.us.low}–${n.us.high})
              </option>
            ))}
          </Select>
        </Field>

        <fieldset className={cn("flex min-w-0 flex-col gap-4", ownRpm > 0 && "opacity-50")} disabled={ownRpm > 0}>
          <legend className="mb-2 text-label font-medium text-cv-text-primary">Where your viewers are</legend>
          <p className="text-caption text-cv-text-tertiary">YouTube Studio → Analytics → Audience → Top geographies. A US view can earn seven times what a view from India does.</p>
          <div className="flex flex-wrap gap-2">
            {MIX_PRESETS.map((p) => (
              <Chip key={p.id} active={presetId === p.id} onClick={() => set({ mix: p.mix })}>
                {p.label}
              </Chip>
            ))}
          </div>
          <MixBar mix={mix} />
          <div className="flex flex-col gap-4">
            {REGIONS.map((r) => (
              <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-1">
                <label htmlFor={`ymc-mix-${r.id}`} className="flex min-w-0 items-center gap-2 text-body text-cv-text-primary">
                  <span className={cn("size-2.5 shrink-0 rounded-xs border border-cv-border-strong", SWATCH[r.id])} aria-hidden />
                  <span className="truncate">{r.label}</span>
                </label>
                <span className="text-right font-mono text-body tabular-nums text-cv-text-primary">{pct(norm[r.id])}</span>
                <input
                  id={`ymc-mix-${r.id}`}
                  type="range"
                  min={0}
                  max={100}
                  value={mix[r.id]}
                  onChange={(e) => set({ mix: { ...mix, [r.id]: Number(e.target.value) } })}
                  aria-valuetext={`${pct(norm[r.id])} of views`}
                  className="cv-range col-span-2"
                />
              </div>
            ))}
          </div>
        </fieldset>

        <div className={cn("flex flex-col gap-2", ownRpm > 0 && "opacity-50")}>
          <span className="text-label font-medium text-cv-text-primary">Time of year</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Time of year">
            {SEASONS.map((s) => (
              <Chip key={s.id} active={season === s.id} onClick={() => set({ season: s.id })}>
                {s.label}
              </Chip>
            ))}
          </div>
          <p className="text-caption text-cv-text-tertiary">
            {season === "typical" ? "A typical month, like April to June." : `${seasonData.months}: ${seasonData.swing} against a typical month.`} Advertisers spend most before the holidays and least in January.
          </p>
        </div>

        <Field id="ymc-rpm" label="Already monetized? Your RPM" optional hint="YouTube Studio → Analytics → Revenue → RPM. Overrides niche, viewers and season.">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-body text-cv-text-tertiary">$</span>
            <Input
              id="ymc-rpm"
              inputMode="decimal"
              autoComplete="off"
              placeholder="e.g. 6.40"
              value={rpmText}
              onChange={(e) => {
                const text = e.target.value.replace(/[^\d.]/g, "").slice(0, 8);
                setRpmText(text);
                const n = Number(text);
                set({ ownRpmCents: text && Number.isFinite(n) ? clampInt(n * 100, 100_000) : 0 });
              }}
              aria-describedby="ymc-rpm-hint"
              className="pl-7 font-mono tabular-nums"
            />
          </div>
        </Field>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <Field id="ymc-subs" label="Subscribers" hint="For the Partner Program check.">
            <Input
              id="ymc-subs"
              inputMode="numeric"
              autoComplete="off"
              value={subs.toLocaleString("en-US")}
              onChange={(e) => set({ subs: clampInt(digitsOnly(e.target.value), 10 ** 9) })}
              aria-describedby="ymc-subs-hint"
              className="font-mono tabular-nums"
            />
          </Field>
          <Field id="ymc-avd" label="Average view duration (min)" hint="Studio → Analytics → Engagement.">
            <Input
              id="ymc-avd"
              inputMode="decimal"
              autoComplete="off"
              value={String(avd)}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/[^\d.]/g, ""));
                set({ avd: Number.isFinite(n) ? Math.min(180, Math.max(0, n)) : 0 });
              }}
              aria-describedby="ymc-avd-hint"
              className="font-mono tabular-nums"
            />
          </Field>
        </div>
      </section>

      {/* Statement */}
      <section aria-label="Estimate" className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep p-5 sm:p-8 lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-cv-border-strong pb-4">
          <p className="font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">Long-form ads · estimate</p>
          <p className="font-mono text-caption text-cv-text-tertiary">per month</p>
        </div>

        <div className="py-6" aria-live="polite">
          {mode === "earn" ? (
            <>
              <p className="text-label text-cv-text-secondary">You&apos;d likely earn</p>
              <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatUsd(monthly.mid)}</p>
              <p className="mt-3 text-body text-cv-text-secondary">
                {ownRpm > 0 ? (
                  <>At your RPM of <span className="font-mono tabular-nums text-cv-text-primary">{formatRpm(ownRpm)}</span> for {formatViews(views)} views.</>
                ) : (
                  <>
                    Range <span className="font-mono tabular-nums text-cv-text-primary">{formatUsd(monthly.low)}</span> to{" "}
                    <span className="font-mono tabular-nums text-cv-text-primary">{formatUsd(monthly.high)}</span> for {formatViews(views)} long-form views.
                  </>
                )}
              </p>
            </>
          ) : unreachable ? (
            <>
              <p className="text-label text-cv-text-secondary">To make {formatUsd(goal)} a month</p>
              <p className="mt-1 font-display text-[clamp(2rem,3vw+1rem,3rem)] font-bold leading-tight tracking-tight text-cv-text-secondary">Enter an RPM above $0</p>
            </>
          ) : (
            <>
              <p className="text-label text-cv-text-secondary">To make {formatUsd(goal)} a month you need about</p>
              <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatViews(needed.mid)}</p>
              <p className="mt-3 text-body text-cv-text-secondary">
                long-form views a month
                {ownRpm > 0 ? "." : (
                  <>
                    . Anywhere from <span className="font-mono tabular-nums text-cv-text-primary">{formatViews(needed.low)}</span> to{" "}
                    <span className="font-mono tabular-nums text-cv-text-primary">{formatViews(needed.high)}</span>.
                  </>
                )}
              </p>
            </>
          )}
        </div>

        {!unreachable ? (
          <>
            <div className="border-t border-dashed border-cv-border-strong pt-3">
              <p className="pb-1 pt-2 text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Your rate</p>
              <LedgerRow label="RPM (per 1,000 views)" value={formatRpm(rpm.mid)} sub={ownRpm > 0 ? "yours" : `${formatRpm(rpm.low)}–${formatRpm(rpm.high)}`} strong />
              <LedgerRow label="Per 100,000 views" value={formatUsd(rpm.mid * 100)} />
              <LedgerRow label="Per 1 million views" value={formatUsd(rpm.mid * 1000)} />
              <LedgerRow label="Per day" value={formatUsd(monthly.mid / 30)} />
              <LedgerRow label="Per year at this pace" value={formatUsd(monthly.mid * 12)} />
            </div>

            {ownRpm > 0 ? null : (
              <div className="mt-4 border-t border-dashed border-cv-border-strong pt-3">
                <p className="pb-1 pt-2 text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Where it comes from</p>
                {REGIONS.map((r) => {
                  const share = norm[r.id] / 100;
                  if (share <= 0) return null;
                  const v = monthlyViews * share;
                  const regionRpm = ((nicheData.us.low + nicheData.us.high) / 2) * r.factor * seasonData.factor;
                  return (
                    <LedgerRow
                      key={r.id}
                      label={
                        <span className="inline-flex items-center gap-2">
                          <span className={cn("size-2 rounded-xs border border-cv-border-strong", SWATCH[r.id])} aria-hidden />
                          {r.label}
                        </span>
                      }
                      value={formatUsd((v / 1000) * regionRpm)}
                      sub={`${formatViews(v)} × ${formatRpm(regionRpm)}`}
                    />
                  );
                })}
                {median ? (
                  <p className="mt-3 rounded-md border border-cv-border bg-cv-bg-surface p-3 text-caption text-cv-text-secondary">
                    Reality check: across 300 real channels from every country, the median {median.category} RPM was{" "}
                    <span className="font-mono text-cv-text-primary">{formatRpm(median.value)}</span>
                    {median.fewChannels ? " (a small sample)" : ""}. At that rate these views pay{" "}
                    <span className="font-mono text-cv-text-primary">{formatUsd((monthlyViews / 1000) * median.value)}</span>. Mostly-US channels earn above it.
                  </p>
                ) : null}
              </div>
            )}
          </>
        ) : null}

        <div className="mt-6 border-t border-dashed border-cv-border-strong pt-5">
          <p className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Can you turn on ads?</p>
          <ul className="mt-4 flex flex-col gap-3">
            {checks.map((c) => (
              <li key={c.title} className="flex gap-3">
                {c.ok ? (
                  <Check className="mt-0.5 size-4 shrink-0 text-cv-success" strokeWidth={2.5} aria-hidden />
                ) : (
                  <Circle className="mt-0.5 size-4 shrink-0 text-cv-text-disabled" strokeWidth={2} aria-hidden />
                )}
                <div className="min-w-0">
                  <p className="text-body text-cv-text-primary">
                    <span className="font-semibold">{c.title}</span>
                    <span className="sr-only">{c.ok ? ": met." : ": not yet."}</span>
                  </p>
                  <p className="text-caption text-cv-text-tertiary">{c.detail}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-caption text-cv-text-tertiary">Watch hours here assume every view is public long-form. Shorts feed views don&apos;t add watch hours.</p>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
          <Button variant="secondary" size="sm" icon={copied ? <Check /> : <Link2 />} onClick={() => void copyLink()}>
            {copied ? "Link copied" : "Copy link to this estimate"}
          </Button>
          <p className="text-caption text-cv-text-tertiary">Estimates, not a promise. YouTube doesn&apos;t publish its rates.</p>
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "youtube_money_calculator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Short of 1,000 subscribers? Post Shorts while you build.</p>
          <p className="mt-1 text-body text-cv-text-secondary">CreatVid turns a topic into a scripted, voiced, captioned 30 to 90 second video, so a daily Short doesn&apos;t eat the time your long videos need.</p>
        </div>
        <ModeGenerateButton href="/dashboard/create/faceless" size="md">
          Make a Short
        </ModeGenerateButton>
      </div>
    </div>
  );
}
