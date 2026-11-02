import { evenShotDurations } from "@/lib/ai-film/timing";
import { cn } from "@/lib/utils";
import { MessageSquareQuote, Scissors, Sparkles, Wand2 } from "lucide-react";
import type { ReferenceImage } from "@/app/dashboard/components/create/ReferenceSlots";

/**
 * Live summary of the film being configured: a storyboard strip with the
 * planned shot rhythm, the engine and sound choices, and how the pipeline
 * works. Shown in the right rail on xl and in a drawer below it.
 */
export function FilmPlanCard({
  durationSeconds,
  aspect,
  references,
  sound,
  voiceStyle,
  styleLabel,
  qualityLabel,
  captionsLabel,
  credits,
}: {
  durationSeconds: 30 | 60 | 90;
  aspect: string;
  references: ReferenceImage[];
  sound: "dialogue" | "ambient";
  voiceStyle: "natural" | "expressive";
  styleLabel: string;
  qualityLabel: string;
  captionsLabel: string;
  credits: number;
}): React.ReactElement {
  const shots = evenShotDurations(durationSeconds);
  const average = Math.round((durationSeconds / shots.length) * 10) / 10;
  // Many narrow tiles: drop the shot number so each still shows its length.
  const dense = shots.length > 9;
  const rows: Array<[string, string]> = [
    ["Length", `${durationSeconds}s · ${aspect}`],
    ["Shots", `About ${shots.length}, ~${average}s each`],
    ["Video model", references.length ? "P-Video 2 Pro Reference" : "P-Video 2 Pro"],
    ["Sound", sound === "dialogue" ? `Dialogue + sound · ${voiceStyle === "expressive" ? "Expressive" : "Natural"}` : "Sound effects only"],
    ["Look", styleLabel],
    ["Quality", qualityLabel],
    ["Captions", captionsLabel],
  ];

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
      <div>
        <div className="flex items-baseline justify-between">
          <span className="text-caption font-medium text-cv-text-tertiary">Storyboard</span>
          <span className="font-mono text-caption tabular-nums text-cv-text-tertiary">{durationSeconds}s</span>
        </div>
        <div className="mt-2 flex h-14 gap-1" aria-hidden>
          {shots.map((seconds, i) => (
            <div
              key={i}
              style={{ flexGrow: seconds }}
              className={cn(
                "flex min-w-0 basis-0 flex-col rounded-sm border border-cv-border py-1",
                dense ? "items-center justify-center px-0.5" : "justify-between px-1.5",
                i % 2 ? "bg-cv-bg-card" : "bg-cv-bg-elevated",
              )}
            >
              {dense ? null : (
                <span className="font-mono text-caption leading-none text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
              )}
              <span className="truncate font-mono text-caption leading-none text-cv-text-secondary">{seconds}s</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-caption text-cv-text-tertiary">The planner sets the final shot count and lengths from your story.</p>
      </div>

      {references.length ? (
        <div className="flex items-center gap-2">
          {references.map((reference) => (
            // eslint-disable-next-line @next/next/no-img-element -- R2 upload thumbnails
            <img
              key={reference.objectKey}
              src={reference.url}
              alt={reference.name || reference.role}
              className="size-10 rounded-sm border border-cv-border object-cover"
            />
          ))}
          <span className="text-caption text-cv-text-secondary">
            {references.length === 1 ? "1 reference kept identical" : `${references.length} references kept identical`}
          </span>
        </div>
      ) : null}

      <dl className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 py-2">
            <dt className="text-caption text-cv-text-tertiary">{label}</dt>
            <dd className="min-w-0 truncate text-right text-label font-medium text-cv-text-primary">{value}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="text-caption text-cv-text-tertiary">Estimate</dt>
          <dd className="font-mono text-label font-semibold tabular-nums text-cv-accent">{credits.toLocaleString()} credits</dd>
        </div>
      </dl>

      <ol className="flex flex-col gap-3">
        {[
          { icon: Wand2, title: "Plan", body: "Your story becomes shots, camera moves and lines. Counts in your prompt are kept exactly." },
          { icon: Sparkles, title: "Frames", body: "Each shot's first frame is drawn, keeping your references' look." },
          {
            icon: MessageSquareQuote,
            title: "Shots",
            body: sound === "dialogue"
              ? "Each shot is filmed with its own voices and sound. A line that isn't heard clearly is re-filmed once, free."
              : "Each shot is filmed with its own sound effects and ambience.",
          },
          { icon: Scissors, title: "Final cut", body: `Shots are cut together to exactly ${durationSeconds}s. No voiceover, no stock music.` },
        ].map((step) => (
          <li key={step.title} className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-card text-cv-text-secondary">
              <step.icon className="size-3.5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-label font-medium text-cv-text-primary">{step.title}</span>
              <span className="block text-caption text-cv-text-secondary">{step.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
