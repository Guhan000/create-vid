"use client";

import { cn } from "@/lib/utils";
import { Captions, Film, Mic, Music, Sparkles, type LucideIcon } from "lucide-react";
import type { AspectRatioId, DurationSecondsId } from "./constants";

const aspectClass: Record<AspectRatioId, string> = {
  "9:16": "aspect-[9/16] max-h-[min(46dvh,440px)] w-[min(70%,260px)]",
  "16:9": "aspect-video max-h-[min(32dvh,280px)] w-full max-w-[360px]",
  "1:1": "aspect-square max-h-[min(44dvh,380px)] w-[min(88%,340px)]",
};

type SetupRow = {
  icon: LucideIcon;
  label: string;
  value: string | null;
};

function SetupRowItem({ icon: Icon, label, value }: SetupRow): React.ReactElement {
  const isSet = value !== null;
  return (
    <li className="flex items-center gap-2.5 text-sm">
      <Icon
        className={cn("h-4 w-4 shrink-0", isSet ? "text-cv-gold-bright" : "text-cv-text-tertiary")}
        aria-hidden
      />
      <span className="shrink-0 text-cv-text-tertiary">{label}</span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-right",
          isSet ? "text-cv-text-primary" : "text-cv-text-tertiary",
        )}
      >
        {value ?? "Not set"}
      </span>
    </li>
  );
}

export function VideoPreviewPanel({
  aspect,
  durationSeconds,
  videoTypeLabel,
  styleLabel = null,
  voiceLabel = null,
  musicLabel = null,
  captionLabel = null,
  captionPlacementLabel = null,
}: {
  aspect: AspectRatioId;
  durationSeconds: DurationSecondsId;
  /** Omit to keep the original static preview copy (used by forms that don't track a live setup summary yet). */
  videoTypeLabel?: string;
  styleLabel?: string | null;
  voiceLabel?: string | null;
  musicLabel?: string | null;
  captionLabel?: string | null;
  captionPlacementLabel?: string | null;
}): React.ReactElement {
  const ratioLabel =
    aspect === "9:16" ? "Portrait 9:16" : aspect === "16:9" ? "Landscape 16:9" : "Square 1:1";
  const hasSetupSummary = videoTypeLabel !== undefined;

  const rows: SetupRow[] = [
    { icon: Film, label: "Style", value: styleLabel },
    { icon: Mic, label: "Voice", value: voiceLabel },
    { icon: Music, label: "Music", value: musicLabel },
    {
      icon: Captions,
      label: "Captions",
      value: captionLabel && captionPlacementLabel ? `${captionLabel} · ${captionPlacementLabel}` : captionLabel,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-2xl border border-cv-border bg-cv-bg-surface/90 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cv-text-tertiary">
              Preview
            </p>
            <p className="mt-0.5 text-sm font-medium text-cv-text-primary">{ratioLabel}</p>
            <p className="mt-1 text-xs text-cv-text-tertiary">Target length · {durationSeconds}s</p>
          </div>
          <span className="rounded-full border border-cv-border bg-cv-bg-elevated px-2.5 py-1 text-xs font-medium text-cv-text-secondary">
            Draft
          </span>
        </div>

        <div className="mt-5 flex min-h-[200px] items-center justify-center rounded-xl border border-dashed border-cv-border bg-cv-bg-deep/80 px-4 py-8">
          <div
            className={cn(
              "mx-auto overflow-hidden rounded-lg border border-cv-border-strong bg-gradient-to-br from-cv-bg-card via-cv-bg-elevated to-cv-bg-deep shadow-[inset_0_0_60px_rgba(0,0,0,0.45)]",
              aspectClass[aspect],
            )}
          >
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
              <Sparkles className="h-8 w-8 text-cv-gold-muted" aria-hidden />
              <p className="text-xs font-medium text-cv-text-tertiary">
                {hasSetupSummary
                  ? `${videoTypeLabel} · renders after you hit Generate`
                  : "Preview updates with your settings"}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-cv-border bg-cv-bg-surface/90 p-4 sm:p-5">
        <div className="flex items-center gap-2 text-cv-text-primary">
          <Sparkles className="h-4 w-4 text-cv-gold-bright" aria-hidden />
          <h3 className="text-sm font-semibold tracking-tight">Generation setup</h3>
        </div>
        {hasSetupSummary ? (
          <>
            <p className="mt-1 text-xs text-cv-text-tertiary">
              What&apos;s locked in for this render — updates as you change the form.
            </p>
            <ul className="mt-4 space-y-2.5 border-t border-cv-border pt-4">
              {rows.map((row) => (
                <SetupRowItem key={row.label} {...row} />
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="mt-1 text-xs text-cv-text-tertiary">
              Audio, captions, and visual settings are saved into the render request.
            </p>
            <ul className="mt-4 space-y-2 border-t border-cv-border pt-4">
              <li className="flex items-center gap-2 text-sm text-cv-text-secondary">
                <Music className="h-4 w-4 text-cv-gold-muted" aria-hidden />
                Background music can be mixed under the full video.
              </li>
              <li className="flex items-center gap-2 text-sm text-cv-text-secondary">
                <Captions className="h-4 w-4 text-cv-gold-muted" aria-hidden />
                Captions render with your selected placement and colors.
              </li>
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
