import { CopyButton } from "../niche/CopyButton";
import { SPOKEN_WORD_BUDGETS } from "@/lib/video-script/generate-script-pack";
import { cn } from "@/lib/utils";
import { ArrowDown } from "lucide-react";

// MDX blocks for the Shorts craft posts (hooks, faceless how-to). Registered
// in mdx-components.tsx. Server components, no animation.

/* ── Hook anatomy: first frame + on-screen text + spoken line ────────── */

const LAYERS = [
  { label: "First frame", span: [0, 0.2], note: "What they see before a single word. Something is already moving." },
  { label: "On-screen text", span: [0, 2], note: "Read with the sound off. It adds to the line instead of repeating it." },
  { label: "Spoken line", span: [0.2, 3], note: "The hook itself. Its surprising part lands inside three seconds." },
] as const;

export function HookAnatomy({ caption }: { caption?: string }): React.ReactElement {
  return (
    <figure>
      <div
        role="img"
        aria-label="A Short's first three seconds in three layers: the first frame shows an open plain at dusk, the on-screen text reads 'Australia lost a war. To birds.', and the narrator says 'In 1932, Australia declared war on emus. The emus won.'"
        className="grid grid-cols-1 items-center gap-8 rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:p-8"
      >
        {/* phone */}
        <div className="relative mx-auto aspect-[9/16] w-[180px] overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-deep" aria-hidden>
          <div
            className="absolute inset-0"
            style={{ background: "radial-gradient(ellipse 90% 55% at 50% 72%, rgba(201,162,39,0.30), transparent 70%), linear-gradient(180deg, transparent 55%, rgba(201,162,39,0.10))" }}
          />
          {/* an open plain at dusk: sun on the horizon, ground below */}
          <span className="absolute left-1/2 top-[52%] size-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cv-accent/70 blur-[2px]" />
          <span className="absolute inset-x-0 bottom-0 top-[56%] border-t border-cv-accent/40 bg-cv-bg-surface" />
          <div className="absolute inset-x-3 top-[18%] rounded-md bg-cv-bg-deep/80 px-2 py-1.5 text-center font-display text-label font-bold leading-tight text-cv-text-primary">
            Australia lost a war. To birds.
          </div>
          <div className="absolute inset-x-3 bottom-[10%] text-center font-display text-body font-bold leading-tight text-cv-text-primary">
            In 1932, Australia <span className="text-cv-accent">declared</span>
          </div>
          <span className="absolute right-2 top-2 rounded-sm bg-cv-bg-deep/80 px-1.5 py-0.5 font-mono text-caption text-cv-text-secondary">0:01</span>
        </div>

        {/* layers on a 0-3s timeline */}
        <div className="min-w-0">
          <div className="mb-3 grid grid-cols-[110px_minmax(0,1fr)] gap-3 font-mono text-caption text-cv-text-tertiary sm:grid-cols-[130px_minmax(0,1fr)]" aria-hidden>
            <span />
            <span className="flex justify-between">
              <span>0s</span>
              <span>1s</span>
              <span>2s</span>
              <span>3s</span>
            </span>
          </div>
          <ol className="flex flex-col gap-5" style={{ listStyle: "none", padding: 0 }}>
            {LAYERS.map((l) => (
              <li key={l.label} className="grid grid-cols-[110px_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[130px_minmax(0,1fr)]" style={{ margin: 0, padding: 0 }}>
                <span className="pt-0.5 text-label font-semibold text-cv-text-primary">{l.label}</span>
                <span className="min-w-0">
                  <span className="relative block h-2 rounded-full bg-cv-bg-deep">
                    <span
                      className="absolute inset-y-0 rounded-full bg-cv-accent"
                      style={{ left: `${(l.span[0] / 3) * 100}%`, width: `${Math.max(((l.span[1] - l.span[0]) / 3) * 100, 4)}%` }}
                    />
                  </span>
                  <span className="mt-2 block text-body text-cv-text-secondary">{l.note}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-6 border-t border-cv-border pt-4 text-body text-cv-text-primary">
            <span className="text-cv-text-tertiary">Spoken: </span>&ldquo;In 1932, Australia declared war on emus. The emus won.&rdquo;
          </div>
        </div>
      </div>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}

/* ── Hook examples for one pattern, by niche ─────────────────────────── */

export function HookExamples({ items }: { items: { niche: string; line: string }[] }): React.ReactElement {
  return (
    <ul className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface" style={{ listStyle: "none", padding: 0 }}>
      {items.map((it, i) => (
        // inline reset: .cv-prose li padding/margins would otherwise win over utilities
        <li key={it.line} className={cn(i > 0 && "border-t border-cv-border")} style={{ margin: 0, padding: 0 }}>
          <div className="grid grid-cols-1 gap-1 px-5 py-4 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
            <span className="text-caption font-medium uppercase tracking-[0.06em] text-cv-text-tertiary">{it.niche}</span>
            <span className="text-cv-text-primary">&ldquo;{it.line}&rdquo;</span>
            <CopyButton text={it.line} label="Copy hook" className="hidden size-7 sm:flex" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ── Before / after rewrites ─────────────────────────────────────────── */

export function HookFix({ items }: { items: { before: string; after: string; why: string }[] }): React.ReactElement {
  return (
    <ol className="flex flex-col gap-4" style={{ listStyle: "none", padding: 0 }}>
      {items.map((it) => (
        <li key={it.before} className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface" style={{ margin: 0, padding: 0 }}>
          <div className="flex flex-col gap-2 px-5 pb-3 pt-4">
            <span className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-danger">Before</span>
            <span className="text-cv-text-secondary line-through decoration-cv-text-disabled">{it.before}</span>
          </div>
          <div className="flex justify-center" aria-hidden>
            <ArrowDown className="size-4 text-cv-text-tertiary" />
          </div>
          <div className="flex flex-col gap-2 px-5 pb-4 pt-3">
            <span className="text-caption font-semibold uppercase tracking-[0.06em] text-cv-success">After</span>
            <span className="font-medium text-cv-text-primary">{it.after}</span>
          </div>
          <div className="border-t border-cv-border bg-cv-bg-deep px-5 py-3 text-body text-cv-text-secondary">{it.why}</div>
        </li>
      ))}
    </ol>
  );
}

/* ── Word budget per length (the numbers CreatVid's script writer uses) ─ */

export function WordBudget({ caption }: { caption?: string }): React.ReactElement {
  const rows = ([30, 60, 90] as const).map((s) => ({ seconds: s, ...SPOKEN_WORD_BUDGETS[s] }));
  const max = Math.max(...rows.map((r) => r.max));
  return (
    <figure>
      <div className="rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:p-6">
        <div role="table" aria-label="Spoken words per Short length: range and target">
          <div role="row" className="grid grid-cols-[3.5rem_minmax(0,1fr)_4.5rem] gap-4 pb-3 text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">
            <span role="columnheader">Length</span>
            <span role="columnheader">Words of narration</span>
            <span role="columnheader" className="text-right">Aim for</span>
          </div>
          {rows.map((r) => (
            <div role="row" key={r.seconds} className="grid grid-cols-[3.5rem_minmax(0,1fr)_4.5rem] items-start gap-4 py-2.5">
              <span role="rowheader" className="font-mono text-label font-semibold text-cv-text-primary">{r.seconds}s</span>
              <span role="cell" className="min-w-0 pt-1">
                <span className="relative block h-3 rounded-full bg-cv-bg-deep" aria-hidden>
                  <span className="absolute inset-y-0 rounded-full bg-cv-accent/35" style={{ left: `${(r.min / max) * 100}%`, width: `${((r.max - r.min) / max) * 100}%` }} />
                  <span className="absolute inset-y-0 w-1 rounded-full bg-cv-accent" style={{ left: `calc(${(r.target / max) * 100}% - 2px)` }} />
                </span>
                <span className="mt-1 block font-mono text-caption text-cv-text-tertiary">
                  {r.min}–{r.max} words
                </span>
              </span>
              <span role="cell" className="text-right font-mono text-body font-semibold tabular-nums text-cv-text-primary">~{r.target}</span>
            </div>
          ))}
        </div>
      </div>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}

/* ── Beat map of a 60-second Short ───────────────────────────────────── */

const BEATS = [
  { label: "Hook", from: 0, to: 3, note: "The first line. Nothing before it." },
  { label: "Setup", from: 3, to: 10, note: "Just enough context to follow." },
  { label: "Point 1", from: 10, to: 24, note: "Strongest fact first." },
  { label: "Point 2", from: 24, to: 38, note: "A new image, a new angle." },
  { label: "Turn", from: 38, to: 52, note: "The surprise or the twist." },
  { label: "Payoff", from: 52, to: 60, note: "Answer the hook. Stop." },
];

export function ShortBeats({ caption }: { caption?: string }): React.ReactElement {
  return (
    <figure>
      <div
        role="img"
        aria-label="Beat map of a 60-second Short: hook 0 to 3 seconds, setup to 10, point one to 24, point two to 38, a turn to 52, payoff to 60."
        className="rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:p-6"
      >
        <div className="flex h-10 gap-0.5 overflow-hidden rounded-md" aria-hidden>
          {BEATS.map((b, i) => (
            <span
              key={b.label}
              className={cn("flex items-center justify-center text-caption font-semibold", i === 0 ? "bg-cv-accent text-cv-accent-ink" : i === BEATS.length - 1 ? "bg-cv-accent/45 text-cv-text-primary" : "bg-cv-bg-deep text-cv-text-secondary")}
              style={{ width: `${((b.to - b.from) / 60) * 100}%` }}
            >
              {b.to - b.from >= 7 ? b.label : ""}
            </span>
          ))}
        </div>
        <div className="mt-1 flex justify-between font-mono text-caption text-cv-text-tertiary" aria-hidden>
          <span>0s</span>
          <span>30s</span>
          <span>60s</span>
        </div>
        <ol className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3" style={{ listStyle: "none", padding: 0 }} aria-hidden>
          {BEATS.map((b) => (
            <li key={b.label} style={{ margin: 0, padding: 0 }}>
              <span className="block text-label font-semibold text-cv-text-primary">
                {b.label} <span className="font-mono font-normal text-cv-text-tertiary">{b.from}–{b.to}s</span>
              </span>
              <span className="block text-caption text-cv-text-secondary">{b.note}</span>
            </li>
          ))}
        </ol>
      </div>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}
