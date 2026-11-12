"use client";

import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";
import { PRUNA_VOICES, prunaVoiceId } from "@/lib/voice/pruna-voices";
import { cn } from "@/lib/utils";
import { dashboardAssetUrl } from "./dashboard-assets";
import { OptionCard, SegmentedControl } from "./ui";

type GenderFilter = "all" | "Female" | "Male";

/** Preview clips are generated once by the owner (scripts/generate-pruna-voice-previews.mjs). */
const previewUrl = (name: string) => dashboardAssetUrl(`voice-previews/pruna/${name.toLowerCase()}.mp3`);

/**
 * CreatVid voices: Pruna's built-in voices, spoken by the same model that
 * animates the presenter, so lip sync is generated with the speech.
 */
export function PrunaVoicePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (voiceId: string) => void;
}): React.ReactElement {
  const [gender, setGender] = useState<GenderFilter>("all");
  const [playing, setPlaying] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const voices = PRUNA_VOICES.filter((voice) => gender === "all" || voice.gender === gender);

  function togglePreview(name: string): void {
    const audio = audioRef.current;
    if (!audio) return;
    setPreviewError(null);
    if (playing === name) {
      audio.pause();
      setPlaying(null);
      return;
    }
    audio.src = previewUrl(name);
    audio.play().then(() => setPlaying(name)).catch(() => {
      setPlaying(null);
      setPreviewError("Previews for this voice are not available yet.");
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <audio ref={audioRef} className="hidden" preload="none" onEnded={() => setPlaying(null)} />
      <SegmentedControl<GenderFilter>
        ariaLabel="Voice gender"
        options={[
          { id: "all", label: "All" },
          { id: "Female", label: "Female" },
          { id: "Male", label: "Male" },
        ]}
        value={gender}
        onChange={setGender}
      />
      {previewError ? <p className="text-caption text-cv-text-tertiary">{previewError}</p> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        {voices.map((voice) => {
          const id = prunaVoiceId(voice);
          return (
            <div key={id} className="relative">
              <OptionCard
                selected={value === id}
                onSelect={() => onChange(id)}
                title={voice.name}
                description={voice.style}
                meta={voice.gender}
                // Room on the right for the play button and, to its right, the
                // selected tick (OptionCard pins it to the top-right corner).
                className="w-full pr-[5.5rem]"
              />
              <button
                type="button"
                onClick={() => togglePreview(voice.name)}
                aria-label={playing === voice.name ? `Pause ${voice.name} preview` : `Play ${voice.name} preview`}
                className={cn(
                  "cv-hit absolute right-12 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-cv-border bg-cv-bg-elevated text-cv-text-secondary transition-colors duration-fast hover:text-cv-text-primary",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                )}
              >
                {playing === voice.name ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
