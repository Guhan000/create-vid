import { Spinner } from "@/app/components/ui/Spinner";
import type { VideoGenerationFamilyId, VideoGenerationStatus, VideoGenerationStep } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { Check, Clock, X } from "lucide-react";
import { queueSummary, type VideoQueueInfo } from "./queue-status";

type Stage = { key: string; label: string; steps: readonly VideoGenerationStep[] };

/** User-facing stages. Internal steps collapse into these five. */
const narratedStages = [
  { key: "script", label: "Script", steps: ["scripting"] },
  { key: "voice", label: "Voice", steps: ["voicing", "transcribing", "music"] },
  { key: "visuals", label: "Visuals", steps: ["imaging", "videoing"] },
  { key: "render", label: "Render", steps: ["rendering"] },
  { key: "ready", label: "Ready", steps: [] },
] as const satisfies readonly Stage[];

/** AI Film has no script or voice: plan → keyframes → shots → final cut. */
const aiFilmStages = [
  { key: "plan", label: "Plan", steps: ["scripting"] },
  { key: "frames", label: "Frames", steps: ["imaging"] },
  { key: "shots", label: "Shots", steps: ["videoing"] },
  { key: "render", label: "Final cut", steps: ["rendering"] },
  { key: "ready", label: "Ready", steps: [] },
] as const satisfies readonly Stage[];

/** AI Clip: one model run, plus a short trim render only for very short picks. */
const aiClipStages = [
  { key: "queue", label: "Queued", steps: ["scripting"] },
  { key: "clip", label: "Generating", steps: ["imaging", "videoing"] },
  { key: "render", label: "Finishing", steps: ["rendering"] },
  { key: "ready", label: "Ready", steps: [] },
] as const satisfies readonly Stage[];

function stagesFor(family?: VideoGenerationFamilyId | null): readonly Stage[] {
  return family === "ai_film" ? aiFilmStages : family === "ai_clip" ? aiClipStages : narratedStages;
}

export function stageIndexFor(
  status: VideoGenerationStatus,
  currentStep: VideoGenerationStep | null,
  family?: VideoGenerationFamilyId | null,
): number {
  const stages = stagesFor(family);
  if (status === "completed") return stages.length - 1;
  if (!currentStep) return 0;
  const index = stages.findIndex((s) => (s.steps as readonly string[]).includes(currentStep));
  return index === -1 ? 0 : index;
}

export function stageLabelFor(
  status: VideoGenerationStatus,
  currentStep: VideoGenerationStep | null,
  family?: VideoGenerationFamilyId | null,
): string {
  if (status === "completed") return "Ready";
  if (status === "failed") return "Failed";
  return stagesFor(family)[stageIndexFor(status, currentStep, family)].label;
}

/**
 * Script → Voice → Visuals → Render → Ready. Always shown while a job runs
 * (Home "In progress", Projects tiles, Create preview). Done = success check,
 * current = accent + spinner, failed = danger at the step that broke.
 */
export function PipelineSteps({
  status,
  currentStep,
  detail,
  family,
  queue,
  now,
  className,
}: {
  status: VideoGenerationStatus;
  currentStep: VideoGenerationStep | null;
  /** Picks the stage names (AI Film: Plan → Frames → Shots → Final cut). */
  family?: VideoGenerationFamilyId | null;
  /** Extra text for the current step, e.g. "7/12". */
  detail?: string;
  /** Set while the video waits in the capacity queue: the step shows a clock and a "#3 in line" line. */
  queue?: VideoQueueInfo | null;
  /** Clock for the queue estimate (pass the page's shared "now"). */
  now?: number;
  className?: string;
}): React.ReactElement {
  const stages = stagesFor(family);
  const current = stageIndexFor(status, currentStep, family);
  const waiting = status === "running" && queue ? queue : null;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <ol
        aria-label="Generation progress"
        className={cn("grid gap-x-2 gap-y-4", stages.length === 4 ? "grid-cols-4" : "grid-cols-3 sm:grid-cols-5")}
      >
        {stages.map((stage, index) => {
          const done = status === "completed" ? true : index < current;
          const active = status === "running" && index === current;
          const failed = status === "failed" && index === current;

          return (
            <li
              key={stage.key}
              aria-current={active ? "step" : undefined}
              className="flex min-w-0 flex-col gap-2"
            >
              <span
                aria-hidden
                className={cn(
                  "relative h-1 overflow-hidden rounded-full",
                  done ? "bg-cv-success" : failed ? "bg-cv-danger" : "bg-cv-border",
                )}
              >
                {active && !waiting ? (
                  <span className="animate-cv-render absolute inset-y-0 left-0 w-1/2 rounded-full bg-cv-accent" />
                ) : active ? (
                  <span className="absolute inset-y-0 left-0 w-1/4 rounded-full bg-cv-accent/50" />
                ) : null}
              </span>
              <span
                className={cn(
                  "flex min-w-0 items-center gap-1.5 text-label font-medium",
                  active
                    ? "text-cv-text-primary"
                    : done
                      ? "text-cv-text-secondary"
                      : failed
                        ? "text-cv-danger"
                        : "text-cv-text-tertiary",
                )}
              >
                {done ? (
                  <Check className="size-3.5 shrink-0 text-cv-success" strokeWidth={2.5} aria-hidden />
                ) : active && waiting ? (
                  <Clock className="size-3.5 shrink-0 text-cv-accent" strokeWidth={2.25} aria-hidden />
                ) : active ? (
                  <Spinner className="size-3 text-cv-accent" />
                ) : failed ? (
                  <X className="size-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
                ) : null}
                <span className="truncate">
                  {stage.label}
                  {active && detail ? <span className="ml-1 font-mono tabular-nums">{detail}</span> : null}
                </span>
                <span className="sr-only">
                  {done ? "(done)" : active ? (waiting ? "(queued)" : "(in progress)") : failed ? "(failed)" : "(pending)"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {waiting ? (
        <p role="status" className="flex items-start gap-1.5 text-caption text-cv-text-secondary">
          <Clock className="mt-px size-3.5 shrink-0 text-cv-accent" aria-hidden />
          <span>
            CreatVid is busy right now. Your video is {queueSummary(waiting, now ?? Date.parse(waiting.updatedAt))}.
            {" "}It starts on its own; you can leave this page.
          </span>
        </p>
      ) : null}
    </div>
  );
}
