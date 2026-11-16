"use client";

import { Timer } from "lucide-react";
import { buttonClasses } from "@/app/components/ui/Button";
import type { DurationTierId } from "@/app/dashboard/components/create/AutoDuration";
import { PickerModal } from "@/app/dashboard/components/faceless/PickerModal";

/**
 * AI Film quality v3 (C1): the user's dialogue runs longer than the picked
 * length. The film is still made at the picked length, so the user chooses:
 * fit the script into it (key lines kept word for word, the rest tightened),
 * or make the film longer. Same look as the Auto length confirm.
 */
export function LongScriptConfirm({
  scriptSeconds,
  pickedSeconds,
  onFit,
  onLonger,
  onClose,
}: {
  scriptSeconds: number | null;
  pickedSeconds: DurationTierId;
  onFit: () => void;
  onLonger: (seconds: DurationTierId) => void;
  onClose: () => void;
}): React.ReactElement {
  const longer = ([60, 90] as const).find((tier) => tier > pickedSeconds && tier >= (scriptSeconds ?? 0))
    ?? (pickedSeconds < 90 ? 90 : null);
  return (
    <PickerModal
      open={scriptSeconds !== null}
      onClose={onClose}
      variant="dialog"
      icon={Timer}
      title="Your script is longer than the film"
      description={`We'll fit it into ${pickedSeconds}s: your key lines stay word for word and the rest is tightened.${longer ? ` Or make the film ${longer}s.` : ""}`}
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-cv-bg-card/60 px-4 py-3">
            <p className="text-caption font-medium text-cv-text-tertiary">Your dialogue</p>
            <p className="mt-0.5 text-title font-semibold tabular-nums text-cv-text-primary">~{scriptSeconds ?? 0}s</p>
            <p className="text-caption text-cv-text-tertiary">spoken</p>
          </div>
          <div className="rounded-lg bg-cv-bg-card/60 px-4 py-3">
            <p className="text-caption font-medium text-cv-text-tertiary">Film length</p>
            <p className="mt-0.5 text-title font-semibold tabular-nums text-cv-text-primary">{pickedSeconds}s</p>
            <p className="text-caption text-cv-text-tertiary">picked</p>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {longer ? (
            <button
              type="button"
              onClick={() => onLonger(longer)}
              className={buttonClasses({ variant: "secondary", size: "md", className: "min-h-11 sm:min-h-10" })}
            >
              Make it {longer}s
            </button>
          ) : null}
          <button
            type="button"
            onClick={onFit}
            className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 sm:min-h-10" })}
          >
            Fit into {pickedSeconds}s
          </button>
        </div>
      </div>
    </PickerModal>
  );
}
