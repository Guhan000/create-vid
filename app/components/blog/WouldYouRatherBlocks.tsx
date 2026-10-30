import { CopyButton } from "../niche/CopyButton";
import {
  WYR_CATEGORIES,
  WYR_CATEGORY_BY_ID,
  WYR_COLORS,
  WYR_FIXES,
  WYR_GAMES,
  WYR_TESTS,
  wyrOption,
  wyrText,
  type WyrCategoryId,
  type WyrQuestion,
} from "@/lib/content/would-you-rather";
import { cn } from "@/lib/utils";

// MDX blocks for "Would You Rather Questions". Registered in
// mdx-components.tsx. Every question, test, fix and game comes from
// lib/content/would-you-rather.ts, which the Would You Rather Generator's
// Shuffle also draws from. Divs instead of lists and tables, so .cv-prose list
// and table styles never reach them. The red and blue are the card's colors
// (WYR_COLORS), used as small markers only.

const LABEL = "font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary";

/** Same rule as the heading ids in mdx-components.tsx, so the jump links land. */
function anchor(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function Side({ letter, text }: { letter: "A" | "B"; text: string }): React.ReactElement {
  return (
    <div className="flex items-start gap-3">
      <span
        className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md font-mono text-caption font-bold leading-none text-cv-text-primary"
        style={{ background: letter === "A" ? WYR_COLORS.a : WYR_COLORS.b }}
        aria-hidden
      >
        {letter}
      </span>
      <span className="min-w-0 flex-1 break-words text-body leading-snug text-cv-text-primary">{wyrOption(text)}</span>
    </div>
  );
}

function QuestionCard({ q, n }: { q: WyrQuestion; n: number }): React.ReactElement {
  return (
    <div className="flex h-full flex-col gap-3 bg-cv-bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-caption text-cv-text-tertiary">{String(n).padStart(2, "0")}</span>
        <CopyButton text={wyrText(q)} label="Copy question" />
      </div>
      <p className="sr-only">{wyrText(q)}</p>
      <div className="flex flex-col gap-2" aria-hidden>
        <Side letter="A" text={q.a} />
        <span className="pl-9 font-mono text-caption uppercase text-cv-text-tertiary">or</span>
        <Side letter="B" text={q.b} />
      </div>
    </div>
  );
}

/* ── Jump links to each list ────────────────────────────────────────── */

export function WyrJump(): React.ReactElement {
  return (
    <nav aria-label="Question categories" className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
      <span className={LABEL}>Jump to a list</span>
      <div className="flex flex-wrap gap-2">
        {WYR_CATEGORIES.map((c) => (
          <a
            key={c.id}
            href={`#${anchor(c.name)}`}
            data-plain
            className="rounded-full border border-cv-border px-3 py-1 text-caption font-medium text-cv-text-secondary no-underline transition-colors duration-fast hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent pointer-coarse:py-2"
          >
            {c.short} <span className="text-cv-text-tertiary">· {c.questions.length}</span>
          </a>
        ))}
      </div>
    </nav>
  );
}

/* ── One category ───────────────────────────────────────────────────── */

export function WyrList({ category }: { category: WyrCategoryId }): React.ReactElement | null {
  const c = WYR_CATEGORY_BY_ID[category];
  if (!c) return null;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-lg text-cv-text-secondary">{c.intro}</p>
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2">
        {c.questions.map((q, i) => (
          <QuestionCard key={q.a} q={q} n={i + 1} />
        ))}
      </div>
    </div>
  );
}

/* ── Lopsided vs balanced, as a seesaw ──────────────────────────────── */

