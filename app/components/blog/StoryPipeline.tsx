import { InViewMotion } from "./InViewMotion";
import { Captions, FileText, Gamepad2, Mic } from "lucide-react";

// Motion graphic for the Reddit-story post: post → voice → captions → gameplay.
// Pure CSS loops (no video bytes), paused off screen by InViewMotion and
// static under reduced motion. Timings share the landing pipeline's 6s cycle.

const CYCLE = 6;
/** Beam centre reaches station i (of 4) at this delay; see LandingPipeline. */
function litDelay(i: number): string {
  const f = ((i / 3) * 100 + 12.5) / 125;
  return `${(f * CYCLE - 0.5).toFixed(2)}s`;
}

const WORDS = ["My", "roommate", "had", "a", "secret"];
const BARS = [0.5, 0.9, 0.35, 0.75, 1, 0.6, 0.85, 0.4, 0.7, 0.95, 0.5, 0.8];

function Station({
  index,
  Icon,
  title,
  meta,
  children,
}: {
  index: number;
  Icon: typeof FileText;
  title: string;
  meta: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <li className="relative flex flex-col items-center text-center">
      <span
        className="animate-cv-node-lit relative flex size-14 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-surface"
        style={{ animationDelay: litDelay(index) }}
      >
        <Icon className="size-5 text-cv-text-primary" strokeWidth={1.75} aria-hidden />
      </span>
      <span className="mt-3 text-label font-semibold text-cv-text-primary">
        <span className="mr-1.5 font-mono text-cv-text-tertiary">{index + 1}</span>
        {title}
      </span>
      <span className="text-caption text-cv-text-tertiary">{meta}</span>
      <div className="mt-4 flex h-28 w-full max-w-[200px] items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep/60 p-3">
        {children}
      </div>
    </li>
  );
}

export function StoryPipeline({ caption }: { caption?: string }): React.ReactElement {
  return (
    <figure className="not-prose my-10">
      <InViewMotion>
        <div
          role="img"
          aria-label="Four steps: a Reddit post, a voice reading it, word-by-word captions, and gameplay underneath"
          className="relative rounded-xl border border-cv-border bg-cv-bg-elevated px-4 py-8 sm:px-6"
        >
          {/* track + travelling beam (desktop) */}
          <div
            className="pointer-events-none absolute left-[12.5%] right-[12.5%] top-[calc(2rem+28px)] hidden h-px overflow-hidden bg-cv-border-strong md:block"
            aria-hidden
          >
            <div
              className="animate-cv-beam h-full w-1/4"
              style={{ background: "linear-gradient(90deg, transparent, var(--cv-accent), transparent)" }}
            />
          </div>

          <ol className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4" aria-hidden>
            <Station index={0} Icon={FileText} title="Post" meta="hook on screen">
              <div className="animate-cv-card-pop w-full rounded-sm border border-white/10 bg-cv-bg-card p-2.5 text-left">
                <div className="flex items-center gap-1.5">
                  <span className="size-3.5 rounded-full bg-cv-channel-youtube/80" />
                  <span className="h-1.5 w-12 rounded-full bg-white/25" />
                </div>
                <div className="mt-2 h-2 w-full rounded-full bg-white/70" />
                <div className="mt-1 h-2 w-3/4 rounded-full bg-white/70" />
                <div className="mt-2 flex gap-1">
                  <span className="h-2 w-6 rounded-full bg-white/15" />
                  <span className="h-2 w-6 rounded-full bg-white/15" />
                </div>
              </div>
            </Station>

            <Station index={1} Icon={Mic} title="Voice" meta="AI narration">
              <div className="flex h-12 items-center gap-1">
                {BARS.map((h, i) => (
                  <span
                    key={i}
                    className="animate-cv-eq w-1 rounded-full bg-cv-text-secondary"
                    style={{ height: `${h * 100}%`, animationDelay: `${(i * 0.09).toFixed(2)}s` }}
                  />
                ))}
              </div>
            </Station>

            <Station index={2} Icon={Captions} title="Captions" meta="word by word">
              <p className="font-display text-body-lg font-bold uppercase leading-snug text-white">
                {WORDS.map((w, i) => (
                  <span
                    key={w}
                    className="animate-cv-karaoke mx-0.5"
                    style={{ animationDuration: "3s", animationDelay: `${(i * 0.36).toFixed(2)}s` }}
                  >
                    {w}
                  </span>
                ))}
              </p>
            </Station>

            <Station index={3} Icon={Gamepad2} title="Gameplay" meta="keeps eyes on screen">
              <div className="relative aspect-[9/16] h-full overflow-hidden rounded-sm border border-white/12 bg-cv-mode-gameplay">
                <div
                  className="animate-cv-stripes absolute inset-0 opacity-40"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(0deg, transparent 0 24px, rgba(242,166,90,0.5) 24px 32px)",
                  }}
                />
                <span className="absolute inset-x-1 top-1/3 h-3 rounded-xs bg-white/80" />
                <span className="absolute inset-x-2 bottom-1/4 h-1.5 rounded-full bg-white/90" />
              </div>
            </Station>
          </ol>
        </div>
      </InViewMotion>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}
