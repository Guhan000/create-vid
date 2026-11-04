"use client";

import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { tileRailClasses } from "@/app/dashboard/components/create/TileRail";
import { MediaThumb, OptionCard } from "@/app/dashboard/components/create/ui";
import { VIDEO_GENRES, type VideoGenreChoice } from "@/lib/video-genres/catalog";

const AUTO_DESCRIPTION = "Detected from your brief.";

/** Genre tiles plus Auto, for the section header count. */
export const GENRE_CHOICE_COUNT = VIDEO_GENRES.length + 1;

/**
 * Genre presets (pipeline v2, Moving / Full AI) as one scrolling row of image
 * tiles, like the style gallery: each genre shows the look it suggests, Auto
 * first. A genre shapes the script structure, voice delivery, transitions and
 * colour grade; it never costs credits. The chosen genre's one-line
 * description sits under the row. The parent owns the rail so the
 * section header can show the arrows.
 */
export function GenrePicker({
  value,
  onChange,
  rowRef,
}: {
  value: VideoGenreChoice;
  onChange: (next: VideoGenreChoice) => void;
  /** `useTileRail().attach` from the parent, which owns the header arrows. */
  rowRef: (node: HTMLDivElement | null) => void;
}): React.ReactElement {
  const selected = VIDEO_GENRES.find((genre) => genre.id === value);

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={rowRef}
        className={tileRailClasses}
        role="radiogroup"
        aria-label="Genre"
      >
        <OptionCard
          selected={value === "auto"}
          onSelect={() => onChange("auto")}
          labelPlacement="overlay"
          className="w-32 shrink-0 snap-start sm:w-30"
          media={<span aria-hidden className="block aspect-[4/3] bg-cv-mode-faceless" />}
          title="Auto"
        />
        {VIDEO_GENRES.map((genre) => (
          <OptionCard
            key={genre.id}
            selected={value === genre.id}
            onSelect={() => onChange(genre.id)}
            labelPlacement="overlay"
            className="w-32 shrink-0 snap-start sm:w-30"
            media={
              <MediaThumb
                image={genre.suggestedStyles[0] ? dashboardAssetUrl(`video-style/${genre.suggestedStyles[0]}.webp`) : null}
                alt=""
                aspectClass="aspect-[4/3]"
              />
            }
            title={genre.label}
          />
        ))}
      </div>
      <p aria-live="polite" className="text-caption text-cv-text-tertiary">
        <span className="font-medium text-cv-text-secondary">{selected?.label ?? "Auto"}:</span>{" "}
        {selected ? selected.description : AUTO_DESCRIPTION} Shapes the hook, pacing, voice and look.
      </p>
    </div>
  );
}
