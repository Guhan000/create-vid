import { FEED_RULES, SIGNAL_EXAMPLE, SIGNAL_GROUPS, TIKTOK_ALGORITHM_SOURCES, TIKTOK_MYTHS, TIKTOK_TIMELINE, type Myth, type SignalGroup } from "@/lib/content/tiktok-algorithm";
import { cn } from "@/lib/utils";

// MDX blocks for "How the TikTok Algorithm Works". Registered in
// mdx-components.tsx. Every quote and date comes from
// lib/content/tiktok-algorithm.ts. Divs instead of lists and tables, so
// .cv-prose list and table styles never reach them.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";

/* ── The three signal groups ─────────────────────────────────────────── */

const WEIGHT_TONE: Record<SignalGroup["weight"], string> = {
  Strongest: "border-cv-accent/50 bg-cv-accent/10 text-cv-text-primary",
  "Describes the video": "border-cv-border-strong bg-cv-bg-elevated text-cv-text-secondary",
  "Lowest weight": "border-cv-border bg-cv-bg-deep text-cv-text-tertiary",
};

export function SignalGroups(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-3">
        {SIGNAL_GROUPS.map((g, i) => (
          <div key={g.id} className="flex flex-col gap-4 bg-cv-bg-surface p-5">
            <div className="flex flex-col gap-2">
              <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
              <span className="font-display text-xl font-bold leading-tight tracking-tight text-cv-text-primary">{g.name}</span>
              <span className={cn("self-start rounded-full border px-2 py-0.5 text-caption font-medium", WEIGHT_TONE[g.weight])}>{g.weight}</span>
            </div>
            <span className="border-l-2 border-cv-accent/60 pl-3 text-body leading-relaxed text-cv-text-secondary">&ldquo;{g.quote}&rdquo;</span>
            <div className="mt-auto flex flex-col gap-1.5 border-t border-cv-border pt-3">
              <span className={LABEL}>For you as a creator</span>
              <span className="text-caption leading-relaxed text-cv-text-primary">{g.meaning}</span>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">Quotes from TikTok&apos;s &ldquo;How TikTok recommends videos #ForYou&rdquo; (June 2020). TikTok publishes no exact weights.</figcaption>
    </figure>
  );
}

/* ── Strong vs weak, TikTok's own example ────────────────────────────── */

export function SignalStrength(): React.ReactElement {
  const rows = [
    { label: "Strong signal", text: SIGNAL_EXAMPLE.strong, width: "100%", tone: "bg-cv-accent" },
    { label: "Weak signal", text: SIGNAL_EXAMPLE.weak, width: "22%", tone: "bg-cv-text-tertiary" },
  ];
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-col divide-y divide-cv-border overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-2.5 px-5 py-4">
            <span className={LABEL}>{r.label}</span>
            <span className="text-body leading-relaxed text-cv-text-primary">&ldquo;{r.text}&rdquo;</span>
            <span className="h-1.5 w-full overflow-hidden rounded-full bg-cv-bg-elevated" aria-hidden>
              <span className={cn("block h-full rounded-full", r.tone)} style={{ width: r.width }} />
            </span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        TikTok&apos;s own example of what &ldquo;would receive greater weight&rdquo;. The bars show the direction only; TikTok gives no numbers.
      </figcaption>
    </figure>
  );
}

/* ── What TikTok spreads out or filters ──────────────────────────────── */

export function FeedRules(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-2">
        {FEED_RULES.map((r) => (
          <div key={r.title} className="flex flex-col gap-3 bg-cv-bg-surface p-5">
            <span className="text-title font-semibold text-cv-text-primary">{r.title}</span>
            <span className="border-l-2 border-cv-accent/60 pl-3 text-body leading-relaxed text-cv-text-secondary">&ldquo;{r.quote}&rdquo;</span>
            <span className="mt-auto text-caption leading-relaxed text-cv-text-primary">{r.meaning}</span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">Both from TikTok&apos;s June 2020 explainer, under &ldquo;interrupting repetitive patterns&rdquo;.</figcaption>
    </figure>
  );
}

/* ── Dated changes ───────────────────────────────────────────────────── */

export function ForYouTimeline(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div className="divide-y divide-cv-border">
          {TIKTOK_TIMELINE.map((t) => (
            <div key={t.title} className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-5">
              <span className="font-mono text-caption font-semibold text-cv-accent sm:pt-0.5">{t.date}</span>
              <div className="flex flex-col gap-1.5">
                <span className="font-semibold text-cv-text-primary">{t.title}</span>
                <span className="text-body leading-relaxed text-cv-text-secondary">{t.what}</span>
                <span className="text-caption leading-relaxed text-cv-text-primary">
                  <span className="text-cv-text-tertiary">For creators: </span>
                  {t.forCreators}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">From TikTok&apos;s announcements, as published or reported at the time. Checked October 2026.</figcaption>
    </figure>
  );
}

/* ── Myths ───────────────────────────────────────────────────────────── */

const VERDICT_TONE: Record<Myth["verdict"], string> = {
  "Not from TikTok": "text-cv-warning",
  "Half true": "text-cv-info",
  False: "text-cv-danger",
};

export function TikTokMyths(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border">
        {TIKTOK_MYTHS.map((m) => (
          <div key={m.myth} className="grid grid-cols-1 gap-2 bg-cv-bg-surface px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:gap-6">
            <div className="flex flex-col gap-1">
              <span className="text-body text-cv-text-secondary">&ldquo;{m.myth}&rdquo;</span>
              <span className={cn("font-mono text-caption font-semibold uppercase tracking-[0.06em]", VERDICT_TONE[m.verdict])}>{m.verdict}</span>
            </div>
            <span className="text-body leading-relaxed text-cv-text-primary">{m.truth}</span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">&ldquo;Not from TikTok&rdquo; means TikTok has never published it, not that it&apos;s impossible.</figcaption>
    </figure>
  );
}

/* ── Sources ─────────────────────────────────────────────────────────── */

export function TikTokSources(): React.ReactElement {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-surface px-5 py-4">
      <span className={LABEL}>Primary sources</span>
      {TIKTOK_ALGORITHM_SOURCES.map((s) => (
        <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" className="text-caption leading-relaxed text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
          {s.label}
        </a>
      ))}
    </div>
  );
}
