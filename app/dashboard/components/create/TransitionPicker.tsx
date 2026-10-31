"use client";

import { Sparkles } from "lucide-react";
import {
  AUTO_TRANSITION_BY_MODE,
  AUTO_TRANSITION_ID,
  getVisualTransitionPreset,
  VISUAL_TRANSITION_PRESETS,
  type TransitionGenerationMode,
  type TransitionSelectionId,
} from "@/lib/remotion/transitions";
import { cn } from "@/lib/utils";
import { dashboardAssetUrl } from "./dashboard-assets";
import { MediaThumb, OptionCard } from "./ui";

const transitionPreviewSrc = (id: string): string => dashboardAssetUrl(`transitions/${id}.gif`);

/** "Auto · Whip Slide" style label for setting rows and modal footers. */
export function transitionChoiceLabel(
  choice: TransitionSelectionId,
  mode: TransitionGenerationMode,
): string {
  if (choice === AUTO_TRANSITION_ID) {
    return `Auto · ${getVisualTransitionPreset(AUTO_TRANSITION_BY_MODE[mode]).label}`;
  }
  return getVisualTransitionPreset(choice).label;
}

/**
 * Scene transition choices: Auto (recommended, picks the best preset for the
 * mode), every preset, and No transition. Shared by all create forms.
 */
export function TransitionPresetGrid({
  value,
  onChange,
  mode,
  includeAuto = true,
}: {
  value: TransitionSelectionId;
  onChange: (next: TransitionSelectionId) => void;
  mode: TransitionGenerationMode;
  includeAuto?: boolean;
}): React.ReactElement {
  const autoPreset = getVisualTransitionPreset(AUTO_TRANSITION_BY_MODE[mode]);
  const presets = VISUAL_TRANSITION_PRESETS.filter((preset) => preset.id !== "off");
  const off = getVisualTransitionPreset("off");
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {includeAuto ? (
        <OptionCard
          selected={value === AUTO_TRANSITION_ID}
          onSelect={() => onChange(AUTO_TRANSITION_ID)}
          media={
            <span className="relative block">
              <MediaThumb
                image={transitionPreviewSrc(autoPreset.id)}
                alt={`${autoPreset.label} transition example`}
                kind="video"
              />
              <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-xs bg-cv-bg-deep/85 px-1.5 py-0.5 text-caption font-medium text-cv-accent">
                <Sparkles className="size-3" aria-hidden />
                Auto
              </span>
            </span>
          }
          title="Auto"
          description={`Best fit for this video (${autoPreset.label})`}
          meta="Recommended"
        />
      ) : null}
      {presets.map((preset) => (
        <OptionCard
          key={preset.id}
          selected={value === preset.id}
          onSelect={() => onChange(preset.id)}
          media={
            <MediaThumb
              image={transitionPreviewSrc(preset.id)}
              alt={`${preset.label} transition example`}
              kind="video"
            />
          }
          title={preset.label}
        />
      ))}
      <OptionCard
        selected={value === off.id}
        onSelect={() => onChange(off.id)}
        media={<MediaThumb alt="Clean cuts" kind="video" />}
        title={off.label}
        description="Clean cuts between scenes"
      />
    </div>
  );
}

/** Accessible on/off row for small render options. */
export function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}): React.ReactElement {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-lg border border-cv-border bg-cv-bg-card px-3.5 py-3 text-left transition-colors duration-fast ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface"
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-label font-semibold text-cv-text-primary">{label}</span>
        <span className="text-caption text-cv-text-tertiary">{description}</span>
      </span>
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-fast",
          checked ? "border-cv-accent bg-cv-accent" : "border-cv-border-strong bg-cv-bg-deep",
        )}
      >
        <span
          className={cn(
            "absolute size-3.5 rounded-full shadow-sm transition-transform duration-fast ease-cv",
            checked ? "translate-x-[18px] bg-cv-accent-ink" : "translate-x-[2px] bg-cv-text-tertiary",
          )}
        />
      </span>
    </button>
  );
}