function Seesaw({ tilt }: { tilt: number }): React.ReactElement {
  return (
    <div className="relative mx-auto h-16 w-full max-w-[220px]" aria-hidden>
      <div className="absolute left-1/2 top-[22px] h-1.5 w-full rounded-full bg-cv-border-strong" style={{ transform: `translateX(-50%) rotate(${tilt}deg)` }}>
        <span className="absolute -top-4 left-1 size-4 rounded-sm" style={{ background: WYR_COLORS.a }} />
        <span className="absolute -top-4 right-1 size-4 rounded-sm" style={{ background: WYR_COLORS.b }} />
      </div>
      <span className="absolute left-1/2 top-[30px] h-0 w-0 -translate-x-1/2 border-x-[14px] border-b-[22px] border-x-transparent border-b-cv-text-tertiary" />
    </div>
  );
}

export function WyrBalance(): React.ReactElement {
  const lopsided = WYR_FIXES[0];
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-2">
        {[
          { name: "Lopsided", note: "Everyone picks A. Nothing to talk about.", q: lopsided.before, tilt: -14, tone: "text-cv-warning" },
          { name: "Balanced", note: "The room splits, and both sides argue.", q: lopsided.after, tilt: 0, tone: "text-cv-success" },
        ].map((v) => (
          <div key={v.name} className="flex flex-col gap-4 bg-cv-bg-surface p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <span className={cn("font-semibold", v.tone)}>{v.name}</span>
              <span className="text-caption text-cv-text-tertiary">{v.note}</span>
            </div>
            <Seesaw tilt={v.tilt} />
            <div className="flex flex-col gap-2">
              <Side letter="A" text={v.q.a} />
              <Side letter="B" text={v.q.b} />
            </div>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">The same idea, money, asked two ways. The fix doesn&apos;t make it easier; it makes both sides cost something.</figcaption>
    </figure>
  );
}

/* ── The four tests ─────────────────────────────────────────────────── */

export function WyrTests(): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2">
      {WYR_TESTS.map((t, i) => (
        <div key={t.id} className="flex flex-col gap-2 bg-cv-bg-surface p-5 sm:p-6">
          <span className={LABEL}>Test {i + 1}</span>
          <span className="text-title font-semibold text-cv-text-primary">{t.name}</span>
          <span className="text-body font-medium text-cv-text-primary">{t.rule}</span>
          <span className="text-body text-cv-text-secondary">{t.detail}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Five rewrites ──────────────────────────────────────────────────── */

export function WyrFixes(): React.ReactElement {
  return (
    <div className="flex flex-col gap-4">
      {WYR_FIXES.map((f, i) => (
        <div key={f.before.a} className="overflow-hidden rounded-lg border border-cv-border">
          <div className="grid grid-cols-1 gap-px bg-cv-border md:grid-cols-2">
            <div className="flex flex-col gap-3 bg-cv-bg-surface p-5">
              <div className="flex items-center justify-between gap-3">
                <span className={LABEL}>Before · {String(i + 1).padStart(2, "0")}</span>
                <span className="text-caption font-medium text-cv-warning">Weak</span>
              </div>
              <span className="text-body text-cv-text-secondary">{wyrText(f.before)}</span>
              <span className="mt-auto border-t border-cv-border pt-3 text-caption text-cv-text-tertiary">{f.problem}</span>
            </div>
            <div className="flex flex-col gap-3 bg-cv-bg-elevated p-5">
              <div className="flex items-center justify-between gap-3">
                <span className={LABEL}>After</span>
                <CopyButton text={wyrText(f.after)} label="Copy rewritten question" />
              </div>
              <span className="text-body font-medium text-cv-text-primary">{wyrText(f.after)}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Ways to play ───────────────────────────────────────────────────── */

export function WyrGames(): React.ReactElement {
  return (
    <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2">
      {WYR_GAMES.map((g, i) => (
        <div key={g.name} className="flex flex-col gap-2 bg-cv-bg-surface p-5 sm:p-6">
          <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
          <span className="text-title font-semibold text-cv-text-primary">{g.name}</span>
          <span className="text-body text-cv-text-secondary">{g.how}</span>
        </div>
      ))}
    </div>
  );
}
