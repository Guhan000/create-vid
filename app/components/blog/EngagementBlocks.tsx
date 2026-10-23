import {
  BASES,
  ENGAGEMENT_PLATFORMS,
  ENGAGEMENT_STUDIES,
  EXAMPLE,
  INSTAGRAM_FORMATS,
  INSTAGRAM_SIZE_SPLIT,
  REPLY_LIFT,
  SHORTS_VS_LONG,
  TIKTOK_SIZE_SPLIT,
  benchmarksFor,
  engagementRate,
  formatPublished,
  formatRate,
  sumCounts,
  type Basis,
  type Benchmark,
} from "@/lib/content/engagement-rates";
import { cn } from "@/lib/utils";

// MDX blocks for "What Is a Good Engagement Rate?". Registered in
// mdx-components.tsx. Every number comes from lib/content/engagement-rates.ts.
// Divs instead of lists and tables, so .cv-prose list and table styles never
// reach them.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";

/** "3.4–4.20%" for two published figures, "4.4%" for one. */
function range(list: Benchmark[]): string {
  if (!list.length) return "No large study";
  const sorted = [...list].sort((a, b) => a.value - b.value);
  if (sorted.length === 1) return formatPublished(sorted[0]);
  return `${formatPublished(sorted[0]).replace("%", "")}–${formatPublished(sorted[sorted.length - 1])}`;
}

/* ── At a glance, per platform ───────────────────────────────────────── */

