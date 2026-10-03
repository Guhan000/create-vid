import { Reveal } from "./Reveal";
import {
  Captions,
  Clapperboard,
  FileText,
  ImageIcon,
  Mic,
  Music,
} from "lucide-react";

const nodes = [
  { Icon: FileText, title: "Script", meta: "scene-by-scene" },
  { Icon: Mic, title: "Voice", meta: "lifelike narration" },
  { Icon: ImageIcon, title: "Visuals", meta: "stock · moving · AI" },
  { Icon: Captions, title: "Captions", meta: "word-level timing" },
  { Icon: Music, title: "Music", meta: "mood-matched" },
  { Icon: Clapperboard, title: "Render", meta: "1080p, ready to post" },
] as const;

/* The beam is 25% of the track and travels from -25% to 100% of it linearly
   over 6s, so its centre reaches node i at ((i/5)·100 + 12.5) / 125 of the
   cycle. Each node's glow is offset to fire right as the beam arrives. */
const CYCLE = 6;
function litDelay(i: number): string {
  const f = ((i / (nodes.length - 1)) * 100 + 12.5) / 125;
  return `${(f * CYCLE - 0.5).toFixed(2)}s`;
}

export function LandingPipeline(): React.ReactElement {
  return (
    <section
      id="pipeline"
      className="relative mx-auto max-w-page scroll-mt-24 px-4 pb-20 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="pipeline-heading"
    >
      <Reveal className="mx-auto mb-12 max-w-[640px] text-center">
        <h2
          id="pipeline-heading"
          className="mb-3 font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          You press Generate. Six jobs run themselves.
        </h2>
        <p className="text-base text-cv-text-secondary">
          Every step a video editor would do by hand happens in one pass &mdash;
          and every intermediate file is saved, so nothing is ever lost.
        </p>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="relative rounded-xl border border-cv-border bg-cv-bg-elevated px-5 py-8 sm:px-8 sm:py-10">
          {/* track + travelling beam (desktop) */}
          <div
            className="pointer-events-none absolute left-[calc(8.333%+1.667rem)] right-[calc(8.333%+1.667rem)] top-[calc(2.5rem+28px)] hidden h-px overflow-hidden bg-cv-border-strong lg:block"
            aria-hidden
          >
            <div
              className="animate-cv-beam h-full w-1/4"
              style={{
                background:
                  "linear-gradient(90deg, transparent, var(--cv-accent), transparent)",
                animationDuration: `${CYCLE}s`,
                animationTimingFunction: "linear",
              }}
            />
          </div>

          <ol className="relative grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
            {nodes.map(({ Icon, title, meta }, i) => (
              <li key={title} className="flex flex-col items-center text-center">
                <span
                  className="animate-cv-node-lit relative flex size-14 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep text-cv-text-primary"
                  style={{ animationDelay: litDelay(i), animationDuration: `${CYCLE}s` }}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.7} aria-hidden />
                  <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full border border-cv-border bg-cv-bg-card font-mono text-caption font-semibold text-cv-text-tertiary">
                    {i + 1}
                  </span>
                </span>
                <div className="mt-3 text-body font-semibold text-cv-text-primary">{title}</div>
                <div className="mt-0.5 font-mono text-caption text-cv-text-tertiary">{meta}</div>
              </li>
            ))}
          </ol>

          {/* live log ticker */}
          <div className="mt-9 flex flex-col gap-3 border-t border-cv-border pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 font-mono text-caption text-cv-text-secondary">
              <span className="animate-cv-pulse size-2 rounded-full bg-cv-accent" aria-hidden />
              <span>
                generating &ldquo;why the ocean glows at night&rdquo;
                <span className="animate-cv-caret ml-0.5 text-cv-accent" aria-hidden>_</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-cv-bg-card sm:w-64">
              <div className="animate-cv-render h-full w-[97%] rounded-full bg-cv-accent" />
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
