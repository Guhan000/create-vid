import { Spinner } from "@/app/components/ui/Spinner";
import type { VideoGenerationStatus, VideoGenerationStep } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { Check, X } from "lucide-react";

/** User-facing stages. Internal steps collapse into these five. */
const stages = [
  { key: "script", label: "Script", steps: ["scripting"] },
  { key: "voice", label: "Voice", steps: ["voicing", "transcribing", "music"] },
  { key: "visuals", label: "Visuals", steps: ["imaging", "videoing"] },
  { key: "render", label: "Render", steps: ["rendering"] },
  { key: "ready", label: "Ready", steps: [] },
] as const satisfies readonly { key: string; label: string; steps: readonly VideoGenerationStep[] }[];

export function stageIndexFor(
  status: VideoGenerationStatus,
  currentStep: VideoGenerationStep | null,
): number {
  if (status === "completed") return stages.length - 1;
  if (!currentStep) return 0;
  const index = stages.findIndex((s) => (s.steps as readonly string[]).includes(currentStep));
  return index === -1 ? 0 : index;
}

export function stageLabelFor(status: VideoGenerationStatus, currentStep: VideoGenerationStep | null): string {
  if (status === "completed") return "Ready";
  if (status === "failed") return "Failed";
  return stages[stageIndexFor(status, currentStep)].label;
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
  className,
}: {
  status: VideoGenerationStatus;
  currentStep: VideoGenerationStep | null;
  /** Extra text for the current step, e.g. "7/12". */
  detail?: string;
  className?: string;
}): React.ReactElement {
  const current = stageIndexFor(status, currentStep);

  return (
    <ol
      aria-label="Generation progress"
      className={cn("grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-5", className)}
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
              {active ? (
                <span className="animate-cv-render absolute inset-y-0 left-0 w-1/2 rounded-full bg-cv-accent" />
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
                {done ? "(done)" : active ? "(in progress)" : failed ? "(failed)" : "(pending)"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
