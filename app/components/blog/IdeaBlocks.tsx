import { CopyButton } from "../niche/CopyButton";
import { buttonClasses } from "../ui/Button";
import { InViewMotion } from "./InViewMotion";
import { getNiche, nichePath } from "@/lib/content/niches";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

// MDX blocks for idea-list posts. Registered in mdx-components.tsx.

/** Numbered ideas, each with a ready-to-use opening line. `start` continues numbering across groups. */
export function IdeaList({ start = 1, items }: { start?: number; items: { idea: string; hook: string }[] }): React.ReactElement {
  return (
    <ol className="flex flex-col gap-3" style={{ listStyle: "none", padding: 0 }}>
      {items.map((it, i) => (
        // inline reset: .cv-prose li padding would otherwise win over utilities
        <li key={it.hook} style={{ margin: 0, padding: 0 }}>
          <div className="flex gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
            <span className="w-7 shrink-0 pt-0.5 font-mono text-label font-semibold text-cv-text-tertiary">{String(start + i).padStart(2, "0")}</span>
            <div className="min-w-0 flex-1">
              <p className="text-cv-text-primary">{it.idea}</p>
              <div className="mt-3 flex items-start gap-3 rounded-md border border-cv-border bg-cv-bg-deep px-4 py-3">
                <span className="flex-1 text-body italic leading-relaxed text-cv-text-secondary">
                  <span className="sr-only">Opening line: </span>&ldquo;{it.hook}&rdquo;
                </span>
                <CopyButton text={it.hook} label="Copy opening line" className="size-7" />
              </div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * Tension over a horror Short: calm, one wrong detail, climb, reveal, and a
 * curve that never comes back down. The line draws itself while on screen
 * (paused off screen, static under reduced motion).
 */
export function TensionCurve({ caption }: { caption?: string }): React.ReactElement {
  const points = [
    { x: 30, y: 173, label: "Normal" },
    { x: 165, y: 137, label: "One wrong detail" },
    { x: 300, y: 92, label: "It escalates" },
    { x: 435, y: 29, label: "The reveal" },
    { x: 570, y: 74, label: "No resolution" },
  ];
  return (
    <figure>
      <InViewMotion>
        <div
          role="img"
          aria-label="Tension curve: starts low and normal, rises with one wrong detail, climbs, peaks at the reveal, and stays high at the end instead of resolving."
          className="rounded-xl border border-cv-border bg-cv-bg-elevated px-4 pb-5 pt-6 sm:px-6"
        >
          <svg viewBox="0 0 600 200" className="h-auto w-full overflow-visible" aria-hidden>
            {[50, 100, 150].map((y) => (
              <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="var(--cv-border)" strokeDasharray="4 6" />
            ))}
            <path
              d="M30 173 C 90 173, 120 150, 165 137 S 250 110, 300 92 S 400 20, 435 29 S 520 70, 570 74"
              fill="none"
              stroke="var(--cv-accent)"
              strokeWidth="3"
              strokeLinecap="round"
              pathLength={1}
              className="animate-cv-draw"
            />
            {points.map((p, i) => (
              <circle
                key={p.label}
                cx={p.x}
                cy={p.y}
                r="6"
                fill="var(--cv-bg-deep)"
                stroke="var(--cv-text-primary)"
                strokeWidth="2"
                className="animate-cv-dot"
                style={{ animationDelay: `${(i * 0.7).toFixed(1)}s` }}
              />
            ))}
          </svg>
          <ol className="mt-3 grid grid-cols-5 gap-1 text-center" style={{ listStyle: "none", padding: 0 }}>
            {points.map((p) => (
              <li key={p.label} className="text-caption leading-tight text-cv-text-secondary" style={{ padding: 0, margin: 0 }}>
                {p.label}
              </li>
            ))}
          </ol>
        </div>
      </InViewMotion>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}

/**
 * Card pointing to a niche generator. While the niche page is still a draft
 * it points to the niche's mode page instead, so posts never link to a
 * noindex page and need no edit when the niche goes live.
 */
export function NicheCard({ slug }: { slug: string }): React.ReactElement | null {
  const niche = getNiche(slug);
  if (!niche) return null;
  const live = niche.status === "live";
  const href = live ? nichePath(niche.slug) : niche.related.mode;
  return (
    <aside className="relative overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface p-6 sm:p-8">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse 60% 80% at 100% 0%, rgba(201,162,39,0.14), transparent 70%)" }}
        aria-hidden
      />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-caption font-medium text-cv-text-tertiary">Make it with CreatVid</p>
          <p className="mt-1 font-display text-xl font-bold tracking-tight text-cv-text-primary">{niche.hero.title}</p>
          <p className="mt-2 text-body text-cv-text-secondary">{niche.summary}</p>
        </div>
        <Link href={href} data-plain className={buttonClasses({ variant: "primary", size: "md" })}>
          {live ? "Open the generator" : "Start a video"}
          <ArrowRight aria-hidden />
        </Link>
      </div>
    </aside>
  );
}
