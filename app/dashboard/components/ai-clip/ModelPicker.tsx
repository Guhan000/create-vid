"use client";

import { aiClipGeneratedSeconds, defaultAiClipResolution, type AiClipModel } from "@/lib/ai-clip/models";
import { estimateAiClipCredits } from "@/lib/ai-clip/credits";
import type { AiClipResolution } from "@/lib/ai-clip/settings";
import { cn } from "@/lib/utils";
import * as Radix from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, Volume2 } from "lucide-react";

/** Credits for this model at the picked length (the chosen resolution when it offers it). */
export function modelCredits(model: AiClipModel, seconds: number, resolution: AiClipResolution): number {
  const res = model.resolutions.includes(resolution) ? resolution : defaultAiClipResolution(model);
  return estimateAiClipCredits({
    modelId: model.id, modelLabel: model.label, resolution: res,
    billedSeconds: aiClipGeneratedSeconds(model, seconds), pickedSeconds: seconds,
  }).total;
}

function ModelFacts({ model, seconds, resolution }: { model: AiClipModel; seconds: number; resolution: AiClipResolution }): React.ReactElement {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-cv-text-tertiary">
      <span className="inline-flex items-center gap-1"><Volume2 className="size-3" aria-hidden />Sound</span>
      <span aria-hidden>·</span>
      <span>{model.minSeconds > 1 ? `${model.minSeconds}–15s` : "1–15s"}</span>
      <span aria-hidden>·</span>
      <span>{model.resolutions.join(" / ")}</span>
      <span aria-hidden>·</span>
      <span className="font-mono tabular-nums text-cv-text-secondary">{modelCredits(model, seconds, resolution).toLocaleString()} cr</span>
    </span>
  );
}

/**
 * Model dropdown for AI Clip. A real menu (keyboard, typeahead, portal) with
 * radio items, so every model shows what it's good at and its live price for
 * the current length before you pick it.
 */
export function ModelPicker({
  models,
  value,
  onChange,
  seconds,
  resolution,
}: {
  models: readonly AiClipModel[];
  value: AiClipModel;
  onChange: (id: AiClipModel["id"]) => void;
  seconds: number;
  resolution: AiClipResolution;
}): React.ReactElement {
  return (
    <Radix.Root modal={false}>
      <Radix.Trigger asChild>
        <button
          type="button"
          aria-label={`Video model: ${value.label}. Change model`}
          className="group flex w-full min-w-0 items-center gap-3 rounded-lg border border-cv-border bg-cv-bg-card p-3.5 text-left transition-[border-color,background-color] duration-fast ease-cv hover:border-cv-border-strong hover:bg-cv-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent data-[state=open]:border-cv-border-strong"
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className="truncate text-body font-semibold text-cv-text-primary">{value.label}</span>
              <span className="shrink-0 text-caption text-cv-text-tertiary">{value.provider}</span>
            </span>
            <span className="block truncate text-caption text-cv-text-secondary">{value.bestFor}</span>
            <span className="mt-1 block"><ModelFacts model={value} seconds={seconds} resolution={resolution} /></span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-cv-text-tertiary transition-transform duration-fast ease-cv group-data-[state=open]:rotate-180" aria-hidden />
        </button>
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="cv-animate-pop z-dropdown w-[var(--radix-dropdown-menu-trigger-width)] max-w-[calc(100vw-24px)] rounded-lg border border-cv-border-strong bg-cv-bg-elevated p-1.5 shadow-popover focus:outline-none"
        >
          <Radix.RadioGroup value={value.id} onValueChange={(id) => onChange(id as AiClipModel["id"])}>
            {models.map((model) => (
              <Radix.RadioItem
                key={model.id}
                value={model.id}
                textValue={model.label}
                className={cn(
                  "flex cursor-pointer select-none items-start gap-3 rounded-md px-3 py-2.5 outline-none transition-colors duration-fast",
                  "data-[highlighted]:bg-cv-bg-card data-[state=checked]:bg-cv-accent-wash",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="text-body font-semibold text-cv-text-primary">{model.label}</span>
                    <span className="text-caption text-cv-text-tertiary">{model.provider}</span>
                  </span>
                  <span className="block text-caption text-cv-text-secondary">{model.bestFor}</span>
                  <span className="mt-1 block"><ModelFacts model={model} seconds={seconds} resolution={resolution} /></span>
                </span>
                <span className="flex size-4 shrink-0 items-center justify-center pt-1">
                  <Radix.ItemIndicator>
                    <Check className="size-4 text-cv-accent" aria-hidden />
                  </Radix.ItemIndicator>
                </span>
              </Radix.RadioItem>
            ))}
          </Radix.RadioGroup>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
