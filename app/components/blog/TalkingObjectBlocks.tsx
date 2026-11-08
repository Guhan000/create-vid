import { SHOWCASE } from "../landing/showcase-samples";
import { CopyButton } from "../niche/CopyButton";
import { VideoLoop } from "./VideoLoop";
import { PIGGY_BANK_BIT, PIGGY_BANK_SCRIPT, timeBit } from "@/lib/content/talking-objects";
import { NARRATOR_WPM } from "@/lib/content/speech-time";
import { cn } from "@/lib/utils";

// Blocks for "How to Make Talking Object Videos" (/blog/how-to-make-talking-object-videos).
// The clips are real CreatVid 3D character renders (the showcase set); the
// script and its timing come from lib/content/talking-objects.ts.

const EXAMPLES = [
  { sample: SHOWCASE.useCases.coaches, object: "Piggy bank", angle: "A money habit" },
  { sample: SHOWCASE.home.character, object: "Cactus", angle: "A science fact" },
  { sample: SHOWCASE.modes.character, object: "Avocado", angle: "A nutrition myth" },
] as const;

/** Three talking objects made in CreatVid, side by side. */
export function ObjectExamples({ caption }: { caption?: string }): React.ReactElement {
  return (
    <figure>
      <ul className="grid grid-cols-3 gap-2 sm:gap-4" style={{ listStyle: "none", padding: 0 }}>
        {EXAMPLES.map((e) => (
          <li key={e.object} style={{ margin: 0, padding: 0 }}>
            <VideoLoop
              src={e.sample.video}
              poster={e.sample.poster}
              label={`Talking ${e.object.toLowerCase()} made in CreatVid: ${e.angle.toLowerCase()}, told by the object`}
              aspect="9/16"
              className="rounded-lg border-cv-border-strong"
            />
            <p className="mt-2 text-label font-semibold text-cv-text-primary" style={{ margin: "8px 0 0" }}>
              {e.object}
            </p>
            <p className="text-caption text-cv-text-secondary" style={{ margin: 0 }}>
              {e.angle}
            </p>
          </li>
        ))}
      </ul>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}

function sec(value: number): string {
  return value.toFixed(1).replace(/\.0$/, "");
}

/** The five-beat piggy bank bit on a time bar, with each beat's job and line. */
export function BitTimeline({ caption }: { caption?: string }): React.ReactElement {
  const { beats, words, seconds } = timeBit(PIGGY_BANK_BIT);
  return (
    <figure>
      <div className="rounded-xl border border-cv-border bg-cv-bg-elevated p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-label font-semibold text-cv-text-primary" style={{ margin: 0 }}>
            Piggy bank bit · <span className="font-mono font-normal text-cv-text-secondary">{words} words ≈ {sec(seconds)}s</span>
          </p>
          <CopyButton text={PIGGY_BANK_SCRIPT} label="Copy the full script" className="size-8" />
        </div>
        <div className="mt-4 flex h-9 gap-0.5 overflow-hidden rounded-md" aria-hidden>
          {beats.map((b, i) => (
            <span
              key={b.tag}
              className={cn(
                "flex items-center justify-center text-caption font-semibold",
                i === 0 ? "bg-cv-accent text-cv-accent-ink" : i === beats.length - 1 ? "bg-cv-accent/45 text-cv-text-primary" : "bg-cv-bg-deep text-cv-text-secondary",
              )}
              style={{ width: `${((b.end - b.start) / seconds) * 100}%` }}
            >
              {b.end - b.start >= 3 ? b.tag : ""}
            </span>
          ))}
        </div>
        <div className="mt-1 flex justify-between font-mono text-caption text-cv-text-tertiary" aria-hidden>
          <span>0s</span>
          <span>{sec(seconds)}s</span>
        </div>
        <ol className="mt-5 flex flex-col divide-y divide-cv-border" style={{ listStyle: "none", padding: 0 }}>
          {beats.map((b) => (
            <li key={b.tag} className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4" style={{ margin: 0 }}>
              <span className="text-label font-semibold text-cv-text-primary">
                {b.tag} <span className="font-mono font-normal text-cv-text-tertiary">{sec(b.start)}–{sec(b.end)}s</span>
              </span>
              <span>
                <span className="block text-body text-cv-text-primary">&ldquo;{b.line}&rdquo;</span>
                <span className="mt-1 block text-caption text-cv-text-secondary">{b.job}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">
        {caption ?? `Timed at ${NARRATOR_WPM} words a minute, the pace CreatVid's script writer budgets for a narrated Short.`}
      </figcaption>
    </figure>
  );
}
