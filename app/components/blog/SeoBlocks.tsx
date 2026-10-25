import { METADATA_LEDGER, PHRASE_TEST, SEARCH_SIGNALS, SEO_MYTHS, type LedgerWeight } from "@/lib/content/youtube-seo";
import { cn } from "@/lib/utils";

// MDX blocks for "YouTube SEO: How to Rank Videos in Search". Registered in
// mdx-components.tsx. Every quote and limit comes from lib/content/youtube-seo.ts.
// Divs instead of lists and tables, so .cv-prose list and table styles never
// reach them.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";

/* ── The three things search ranks on ────────────────────────────────── */

export function SearchSignals(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-3">
        {SEARCH_SIGNALS.map((s, i) => (
          <div key={s.id} className="flex flex-col gap-4 bg-cv-bg-surface p-5">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
              <span className="font-display text-2xl font-bold leading-tight tracking-tight text-cv-text-primary">{s.name}</span>
            </div>
            <span className="border-l-2 border-cv-accent/60 pl-3 text-body leading-relaxed text-cv-text-secondary">&ldquo;{s.quote}&rdquo;</span>
            <div className="flex flex-col gap-2 border-t border-cv-border pt-3">
              <span className={LABEL}>What you control</span>
              {s.control.map((c) => (
                <span key={c} className="text-caption leading-relaxed text-cv-text-primary">
                  {c}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Quotes from YouTube Help, &ldquo;How YouTube search works&rdquo;. YouTube adds that the weight of each &ldquo;may vary by search type&rdquo;.
      </figcaption>
    </figure>
  );
}

/* ── Field by field ──────────────────────────────────────────────────── */

const WEIGHT_TONE: Record<LedgerWeight, string> = {
  "More important": "border-cv-accent/50 bg-cv-accent/10 text-cv-text-primary",
  "Named in ranking": "border-cv-accent/50 bg-cv-accent/10 text-cv-text-primary",
  "Helps viewers": "border-cv-border-strong bg-cv-bg-elevated text-cv-text-secondary",
  "A label": "border-cv-border-strong bg-cv-bg-elevated text-cv-text-secondary",
  Minimal: "border-cv-border bg-cv-bg-deep text-cv-text-tertiary",
};

export function MetadataLedger(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div className="hidden grid-cols-[8rem_minmax(0,1.3fr)_8.5rem_minmax(0,1fr)] gap-4 border-b border-cv-border bg-cv-bg-elevated px-5 py-3 md:grid">
          <span className={LABEL}>Field</span>
          <span className={LABEL}>What YouTube says</span>
          <span className={LABEL}>Limit</span>
          <span className={LABEL}>Do this</span>
        </div>
        <div className="divide-y divide-cv-border">
          {METADATA_LEDGER.map((row) => (
            <div key={row.field} className="grid grid-cols-1 gap-2 px-5 py-4 md:grid-cols-[8rem_minmax(0,1.3fr)_8.5rem_minmax(0,1fr)] md:gap-4">
              <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-start">
                <span className="font-semibold text-cv-text-primary">{row.field}</span>
                <span className={cn("rounded-full border px-2 py-0.5 text-caption font-medium", WEIGHT_TONE[row.weight])}>{row.weight}</span>
              </div>
              <span className="text-body leading-relaxed text-cv-text-secondary">{row.says}</span>
              <span className="font-mono text-caption leading-relaxed text-cv-text-secondary md:pt-1">
                <span className="text-cv-text-tertiary md:hidden">Limit: </span>
                {row.limit}
              </span>
              <span className="text-body leading-relaxed text-cv-text-primary">{row.doThis}</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        From YouTube Help and the YouTube Data API, checked October 2026. The tag limit counts the commas between tags, and a tag with a space costs two more characters.
      </figcaption>
    </figure>
  );
}

/* ── Choosing the phrase ─────────────────────────────────────────────── */

const VERDICT_TONE = {
  good: "text-cv-success",
  neutral: "text-cv-info",
  warn: "text-cv-warning",
  bad: "text-cv-danger",
} as const;

export function PhraseTest(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
        <div className="border-b border-cv-border bg-cv-bg-elevated px-5 py-4">
          <span className={LABEL}>The video</span>
          <p className="mt-1 text-body-lg text-cv-text-primary">{PHRASE_TEST.video}</p>
        </div>
        <div className="divide-y divide-cv-border">
          {PHRASE_TEST.phrases.map((p) => (
            <div key={p.phrase} className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] sm:gap-6">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-body text-cv-text-primary">&ldquo;{p.phrase}&rdquo;</span>
                <span className={cn("font-mono text-caption font-semibold uppercase tracking-[0.06em]", VERDICT_TONE[p.tone])}>{p.verdict}</span>
              </div>
              <span className="text-body leading-relaxed text-cv-text-secondary">{p.why}</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">One main phrase per video, and one video per phrase. Variations of the same search belong in the description, not in a second upload.</figcaption>
    </figure>
  );
}

/* ── Myths ───────────────────────────────────────────────────────────── */

export function SeoMyths(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border">
        {SEO_MYTHS.map((m) => (
          <div key={m.myth} className="grid grid-cols-1 gap-2 bg-cv-bg-surface px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:gap-6">
            <span className="text-body text-cv-text-tertiary line-through decoration-cv-text-tertiary/60">{m.myth}</span>
            <span className="text-body leading-relaxed text-cv-text-primary">{m.truth}</span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">What YouTube&apos;s own documentation says, or doesn&apos;t, about five common claims.</figcaption>
    </figure>
  );
}
