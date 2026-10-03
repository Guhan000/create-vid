import { Reveal } from "./Reveal";
import { Check, X } from "lucide-react";

const oldWay = [
  "Research and write a script",
  "Record and clean up a voiceover",
  "Hunt for footage or generate images",
  "Cut it all together on a timeline",
  "Caption every word by hand",
  "Export, then upload app by app",
] as const;

const newWay = [
  "Type a topic or paste your script",
  "Pick a style, voice and caption look",
  "Press Generate",
  "Schedule it — or download and post",
] as const;

export function LandingCompare(): React.ReactElement {
  return (
    <section
      id="compare"
      className="mx-auto max-w-page scroll-mt-24 px-4 pb-20 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="compare-heading"
    >
      <Reveal className="mx-auto mb-12 max-w-[640px] text-center">
        <h2
          id="compare-heading"
          className="font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          An afternoon of editing, or four clicks
        </h2>
      </Reveal>

      <div className="grid gap-4 md:grid-cols-2">
        <Reveal>
          <div className="flex h-full flex-col rounded-xl border border-cv-border bg-cv-bg-surface p-6 sm:p-8">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-section font-semibold text-cv-text-secondary">Doing it by hand</h3>
              <span className="font-mono text-caption text-cv-text-tertiary">hours per video</span>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-cv-bg-card" aria-hidden>
              <div className="h-full w-full rounded-full bg-cv-text-disabled" />
            </div>
            <ul className="mt-6 flex flex-1 flex-col gap-3.5">
              {oldWay.map((s) => (
                <li key={s} className="flex items-start gap-3 text-body text-cv-text-tertiary">
                  <span className="mt-0.5 flex size-5 flex-none items-center justify-center rounded-full border border-cv-border text-cv-text-disabled">
                    <X className="h-3 w-3" aria-hidden />
                  </span>
                  <span className="line-through decoration-cv-text-disabled/60">{s}</span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="relative flex h-full flex-col overflow-hidden rounded-xl border border-cv-gold-muted bg-cv-bg-elevated p-6 sm:p-8">
            <div
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full"
              style={{ background: "radial-gradient(circle, rgba(201,162,39,0.22), transparent 70%)" }}
              aria-hidden
            />
            <div className="relative flex items-baseline justify-between gap-3">
              <h3 className="text-section font-semibold text-cv-text-primary">With CreatVid</h3>
              <span className="font-mono text-caption text-cv-accent">minutes per video</span>
            </div>
            <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-cv-bg-card" aria-hidden>
              <div className="h-full w-[14%] rounded-full bg-cv-accent" />
            </div>
            <ol className="relative mt-6 flex flex-1 flex-col gap-3.5">
              {newWay.map((s, i) => (
                <li key={s} className="flex items-start gap-3 text-body font-medium text-cv-text-primary">
                  <span className="mt-0.5 flex size-5 flex-none items-center justify-center rounded-full bg-cv-accent font-mono text-caption font-bold text-cv-accent-ink">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
            <div className="relative mt-6 flex items-center gap-2 rounded-lg border border-cv-border bg-cv-bg-deep/50 px-3.5 py-2.5 text-label text-cv-text-secondary">
              <Check className="h-3.5 w-3.5 text-cv-success" aria-hidden />
              Script, voice, visuals, captions and music included in every render
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
