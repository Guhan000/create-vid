"use client";

import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { MediaThumb, OptionCard } from "@/app/dashboard/components/create/ui";
import { VIDEO_GENRES, type VideoGenreChoice } from "@/lib/video-genres/catalog";

const AUTO_DESCRIPTION = "Detected from your brief.";

/**
 * Genre presets (pipeline v2, Moving / Full AI) as a visual grid, like the
 * style gallery: each genre shows the look it suggests, Auto first. A genre
 * shapes the script structure, voice delivery, transitions and colour grade;
 * it never costs credits. The chosen genre's one-line description sits under
 * the grid.
 */
export function GenrePicker({
  value,
  onChange,
}: {
  value: VideoGenreChoice;
  onChange: (next: VideoGenreChoice) => void;
}): React.ReactElement {
  const selected = VIDEO_GENRES.find((genre) => genre.id === value);

  return (
    <div className="flex flex-col gap-3">
      <div
        className="grid gap-2 max-sm:auto-cols-[40%] max-sm:grid-flow-col max-sm:cv-scroll-fade-x max-sm:snap-x max-sm:snap-mandatory max-sm:pb-1 sm:grid-cols-4 lg:grid-cols-6"
        role="radiogroup"
        aria-label="Genre"
      >
        <OptionCard
          selected={value === "auto"}
          onSelect={() => onChange("auto")}
          labelPlacement="overlay"
          className="snap-start"
          media={<span aria-hidden className="block aspect-[4/3] bg-cv-mode-faceless" />}
          title="Auto"
        />
        {VIDEO_GENRES.map((genre) => (
          <OptionCard
            key={genre.id}
            selected={value === genre.id}
            onSelect={() => onChange(genre.id)}
            labelPlacement="overlay"
            className="snap-start"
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
