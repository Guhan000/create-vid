"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { trackGoal } from "@/lib/analytics/track";
import {
  BASES,
  ENGAGEMENT_PLATFORMS,
  ENGAGEMENT_PLATFORM_BY_ID,
  ENGAGEMENT_STUDIES,
  EXAMPLE,
  INTERACTIONS,
  benchmarksFor,
  countsLabel,
  engagementRate,
  formatPublished,
  formatRate,
  sumCounts,
  tierFor,
  verdictFor,
  type Basis,
  type Benchmark,
  type Counts,
  type EngagementPlatformId,
  type Interaction,
  type Verdict,
} from "@/lib/content/engagement-rates";
import { cn } from "@/lib/utils";
import { Check, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type State = {
  platform: EngagementPlatformId;
  views: number;
  /** 0 = not entered. */
  reach: number;
  followers: number;
  counts: Counts;
};

const DEFAULTS: State = {
  platform: EXAMPLE.platform,
  views: EXAMPLE.views,
  reach: EXAMPLE.reach,
  followers: EXAMPLE.followers,
  counts: EXAMPLE.counts,
};
const MAX = 10 ** 11;
const PLATFORM_IDS = ENGAGEMENT_PLATFORMS.map((p) => p.id);
const SHORT_NAMES: Record<EngagementPlatformId, string> = { tiktok: "TikTok", instagram: "Reels", youtube: "Shorts" };

const clampInt = (n: number): number => (Number.isFinite(n) ? Math.min(MAX, Math.max(0, Math.round(n))) : 0);
const digitsOnly = (s: string): number => Number(s.replace(/[^\d]/g, ""));
const num = (n: number): string => n.toLocaleString("en-US");

/* ── URL state: ?p=tiktok&v=20000&r=16000&f=4800&l=820&c=34&s=61&sv=85 ── */

export type CalculatorParams = Record<string, string | string[] | undefined>;

const KEYS: Record<Interaction, string> = { likes: "l", comments: "c", shares: "s", saves: "sv" };

/** Parses a shared link's query (read on the server, so the first paint already shows those numbers). */
function fromParams(params: CalculatorParams): State {
  const get = (k: string): string | undefined => {
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const int = (k: string): number | null => {
    const raw = get(k);
    if (raw === undefined || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? clampInt(n) : null;
  };
  if (get("v") === undefined) return DEFAULTS;
  const p = get("p");
  return {
    platform: PLATFORM_IDS.includes(p as EngagementPlatformId) ? (p as EngagementPlatformId) : DEFAULTS.platform,
    views: int("v") ?? 0,
    reach: int("r") ?? 0,
    followers: int("f") ?? 0,
    counts: Object.fromEntries(INTERACTIONS.map((i) => [i.id, int(KEYS[i.id]) ?? 0])) as Counts,
  };
}

function toQuery(s: State): string {
  const p = new URLSearchParams();
  p.set("p", s.platform);
  p.set("v", String(s.views));
  if (s.reach) p.set("r", String(s.reach));
  if (s.followers) p.set("f", String(s.followers));
  for (const i of ENGAGEMENT_PLATFORM_BY_ID[s.platform].interactions) p.set(KEYS[i], String(s.counts[i]));
  return p.toString();
}

/* ── Pieces ──────────────────────────────────────────────────────────── */

const VERDICT_TONE: Record<Verdict["id"], string> = {
  "well-below": "text-cv-warning",
  below: "text-cv-warning",
  typical: "text-cv-text-primary",
  above: "text-cv-success",
  "well-above": "text-cv-success",
};

/** One interaction per tone, brightest first, for the mix bar. */
const SWATCH: Record<Interaction, string> = {
  likes: "bg-cv-accent",
  comments: "bg-cv-accent/60",
  shares: "bg-cv-accent/35",
  saves: "bg-cv-text-tertiary",
};

function NumberField({ id, label, value, onChange, hint, optional }: { id: string; label: string; value: number; onChange: (n: number) => void; hint?: React.ReactNode; optional?: boolean }): React.ReactElement {
  return (
    <Field id={id} label={label} hint={hint} optional={optional}>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        placeholder={optional ? "Leave blank to skip" : "0"}
        value={value ? num(value) : ""}
        onChange={(e) => onChange(clampInt(digitsOnly(e.target.value)))}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="font-mono tabular-nums"
      />
    </Field>
  );
}

/**
 * Your rate on a study's own count against the study's figure. The bar is
 * scaled per row so both values always fit; the tick is the study.
 */
function CompareRow({ b, counts, denominator, followers }: { b: Benchmark; counts: Counts; denominator: number; followers: number }): React.ReactElement {
  const study = ENGAGEMENT_STUDIES[b.study];
  const tier = tierFor(b, followers);
  const target = tier?.value ?? b.value;
  const yours = engagementRate(sumCounts(counts, b.counts), denominator) ?? 0;
  const ratio = target > 0 ? yours / target : 0;
  const verdict = verdictFor(ratio);
  const scale = Math.max(yours, target) * 1.15 || 1;
  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="min-w-0 text-body text-cv-text-primary">
          <span className="font-semibold">{study.name}</span>
          <span className="text-cv-text-tertiary">
            {" "}
            · {tier ? `${b.stat} for ${tier.label} accounts` : b.stat} · {b.period}
          </span>
        </p>
        <p className="font-mono text-body tabular-nums text-cv-text-secondary">{tier ? `${tier.value.toFixed(2)}%` : formatPublished(b)}</p>
      </div>
      <div className="relative h-2 rounded-full bg-cv-bg-elevated" aria-hidden>
        <span className="absolute inset-y-0 left-0 rounded-full bg-cv-accent transition-[width] duration-base ease-cv" style={{ width: `${Math.min(100, (yours / scale) * 100)}%` }} />
        <span className="absolute -inset-y-1 w-0.5 rounded-full bg-cv-text-primary" style={{ left: `${(target / scale) * 100}%` }} />
      </div>
      <p className="text-caption text-cv-text-tertiary">
        Counts {countsLabel(b.counts)}. Yours on the same count:{" "}
        <span className="font-mono tabular-nums text-cv-text-primary">{formatRate(yours)}</span>
        {" · "}
        <span className={cn("font-semibold", VERDICT_TONE[verdict.id])}>
          {ratio.toFixed(2)}× · {verdict.label}
        </span>
      </p>
    </li>
  );
}

function BasisBlock({
  basis,
  rate,
  denominator,
  missing,
  children,
}: {
  basis: Basis;
  rate: number | null;
  denominator: string;
  missing: string;
  children?: React.ReactNode;
}): React.ReactElement {
  const meta = BASES.find((b) => b.id === basis)!;
  return (
    <div className="border-t border-dashed border-cv-border-strong pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">{meta.label}</p>
        <p className="font-mono text-body-lg font-semibold tabular-nums text-cv-text-primary">{formatRate(rate)}</p>
      </div>
      <p className="mt-1 text-caption text-cv-text-tertiary">{rate === null ? missing : denominator}</p>
      {rate !== null && children ? <ul className="divide-y divide-cv-border">{children}</ul> : null}
    </div>
  );
}

/* ── Calculator ──────────────────────────────────────────────────────── */

export function EngagementRateCalculator({ params = {} }: { params?: CalculatorParams }): React.ReactElement {
  const [state, setState] = useState<State>(() => fromParams(params));
  const [copied, setCopied] = useState(false);
  const firstRender = useRef(true);
  const { platform, views, reach, followers, counts } = state;
  const set = (patch: Partial<State>): void => setState((s) => ({ ...s, ...patch }));
  const setCount = (k: Interaction, n: number): void => setState((s) => ({ ...s, counts: { ...s.counts, [k]: n } }));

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

  const p = ENGAGEMENT_PLATFORM_BY_ID[platform];
  // No Shorts benchmark counts saves: drop them so a number typed on another tab can't leak in.
  const active: Counts = { ...counts, saves: p.interactions.includes("saves") ? counts.saves : 0 };
  const total = sumCounts(active);
  const byViews = engagementRate(total, views);
  const byReach = engagementRate(total, reach);
  const byFollowers = engagementRate(total, followers);
  const audience = p.audience;

  async function copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${toQuery(state)}`);
      setCopied(true);
      trackGoal("tool_copy", { tool: "engagement_rate_calculator" });
    } catch {
      // Clipboard blocked: the address bar already holds the same link.
    }
  }

  const reachVsFollowers = followers > 0 && views > 0 ? views / followers : null;

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Inputs */}
      <section aria-label="Your video" className="flex min-w-0 flex-col gap-8 p-5 sm:p-8">
        <div className="flex flex-col gap-4">
          <SegmentedControl<EngagementPlatformId>
            aria-label="Platform"
            value={platform}
            onChange={(id) => set({ platform: id })}
            className="self-start"
            options={ENGAGEMENT_PLATFORMS.map((x) => ({ value: x.id, label: SHORT_NAMES[x.id] }))}
          />
          <div className="flex flex-col gap-2 rounded-md border border-cv-border bg-cv-bg-deep p-4">
            <span className="flex flex-wrap items-center gap-1.5">
              {p.where.map((step, i) => (
                <span key={step} className="flex items-center gap-1.5">
                  {i ? (
                    <span className="text-cv-text-tertiary" aria-hidden>
                      ›
                    </span>
                  ) : null}
                  <span className="rounded-sm border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption text-cv-text-primary">{step}</span>
                </span>
              ))}
            </span>
            <p className="text-caption leading-relaxed text-cv-text-secondary">{p.viewsNote}</p>
          </div>
        </div>

        <NumberField id="erc-views" label="Views" value={views} onChange={(n) => set({ views: n })} hint="The video's view count. Every rate below is for this one video." />

        <fieldset className="flex min-w-0 flex-col gap-4">
          <legend className="mb-2 text-label font-medium text-cv-text-primary">Interactions</legend>
          <div className="grid grid-cols-2 gap-4">
            {INTERACTIONS.filter((i) => p.interactions.includes(i.id)).map((i) => (
              <NumberField key={i.id} id={`erc-${i.id}`} label={i.label} value={counts[i.id]} onChange={(n) => setCount(i.id, n)} />
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <NumberField
            id="erc-reach"
            label="Reach"
            optional
            value={reach}
            onChange={(n) => set({ reach: n })}
            hint={`Unique ${p.reachName}. Lower than views when people rewatch.`}
          />
          <NumberField
            id="erc-followers"
            label={audience === "subscribers" ? "Subscribers" : "Followers"}
            optional
            value={followers}
            onChange={(n) => set({ followers: n })}
            hint="Today's count. Brands divide by this."
          />
        </div>
      </section>

      {/* Result */}
      <section aria-label="Engagement rate" className="flex min-w-0 flex-col border-t border-cv-border bg-cv-bg-deep p-5 sm:p-8 lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-cv-border-strong pb-4">
          <p className="font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">{p.name} · engagement rate</p>
          <p className="font-mono text-caption text-cv-text-tertiary">one video</p>
        </div>

        <div className="py-6" aria-live="polite">
          <p className="text-label text-cv-text-secondary">By views</p>
          <p className="mt-1 font-display text-[clamp(2.75rem,5vw+1rem,4.5rem)] font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatRate(byViews)}</p>
          <p className="mt-3 text-body text-cv-text-secondary">
            {views > 0 ? (
              <>
                <span className="font-mono tabular-nums text-cv-text-primary">{num(total)}</span> interactions on <span className="font-mono tabular-nums text-cv-text-primary">{num(views)}</span> views.
              </>
            ) : (
              "Enter the video's views to see its rate."
            )}
          </p>
          {total > 0 ? (
            <div className="mt-5 flex flex-col gap-2">
              <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-cv-bg-elevated" aria-hidden>
                {p.interactions.map((k) =>
                  active[k] > 0 ? <span key={k} className={cn("h-full transition-[width] duration-base ease-cv", SWATCH[k])} style={{ width: `${(active[k] / total) * 100}%` }} /> : null,
                )}
              </div>
              <ul className="flex flex-wrap gap-x-4 gap-y-1">
                {p.interactions.map((k) => (
                  <li key={k} className="flex items-center gap-1.5 text-caption text-cv-text-secondary">
                    <span className={cn("size-2 rounded-xs", SWATCH[k])} aria-hidden />
                    {INTERACTIONS.find((i) => i.id === k)!.label}{" "}
                    <span className="font-mono tabular-nums text-cv-text-primary">{Math.round((active[k] / total) * 100)}%</span>
                    {views > 0 ? <span className="font-mono tabular-nums text-cv-text-tertiary">· {((active[k] / views) * 1000).toFixed(1)}/1K views</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-6">
          <BasisBlock basis="views" rate={byViews} denominator="Compared with studies that also divided by views, on the interactions each one counted." missing="Needs views.">
            {benchmarksFor(platform, "views").map((b) => (
              <CompareRow key={b.id} b={b} counts={active} denominator={views} followers={followers} />
            ))}
          </BasisBlock>

          <BasisBlock
            basis="reach"
            rate={byReach}
            denominator={benchmarksFor(platform, "reach").length ? "Compared with the studies that divided by reach." : `No large ${p.name} study reports this one. Compare it with your other videos.`}
            missing={`Add reach to see it: unique ${p.reachName}.`}
          >
            {benchmarksFor(platform, "reach").map((b) => (
              <CompareRow key={b.id} b={b} counts={active} denominator={reach} followers={followers} />
            ))}
          </BasisBlock>

          <BasisBlock
            basis="followers"
            rate={byFollowers}
            denominator={`What a brand works out from your profile. Compared with studies of brand accounts, divided by ${audience}.`}
            missing={`Add ${audience} to see what a brand would calculate.`}
          >
            {benchmarksFor(platform, "followers").map((b) => (
              <CompareRow key={b.id} b={b} counts={active} denominator={followers} followers={followers} />
            ))}
          </BasisBlock>
        </div>

        {reachVsFollowers !== null && total > 0 ? (
          <p className="mt-6 rounded-md border border-cv-border bg-cv-bg-surface p-3 text-caption leading-relaxed text-cv-text-secondary">
            {reachVsFollowers >= 1 ? (
              <>
                This video has <span className="font-mono text-cv-text-primary">{reachVsFollowers.toFixed(1)}×</span>
                {` as many views as you have ${audience}, so it reached well beyond them. That's why the rate by ${audience} is higher than the rate by views.`}
              </>
            ) : (
              <>
                {`Fewer people watched than follow you, so the rate by ${audience} comes out lower than the rate by views. That's normal for bigger accounts: only some ${audience} see each video, and a brand working from your profile will see the lower number.`}
              </>
            )}
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
          <Button variant="secondary" size="sm" icon={copied ? <Check /> : <Link2 />} onClick={() => void copyLink()}>
            {copied ? "Link copied" : "Copy link to these numbers"}
          </Button>
          <p className="text-caption text-cv-text-tertiary">Calculated in your browser. Nothing is saved.</p>
        </div>
      </section>

      {/* CTA spans both columns */}
      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "engagement_rate_calculator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">More videos to measure, less time editing.</p>
          <p className="mt-1 text-body text-cv-text-secondary">Give CreatVid a topic and get a scripted, voiced, captioned vertical video back, ready for TikTok, Reels or Shorts.</p>
        </div>
        <ModeGenerateButton href="/dashboard/create/faceless" size="md">
          Make a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}
