"use client";

import { Timer } from "lucide-react";
import { buttonClasses } from "@/app/components/ui/Button";
import { PickerModal } from "@/app/dashboard/components/faceless/PickerModal";
import type { SegmentedOption } from "./ui";

export type DurationTierId = 30 | 60 | 90;
export type DurationChoiceId = DurationTierId | "auto";

const TIER_OPTIONS: SegmentedOption<DurationChoiceId>[] = [
  { id: 30, label: "30s" },
  { id: 60, label: "60s" },
  { id: 90, label: "90s" },
];

/** Duration control options; pipeline v2 leads with Auto (the brief decides). */
export function durationChoiceOptions(includeAuto: boolean): SegmentedOption<DurationChoiceId>[] {
  return includeAuto ? [{ id: "auto", label: "Auto" }, ...TIER_OPTIONS] : TIER_OPTIONS;
}

/** "Auto" or "60s" for summaries; v2 lengths are targets (± 7s). */
export function durationChoiceLabel(choice: DurationChoiceId, natural: boolean): string {
  if (choice === "auto") return "Auto length";
  return natural ? `~${choice}s` : `${choice}s`;
}

/**
 * Shown after Auto length picks a target and before anything is charged: the
 * length, what it costs, and a way back to choose a length manually.
 */
export function AutoDurationConfirm({
  durationSeconds,
  credits,
  onConfirm,
  onClose,
  exact = false,
  itemLabel = "video",
}: {
  durationSeconds: DurationTierId | null;
  credits: number;
  onConfirm: () => void;
  onClose: () => void;
  /** AI Film: the finished cut is exactly this long (no narration to follow). */
  exact?: boolean;
  /** Noun for the confirm button, e.g. "film". */
  itemLabel?: string;
}): React.ReactElement {
  const approx = exact ? "" : "~";
  return (
    <PickerModal
      open={durationSeconds !== null}
      onClose={onClose}
      variant="dialog"
      icon={Timer}
      title="Auto length"
      description={exact
        ? "The length that tells your idea best. The film is cut to exactly this."
        : "The length that tells your idea best. It can land a few seconds either side."}
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-cv-bg-card/60 px-4 py-3">
            <p className="text-caption font-medium text-cv-text-tertiary">Length</p>
            <p className="mt-0.5 text-title font-semibold tabular-nums text-cv-text-primary">
              {approx}{durationSeconds ?? 0}s
            </p>
            <p className="text-caption text-cv-text-tertiary">
              {exact ? "Exact length" : durationSeconds ? `${durationSeconds - 7}–${durationSeconds + 7}s` : null}
            </p>
          </div>
          <div className="rounded-lg bg-cv-bg-card/60 px-4 py-3">
            <p className="text-caption font-medium text-cv-text-tertiary">Cost</p>
            <p className="mt-0.5 text-title font-semibold tabular-nums text-cv-text-primary">
              {credits.toLocaleString("en-US")}
            </p>
            <p className="text-caption text-cv-text-tertiary">credits</p>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className={buttonClasses({ variant: "secondary", size: "md", className: "min-h-11 sm:min-h-10" })}
          >
            Choose a length
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 sm:min-h-10" })}
          >
            Generate {approx}{durationSeconds ?? 0}s {itemLabel}
          </button>
        </div>
      </div>
    </PickerModal>
  );
}
