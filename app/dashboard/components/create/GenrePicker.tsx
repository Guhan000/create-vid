"use client";

import { Sparkles } from "lucide-react";
import { VIDEO_GENRES, type VideoGenreChoice } from "@/lib/video-genres/catalog";
import { cn } from "@/lib/utils";

/**
 * Genre presets (pipeline v2, Moving / Full AI). Auto lets the brief decide.
 * A genre shapes the script structure, voice delivery, transitions and color
 * grade; it never costs credits.
 */
export function GenrePicker({
  value,
  onChange,
}: {
  value: VideoGenreChoice;
  onChange: (next: VideoGenreChoice) => void;
}): React.ReactElement {
  const selected = VIDEO_GENRES.find((genre) => genre.id === value);
  const chip = (active: boolean) => cn(
    "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-label font-medium transition-[border-color,background-color,color] duration-fast ease-cv",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface",
    active
      ? "border-cv-accent/70 bg-cv-accent/10 text-cv-text-primary"
      : "border-cv-border bg-cv-bg-card text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Genre">
        <button type="button" role="radio" aria-checked={value === "auto"} onClick={() => onChange("auto")} className={chip(value === "auto")}>
          <Sparkles className="size-3.5 text-cv-accent" aria-hidden />
          Auto
        </button>
        {VIDEO_GENRES.map((genre) => (
          <button
            key={genre.id}
            type="button"
            role="radio"
            aria-checked={value === genre.id}
            onClick={() => onChange(genre.id)}
            className={chip(value === genre.id)}
          >
            {genre.label}
          </button>
        ))}
      </div>
      <p className="text-caption text-cv-text-tertiary">
        {selected
          ? `${selected.description} Shapes the hook, story structure, voice delivery, transitions and color.`
          : "We detect the genre from your brief and shape the hook, structure, voice and look to match."}
      </p>
    </div>
  );
}
