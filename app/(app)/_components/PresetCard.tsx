"use client";

import { BookOpen, ChartLineUp, Hamburger, Heart, HeartBreak, Lightbulb, Lightning, PawPrint, Sparkle, type Icon } from "@phosphor-icons/react";
import type { PresetIcon, StudioPreset } from "@/lib/studio/presets";
import { focusRing as focus } from "./ui";

export const PRESET_ICONS: Record<PresetIcon, Icon> = {
  "heart-break": HeartBreak,
  hamburger: Hamburger,
  heart: Heart,
  "book-open": BookOpen,
  sparkle: Sparkle,
  "chart-line-up": ChartLineUp,
  lightning: Lightning,
  lightbulb: Lightbulb,
  "paw-print": PawPrint,
};

/** D8: a gradient cover with the preset's icon and name, until real sample videos exist. */
export function PresetCover({ preset, className = "", compact }: { preset: StudioPreset; className?: string; /** Icon only (a small thumbnail). */ compact?: boolean }) {
  const I = PRESET_ICONS[preset.icon];
  return (
    <span
      aria-hidden
      style={{ backgroundImage: `radial-gradient(120% 90% at 85% 10%, ${preset.cover.to}cc 0%, transparent 60%), linear-gradient(160deg, ${preset.cover.from} 0%, #121212 100%)` }}
      className={`relative flex overflow-hidden ${compact ? "items-center justify-center" : "flex-col justify-between p-3.5"} ${className}`}
    >
      <I size={compact ? 24 : 30} weight="fill" className="text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.35)]" />
      {compact ? null : <span className="st-title text-[19px] leading-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.5)]">{preset.name}</span>}
    </span>
  );
}

/** A preset on the Home shelf or the /presets grid. */
export function PresetCard({ preset, credits, onOpen, index, wide }: { preset: StudioPreset; credits: number | null; onOpen: () => void; index: number; wide?: boolean }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      style={{ "--i": index } as React.CSSProperties}
      className={`st-rise group flex flex-none flex-col gap-2.5 rounded-xl text-left ${wide ? "w-full" : "w-[168px] sm:w-[188px]"} ${focus}`}
    >
      <span className="block aspect-[9/14] w-full overflow-hidden rounded-xl border border-st-line transition-colors duration-150 group-hover:border-st-line-strong">
        <PresetCover preset={preset} className="size-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]" />
      </span>
      <span className="flex flex-col gap-0.5 px-0.5">
        <span className="line-clamp-2 text-[13px] leading-snug text-st-text-2">{preset.line}</span>
        {credits !== null ? <span className="font-mono text-[12px] tabular-nums text-st-text-3">from {credits.toLocaleString("en-US")} credits</span> : null}
      </span>
    </button>
  );
}
