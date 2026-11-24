"use client";

import { SelectedCheck, selectableClasses } from "@/app/dashboard/components/create/ui";
import { modelMarkFor } from "@/app/components/icons/ModelMarks";
import { aiClipGeneratedSeconds, defaultAiClipResolution, type AiClipModel } from "@/lib/ai-clip/models";
import { estimateAiClipCredits } from "@/lib/ai-clip/credits";
import type { AiClipResolution } from "@/lib/ai-clip/settings";
import { cn } from "@/lib/utils";
import { useRef } from "react";

/** Credits for this model at the picked length (the chosen resolution when it offers it). */
export function modelCredits(model: AiClipModel, seconds: number, resolution: AiClipResolution): number {
  const res = model.resolutions.includes(resolution) ? resolution : defaultAiClipResolution(model);
  return estimateAiClipCredits({
    modelId: model.id, modelLabel: model.label, resolution: res,
    billedSeconds: aiClipGeneratedSeconds(model, seconds), pickedSeconds: seconds,
  }).total;
}

/** "480 · 720 · 1080p": compact enough for the Resolution column. */
function resolutionLabel(model: AiClipModel): string {
  return `${model.resolutions.map((res) => res.replace(/p$/, "")).join(" · ")}p`;
}

function lengthLabel(model: AiClipModel): string {
  return `${model.minSeconds > 1 ? model.minSeconds : 1}–15s`;
}

/** Shared column template so the header and every row line up. */
const COLUMNS = "@2xl:grid-cols-[minmax(8.5rem,1.2fr)_minmax(0,2fr)_3.75rem_8.25rem_4rem]";

/**
 * AI Clip models as a comparison list (owner pick "M1"): one row per model
 * with best-for, length, resolution and the live price for the current
 * length, so models compare at a glance. When the form is narrow (phones, or
 * a narrow column) each row stacks: name + price, best-for, then length and
 * resolution. Selection is the card recipe (gold ring + check); arrow keys
 * move between models like any radio group.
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
  const groupRef = useRef<HTMLDivElement>(null);

  function move(from: number, delta: number): void {
    const next = (from + delta + models.length) % models.length;
    onChange(models[next].id);
    groupRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus();
  }

  return (
    <div className="@container">
      <div
        aria-hidden
        className={cn("mb-1.5 hidden gap-x-3 pl-3.5 pr-11 text-caption text-cv-text-tertiary @2xl:grid", COLUMNS)}
      >
        <span>Model</span>
        <span>Best for</span>
        <span>Length</span>
        <span>Resolution</span>
        <span className="text-right">Price</span>
      </div>
      <div ref={groupRef} role="radiogroup" aria-label="Video model" className="flex flex-col gap-1.5">
        {models.map((model, index) => {
          const selected = model.id === value.id;
          const credits = modelCredits(model, seconds, resolution);
          return (
            <button
              key={model.id}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(model.id)}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                  event.preventDefault();
                  move(index, 1);
                } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                  event.preventDefault();
                  move(index, -1);
                }
              }}
              className={cn(
                "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-md py-2.5 pl-3.5 pr-11 text-left pointer-coarse:active:scale-[0.99]",
                COLUMNS,
                selectableClasses(selected),
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface",
              )}
            >
              {selected ? <SelectedCheck className="absolute right-3.5 top-3 @2xl:top-1/2 @2xl:-translate-y-1/2" /> : null}
              <span className="flex min-w-0 items-baseline gap-2 @2xl:flex-col @2xl:items-start @2xl:gap-0">
                <span className="flex min-w-0 items-center gap-1.5">
                  {(() => {
                    const Mark = modelMarkFor(model.id);
                    return Mark ? <Mark className="size-3.5 shrink-0 text-cv-text-secondary" /> : null;
                  })()}
                  <span className="truncate text-body font-semibold text-cv-text-primary">{model.label}</span>
                </span>
                <span className="shrink-0 text-caption text-cv-text-tertiary">{model.provider}</span>
              </span>
              <span className="justify-self-end font-mono text-label font-semibold tabular-nums text-cv-text-primary @2xl:order-last">
                {credits.toLocaleString("en-US")}
                <span className="font-sans text-caption font-normal text-cv-text-tertiary"> cr</span>
              </span>
              <span
                title={model.bestFor}
                className="col-span-2 text-pretty text-caption text-cv-text-secondary @2xl:col-span-1 @2xl:truncate @2xl:text-label"
              >
                {model.bestFor}
              </span>
              <span className="col-span-2 font-mono text-caption tabular-nums text-cv-text-tertiary @2xl:hidden">
                {lengthLabel(model)} · {resolutionLabel(model)}
              </span>
              <span className="hidden font-mono text-caption tabular-nums text-cv-text-tertiary @2xl:block">{lengthLabel(model)}</span>
              <span className="hidden font-mono text-caption tabular-nums text-cv-text-tertiary @2xl:block">{resolutionLabel(model)}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-caption text-cv-text-tertiary">Prices are for your current length and resolution.</p>
    </div>
  );
}
