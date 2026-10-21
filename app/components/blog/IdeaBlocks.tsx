import { CopyButton } from "../niche/CopyButton";
import { buttonClasses } from "../ui/Button";
import { InViewMotion } from "./InViewMotion";
import { CHANNEL_FORMATS, PACES, monthlyCost } from "@/lib/content/channel-ideas";
import { getNiche, nichePath } from "@/lib/content/niches";
import { n } from "@/lib/content/video-costs";
import { EXAMPLE_SCRIPT, EXAMPLE_SCRIPT_LENGTH, beatTimings } from "@/lib/content/shorts-script";
import { cn } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

// MDX blocks for idea-list posts. Registered in mdx-components.tsx.

/**
 * Numbered ideas, each with a ready-to-use opening line. `start` continues
 * numbering across groups. `check` (optional) is the one fact the video rests
 * on, so readers know what to verify before they render.
 */
export function IdeaList({ start = 1, items }: { start?: number; items: { idea: string; hook: string; check?: string }[] }): React.ReactElement {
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
              {it.check ? (
                // a div, not a <p>: .cv-prose p sizing would otherwise override text-caption
                <div className="mt-3 text-caption leading-relaxed text-cv-text-tertiary">
                  <span className="font-medium text-cv-text-secondary">Fact to check: </span>
                  {it.check}
                </div>
              ) : null}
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

const SHAPE_NOTES: Record<string, string> = {
  Hook: "Name what the viewer is doing right now.",
  Problem: "Why it keeps them stuck, without blame.",
  Shift: "One new way to see it.",
  Proof: "An everyday moment they've lived.",
  Action: "One small thing to do today.",
};

/**
 * The motivation format's five beats, sized by their real share of the Shorts
 * Script Generator's example script (lib/content/shorts-script.ts), so the
 * proportions match what the tool writes.
 */
export function MotivationShape({ caption }: { caption?: string }): React.ReactElement {
  const times = beatTimings(EXAMPLE_SCRIPT.beats, EXAMPLE_SCRIPT_LENGTH);
  const beats = EXAMPLE_SCRIPT.beats.map((b, i) => ({ label: b.label, ...times[i] }));
  const total = beats[beats.length - 1].end;
  return (
    <figure>
      <div
        role="img"
        aria-label={`Five beats of a ${EXAMPLE_SCRIPT_LENGTH}-second motivation Short: ${beats.map((b) => `${b.label} ${b.start} to ${b.end} seconds`).join(", ")}.`}
        className="rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:p-6"
      >
        <div className="flex h-10 gap-0.5 overflow-hidden rounded-md" aria-hidden>
          {beats.map((b, i) => (
            <span
              key={b.label}
              className={cn(
                "flex items-center justify-center text-caption font-semibold",
                i === 2 ? "bg-cv-accent text-cv-accent-ink" : i === beats.length - 1 ? "bg-cv-accent/45 text-cv-text-primary" : "bg-cv-bg-deep text-cv-text-secondary",
              )}
              style={{ width: `${((b.end - b.start) / total) * 100}%` }}
            >
              {b.label}
            </span>
          ))}
        </div>
        <div className="mt-1 flex justify-between font-mono text-caption text-cv-text-tertiary" aria-hidden>
          <span>0s</span>
          <span>{total}s</span>
        </div>
        <ol className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-5" style={{ listStyle: "none", padding: 0 }} aria-hidden>
          {beats.map((b) => (
            <li key={b.label} style={{ margin: 0, padding: 0 }}>
              <span className="block text-label font-semibold text-cv-text-primary">
                {b.label} <span className="font-mono font-normal text-cv-text-tertiary">{b.start}–{b.end}s</span>
              </span>
              <span className="block text-caption text-cv-text-secondary">{SHAPE_NOTES[b.label]}</span>
            </li>
          ))}
        </ol>
      </div>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}

/**
 * What each faceless format costs per 60-second video and per month when
 * posting daily, with the smallest plan that covers it. Read from the billing
 * rate card (lib/content/video-costs.ts), so a post never quotes stale prices.
 */
export function FormatCosts({ caption }: { caption?: string }): React.ReactElement {
  const daily = PACES.find((p) => p.id === "daily") ?? PACES[1];
  return (
    <figure>
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table>
          <thead>
            <tr>
              <th scope="col">Format</th>
              <th scope="col">What viewers see</th>
              <th scope="col">Credits per video</th>
              <th scope="col">Daily, per month</th>
            </tr>
          </thead>
          <tbody>
            {CHANNEL_FORMATS.map((f) => {
              const cost = monthlyCost(f.id, daily.id);
              return (
                <tr key={f.id}>
                  <td>{f.name}</td>
                  <td>{f.what.charAt(0).toUpperCase() + f.what.slice(1)}</td>
                  <td className="font-mono">{n(cost.perVideo)}</td>
                  <td>
                    <span className="font-mono">{n(cost.perMonth)}</span>
                    <span className="block text-caption text-cv-text-tertiary">{cost.plan ? `${cost.plan} plan` : "Above every plan"}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}
