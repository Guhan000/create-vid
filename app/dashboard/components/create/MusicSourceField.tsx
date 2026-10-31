"use client";

import { SegmentedControl } from "./ui";

export type MusicSourceId = "library" | "ai";

/**
 * Pipeline v2: play the chosen track as-is (free) or compose music for this
 * video from it (charged, scored to the video's length and mood).
 */
export function MusicSourceField({
  value,
  onChange,
  disabled,
}: {
  value: MusicSourceId;
  onChange: (next: MusicSourceId) => void;
  disabled?: boolean;
}): React.ReactElement {
  return (
    <div className="space-y-2">
      <span className="block text-label font-medium text-cv-text-primary">Music source</span>
      <SegmentedControl<MusicSourceId>
        ariaLabel="Music source"
        options={[
          { id: "ai", label: "AI-composed", disabled },
          { id: "library", label: "Library track", disabled },
        ]}
        value={value}
        onChange={onChange}
      />
      <p className="text-caption text-cv-text-tertiary">
        {value === "library"
          ? "Uses this track exactly as you heard it. Free."
          : "Composes fresh music in this track's style, scored to your video. Uses credits."}
      </p>
    </div>
  );
}