export function EngagementGlance(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-3">
        {ENGAGEMENT_PLATFORMS.map((p) => {
          const views = benchmarksFor(p.id, "views");
          const followers = benchmarksFor(p.id, "followers");
          const top = Math.max(...views.map((b) => b.value));
          const topB = views.find((b) => b.value === top)!;
          return (
            <div key={p.id} className="flex flex-col gap-4 bg-cv-bg-surface p-5">
              <span className="text-caption font-medium text-cv-text-tertiary">{p.name}</span>
              <div className="flex flex-col gap-1">
                <span className={LABEL}>By views</span>
                <span className="font-display text-2xl font-bold leading-tight tracking-tight text-cv-text-primary">{range(views)}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className={LABEL}>By {p.audience}</span>
                <span className="font-mono text-body-lg text-cv-text-secondary">{range(followers)}</span>
              </div>
              <span className="mt-auto border-t border-cv-border pt-3 text-caption leading-relaxed text-cv-text-secondary">
                <span className="font-mono font-semibold uppercase tracking-[0.06em] text-cv-accent">Good · </span>
                above {formatPublished(topB)} by views, the {views.length > 1 ? "higher of the two studies" : "study's figure"}.
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Published 2026 averages and medians, mostly from brand accounts. Each study counted slightly different interactions; the calculator below recounts your video their way.
      </figcaption>
    </figure>
  );
}

/* ── One video, three denominators ───────────────────────────────────── */

export function DenominatorSplit(): React.ReactElement {
  const total = sumCounts(EXAMPLE.counts);
  const cols: { basis: Basis; value: number; noun: string }[] = [
    { basis: "views", value: EXAMPLE.views, noun: "views" },
    { basis: "reach", value: EXAMPLE.reach, noun: "people reached" },
    { basis: "followers", value: EXAMPLE.followers, noun: "followers" },
  ];
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-cv-border bg-cv-bg-elevated px-5 py-4">
          <span className="text-body text-cv-text-secondary">One TikTok, the same</span>
          <span className="font-mono text-body-lg font-semibold tabular-nums text-cv-text-primary">
            {total.toLocaleString("en-US")} interactions
            <span className="ml-2 font-normal text-cv-text-tertiary">
              {EXAMPLE.counts.likes} likes · {EXAMPLE.counts.comments} comments · {EXAMPLE.counts.shares} shares · {EXAMPLE.counts.saves} saves
            </span>
          </span>
        </div>
        <div className="grid grid-cols-1 gap-px bg-cv-border sm:grid-cols-3">
          {cols.map((c) => (
            <div key={c.basis} className="flex flex-col gap-2 bg-cv-bg-surface p-5">
              <span className={LABEL}>÷ {c.noun}</span>
              <span className="font-mono text-body tabular-nums text-cv-text-secondary">{c.value.toLocaleString("en-US")}</span>
              <span className="font-display text-4xl font-bold leading-none tracking-tight text-cv-accent tabular-nums">{formatRate(engagementRate(total, c.value))}</span>
              <span className="text-caption leading-relaxed text-cv-text-tertiary">{BASES.find((b) => b.id === c.basis)!.use}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-cv-border bg-cv-bg-deep px-5 py-3 text-caption text-cv-text-secondary">
          The same video on an account with {EXAMPLE.bigFollowers.toLocaleString("en-US")} followers:{" "}
          <span className="font-mono font-semibold text-cv-text-primary">{formatRate(engagementRate(total, EXAMPLE.bigFollowers))}</span>
          {" by followers. Its rate by views wouldn't move."}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">Reach is lower than views because some people watched more than once. None of the three is the wrong answer; they answer different questions.</figcaption>
    </figure>
  );
}

/* ── Every benchmark, by denominator ─────────────────────────────────── */

const AXIS_MAX = 5;
const AXIS_TICKS = [0, 1, 2, 3, 4, 5];
const BASIS_ROWS: { id: Basis; label: string; dot: string; bar: string }[] = [
  { id: "views", label: "Views", dot: "bg-cv-accent border-cv-accent", bar: "bg-cv-accent/40" },
  { id: "reach", label: "Reach", dot: "bg-cv-bg-deep border-cv-accent", bar: "bg-cv-accent/25" },
  { id: "followers", label: "Followers", dot: "bg-cv-text-tertiary border-cv-text-tertiary", bar: "bg-cv-text-tertiary/40" },
];

function Strip({ list, dot, bar }: { list: Benchmark[]; dot: string; bar: string }): React.ReactElement {
  if (!list.length) {
    return <span className="text-caption text-cv-text-tertiary">No large study</span>;
  }
  const values = list.map((b) => b.value);
  const lo = (Math.min(...values) / AXIS_MAX) * 100;
  const hi = (Math.max(...values) / AXIS_MAX) * 100;
  // Label outside the range, on whichever side has room.
  const labelLeft = hi > 62;
  return (
    <div className="relative h-5">
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-cv-border" aria-hidden />
      {list.length > 1 ? <span className={cn("absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full", bar)} style={{ left: `${lo}%`, width: `${hi - lo}%` }} aria-hidden /> : null}
      {list.map((b) => (
        <span key={b.id} className={cn("absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2", dot)} style={{ left: `${(b.value / AXIS_MAX) * 100}%` }} aria-hidden />
      ))}
      <span
        className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap font-mono text-caption tabular-nums text-cv-text-primary"
        style={labelLeft ? { right: `calc(${100 - lo}% + 12px)` } : { left: `calc(${hi}% + 12px)` }}
      >
        {range(list)}
      </span>
    </div>
  );
}

export function BenchmarkSpread(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        {ENGAGEMENT_PLATFORMS.map((p) => (
          <div key={p.id} className="border-b border-cv-border px-4 py-4 sm:px-5">
            <div className="text-body font-semibold text-cv-text-primary">{p.name}</div>
            <div className="mt-3 flex flex-col gap-2.5">
              {BASIS_ROWS.map((r) => (
                <div key={r.id} className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-3">
                  <span className="text-caption text-cv-text-tertiary">{r.id === "followers" ? p.audience.replace(/^./, (c) => c.toUpperCase()) : r.label}</span>
                  <Strip list={benchmarksFor(p.id, r.id)} dot={r.dot} bar={r.bar} />
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-3 px-4 py-2.5 sm:px-5">
          <span />
          <div className="relative h-4">
            {AXIS_TICKS.map((t) => (
              <span key={t} className="absolute -translate-x-1/2 font-mono text-caption text-cv-text-tertiary" style={{ left: `${(t / AXIS_MAX) * 100}%` }}>
                {t}%
              </span>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Every published 2026 figure, placed on one scale. Gold: divided by views. Gold ring: by reach. Grey: by followers. The gap between rows is the denominator, not the platforms.
      </figcaption>
    </figure>
  );
}

/* ── Instagram: the format ranking flips ─────────────────────────────── */

function BarList({ title, source, rows, digits }: { title: string; source: string; rows: { label: string; value: number }[]; digits: number }): React.ReactElement {
  const max = Math.max(...rows.map((r) => r.value));
  const best = rows.find((r) => r.value === max)!;
  return (
    <div className="flex flex-col gap-3 bg-cv-bg-surface p-5">
      <div className="flex flex-col gap-0.5">
        <span className="text-body font-semibold text-cv-text-primary">{title}</span>
        <span className="text-caption text-cv-text-tertiary">{source}</span>
      </div>
      {rows.map((r) => (
        <div key={r.label} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-caption">
            <span className={r === best ? "font-semibold text-cv-text-primary" : "text-cv-text-secondary"}>{r.label}</span>
            <span className="font-mono tabular-nums text-cv-text-primary">{r.value.toFixed(digits)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-cv-bg-elevated" aria-hidden>
            <span className={cn("block h-full rounded-full", r === best ? "bg-cv-accent" : "bg-cv-text-tertiary/50")} style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function FormatFlip(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2">
        <BarList title="Divided by views" source={`${ENGAGEMENT_STUDIES.dash.name} · brands · Jul–Dec 2025`} rows={INSTAGRAM_FORMATS.map((f) => ({ label: f.format, value: f.byViews }))} digits={1} />
        <BarList title="Divided by reach" source={`${ENGAGEMENT_STUDIES.buffer.name} · median · Jan 2022 – Oct 2024`} rows={INSTAGRAM_FORMATS.map((f) => ({ label: f.format, value: f.byReach }))} digits={2} />
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Same three formats, two studies, opposite winners. Different years and accounts too, so neither proves the other wrong. It does mean a &ldquo;Reels get the most engagement&rdquo; headline depends on the denominator.
      </figcaption>
    </figure>
  );
}

/* ── Account size ────────────────────────────────────────────────────── */

export function SizeSplit(): React.ReactElement {
  const igMax = Math.max(...INSTAGRAM_SIZE_SPLIT.map((r) => r.views));
  const ttMax = Math.max(...TIKTOK_SIZE_SPLIT.map((r) => r.views));
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-2">
        <div className="flex flex-col gap-4 bg-cv-bg-surface p-5">
          <div className="flex flex-col gap-0.5">
            <span className="text-body font-semibold text-cv-text-primary">Instagram, by account size</span>
            <span className="text-caption text-cv-text-tertiary">{ENGAGEMENT_STUDIES.dash.name} · the same accounts, two denominators</span>
          </div>
          {INSTAGRAM_SIZE_SPLIT.map((r) => (
            <div key={r.label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3">
              <span className="text-caption text-cv-text-secondary">{r.label}</span>
              <div className="flex flex-col gap-1">
                {(
                  [
                    { k: "views", v: r.views, tone: "bg-cv-accent" },
                    { k: "followers", v: r.followers, tone: "bg-cv-text-tertiary" },
                  ] as const
                ).map((b) => (
                  <div key={b.k} className="flex items-center gap-2">
                    <span className="h-2 rounded-full" style={{ width: `${(b.v / igMax) * 75}%` }} aria-hidden>
                      <span className={cn("block h-full rounded-full", b.tone)} />
                    </span>
                    <span className="font-mono text-caption tabular-nums text-cv-text-primary">{b.v.toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-cv-text-secondary">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-xs bg-cv-accent" aria-hidden />
              By views
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-xs bg-cv-text-tertiary" aria-hidden />
              By followers
            </span>
          </span>
        </div>
        <div className="flex flex-col gap-4 bg-cv-bg-surface p-5">
          <div className="flex flex-col gap-0.5">
            <span className="text-body font-semibold text-cv-text-primary">TikTok, by account size</span>
            <span className="text-caption text-cv-text-tertiary">{ENGAGEMENT_STUDIES.dash.name} · divided by views</span>
          </div>
          {TIKTOK_SIZE_SPLIT.map((r) => (
            <div key={r.label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3">
              <span className="text-caption text-cv-text-secondary">{r.label}</span>
              <div className="flex items-center gap-2">
                <span className="h-2 rounded-full" style={{ width: `${(r.views / ttMax) * 75}%` }} aria-hidden>
                  <span className={cn("block h-full rounded-full", r.views === ttMax ? "bg-cv-accent" : "bg-cv-accent/50")} />
                </span>
                <span className="font-mono text-caption tabular-nums text-cv-text-primary">{r.views.toFixed(1)}%</span>
              </div>
            </div>
          ))}
          <span className="mt-auto text-caption leading-relaxed text-cv-text-secondary">The biggest brands had the highest rate by views, not the lowest.</span>
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Follower bands are Dash Social&apos;s own, Jul–Dec 2025. By followers the rate falls as accounts grow; by views it barely moves.
      </figcaption>
    </figure>
  );
}

/* ── What each interaction tells you ─────────────────────────────────── */

const SIGNALS = [
  {
    name: "Like",
    effort: "One tap",
    what: "The viewer enjoyed it. Instagram's Adam Mosseri named likes per reach one of the three signals that matter most for ranking, and slightly more so for posts shown to followers.",
  },
  {
    name: "Comment",
    effort: "Typing",
    what: `The viewer had something to say. On Shorts, comments are scarce: in CreatorDB's data a channel's Shorts get ${SHORTS_VS_LONG.commentsPct}% of the comments per view its long videos get, while likes per view are level.`,
  },
  {
    name: "Share",
    effort: "Picking a person",
    what: "The interaction that puts the video straight in front of someone new. Mosseri listed sends per reach next to likes and said they count slightly more for reaching people who don't follow you.",
  },
  {
    name: "Save",
    effort: "Planning to return",
    what: "The video is worth coming back to: a recipe, steps, a list. TikTok and Instagram show saves on every video. The Shorts studies only count likes and comments, so saves never reach a Shorts benchmark.",
  },
];

export function InteractionGuide(): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2">
      {SIGNALS.map((s) => (
        <div key={s.name} className="flex flex-col gap-2 bg-cv-bg-surface p-5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{s.name}</span>
            <span className={LABEL}>{s.effort}</span>
          </div>
          <span className="text-body leading-relaxed text-cv-text-secondary">{s.what}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Replying to comments ────────────────────────────────────────────── */

export function ReplyLift(): React.ReactElement {
  const max = Math.max(...REPLY_LIFT.map((r) => r.lift));
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-col gap-2.5 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
        {REPLY_LIFT.map((r) => (
          <div key={r.platform} className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-3">
            <span className={cn("text-caption", r.platform === "Instagram" ? "font-semibold text-cv-text-primary" : "text-cv-text-secondary")}>{r.platform}</span>
            <div className="flex items-center gap-2">
              <span className="h-2 rounded-full" style={{ width: `${(r.lift / max) * 75}%` }} aria-hidden>
                <span className={cn("block h-full rounded-full", r.platform === "Instagram" ? "bg-cv-accent" : "bg-cv-text-tertiary/50")} />
              </span>
              <span className="font-mono text-caption tabular-nums text-cv-text-primary">+{r.lift}%</span>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        {ENGAGEMENT_STUDIES.buffer.name}: engagement on posts where the account replied to comments, against the same account&apos;s posts where it didn&apos;t. Buffer says it can&apos;t prove replying causes
        the lift. TikTok and YouTube weren&apos;t in this analysis.
      </figcaption>
    </figure>
  );
}
