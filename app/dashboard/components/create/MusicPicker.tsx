"use client";

import { Loader2, Pause, Play, Search, VolumeX } from "lucide-react";
import { useId, useState } from "react";
import { buttonClasses } from "@/app/components/ui/Button";
import { ChipTrack, ChoiceChip } from "@/app/components/ui/ChoiceChip";
import { MusicDirectionFields } from "@/app/dashboard/components/faceless/MusicDirectionFields";
import { PICKER_FOOTER_CLASS, PickerModal } from "@/app/dashboard/components/faceless/PickerModal";
import {
  AI_MUSIC_STYLES,
  aiMusicStyleFor,
  musicModeOf,
  musicMoodLabel,
  type MusicMode,
} from "@/lib/music/ai-styles";
import {
  getMusicTrackById,
  MUSIC_LIBRARY,
  MUSIC_MOODS,
  type MusicIntensity,
  type MusicMood,
  type MusicSettings,
  type MusicTrack,
} from "@/lib/music/catalog";
import { cn } from "@/lib/utils";
import { trackArtClass } from "./setting-previews";
import { SegmentedControl, SelectedCheck, selectableClasses } from "./ui";

const INTENSITY_LABEL: Record<MusicIntensity, string> = {
  low: "Soft",
  mid: "Steady",
  high: "Driving",
};

/** Styles whose recipe track is in the catalog (guards against a catalog edit). */
const STYLES = AI_MUSIC_STYLES.filter((style) => getMusicTrackById(style.trackId)?.mood === style.mood);

const MOOD_FILTERS = MUSIC_MOODS.filter((mood) => MUSIC_LIBRARY.some((track) => track.mood === mood));

const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent";

/** Preview playback stays in the form (it owns the <audio> element). */
export type MusicPreviewControls = {
  activeId: string | null;
  loadingId: string | null;
  error: string | null;
  toggle: (track: MusicTrack) => void;
  stop: () => void;
};

type MusicPickerBodyProps = {
  musicId: string | null;
  onMusicIdChange: (id: string | null) => void;
  settings: MusicSettings;
  onSettingsChange: React.Dispatch<React.SetStateAction<MusicSettings>>;
  /** Pipeline v2 can play a library track as-is; v1 always composes. */
  libraryAvailable: boolean;
  /** Credits AI-composed music adds at the current duration. */
  aiCredits: number;
  /** Shown under the mode switch when "No music" is chosen. */
  noneDescription: string;
  /** Genre hint: marks matching tracks and styles as Suggested. */
  suggests?: (track: MusicTrack) => boolean;
  preview: MusicPreviewControls;
};

/**
 * Background music picker shared by every create form. Three clear choices:
 * no music; a library track played exactly as previewed (free); or new music
 * composed for the video in a chosen style (charged, no preview). It writes
 * the same musicId + musicSettings the forms always submitted.
 */
export function MusicPicker({
  open,
  onClose,
  ...body
}: MusicPickerBodyProps & { open: boolean; onClose: () => void }): React.ReactElement {
  return (
    <PickerModal
      open={open}
      onClose={onClose}
      size="wide"
      title="Background music"
      description={
        body.libraryAvailable
          ? "Play a library track as it is, or get new music composed for this video."
          : "Get new music composed for this video in the style you pick."
      }
    >
      {/* Rendered only while open, so its local state resets each time. */}
      <MusicPickerBody {...body} onDone={onClose} />
    </PickerModal>
  );
}

function MusicPickerBody({
  musicId,
  onMusicIdChange,
  settings,
  onSettingsChange,
  libraryAvailable,
  aiCredits,
  noneDescription,
  suggests,
  preview,
  onDone,
}: MusicPickerBodyProps & { onDone: () => void }): React.ReactElement {
  const track = getMusicTrackById(musicId) ?? null;
  // "Library track" chosen but no track picked yet (nothing is stored until one is).
  const [libraryPending, setLibraryPending] = useState(false);
  // Last real selection, so switching back from "No music" restores it.
  const [lastTrackId, setLastTrackId] = useState<string | null>(musicId);
  const [search, setSearch] = useState("");
  const [moodFilter, setMoodFilter] = useState<"all" | MusicMood>("all");

  const storedMode = musicModeOf(musicId, settings, libraryAvailable);
  const mode: MusicMode = storedMode === "none" && libraryPending ? "library" : storedMode;
  const selectedStyle = mode === "ai" ? aiMusicStyleFor(track) : null;
  const suggestedStyle = suggests
    ? STYLES.find((style) => {
        const recipe = getMusicTrackById(style.trackId);
        return recipe ? suggests(recipe) : false;
      })
    : undefined;

  function select(id: string): void {
    setLastTrackId(id);
    if (id !== musicId) onMusicIdChange(id);
  }

  function chooseMode(next: MusicMode): void {
    preview.stop();
    if (next === "none") {
      setLibraryPending(false);
      onMusicIdChange(null);
      return;
    }
    const previous = track ?? getMusicTrackById(lastTrackId) ?? null;
    if (next === "library") {
      onSettingsChange((current) => ({ ...current, source: "library" }));
      if (previous) select(previous.id);
      setLibraryPending(!previous);
      return;
    }
    setLibraryPending(false);
    if (libraryAvailable) onSettingsChange((current) => ({ ...current, source: "ai" }));
    select(previous?.id ?? suggestedStyle?.trackId ?? STYLES[0].trackId);
  }

  const modeOptions = [
    { id: "none" as const, label: "No music" },
    ...(libraryAvailable ? [{ id: "library" as const, label: "Library track", sublabel: "Free" }] : []),
    { id: "ai" as const, label: "AI-composed", sublabel: `+${aiCredits} credits` },
  ];
  const modeHint =
    mode === "none"
      ? noneDescription
      : mode === "library"
        ? "Plays the track exactly as it sounds in the preview, looped under the voice. Free."
        : `New instrumental music is composed for this video in the style you pick, so it can't be previewed. Adds ${aiCredits} credits.`;

  const summary =
    mode === "none"
      ? "No background music"
      : mode === "library"
        ? track
          ? `${track.title} · Library track`
          : "No track picked yet"
        : `${selectedStyle?.label ?? (track ? musicMoodLabel(track.mood) : "")} style · AI-composed`;
  const cost = mode === "library" ? "Free" : mode === "ai" ? `+${aiCredits} credits` : null;
  const actionLabel = mode === "none" ? "Done" : mode === "library" ? "Use this track" : "Use this style";

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 space-y-4">
        <div className="space-y-2">
          <SegmentedControl<MusicMode>
            ariaLabel="Background music"
            options={modeOptions}
            value={mode}
            onChange={chooseMode}
          />
          <p className="text-caption text-cv-text-tertiary">{modeHint}</p>
        </div>

        {mode !== "none" ? (
          <VolumeRow
            volume={settings.volume}
            onChange={(volume) => onSettingsChange((current) => ({ ...current, volume }))}
          />
        ) : null}

        {mode === "none" ? <NoMusicPanel /> : null}

        {mode === "library" ? (
          <LibraryTracks
            selectedId={track?.id ?? null}
            onSelect={select}
            search={search}
            onSearch={setSearch}
            moodFilter={moodFilter}
            onMoodFilter={setMoodFilter}
            suggests={suggests}
            preview={preview}
          />
        ) : null}

        {mode === "ai" ? (
          <div className="space-y-6 pt-2">
            <div>
              <p className="text-label font-medium text-cv-text-primary">Style</p>
              <p className="mt-0.5 text-caption text-cv-text-tertiary">
                Sets the mood, tempo and instruments of the new music.
              </p>
              <div role="group" aria-label="Music style" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {STYLES.map((style) => {
                  const selected = selectedStyle?.mood === style.mood;
                  return (
                    <button
                      key={style.mood}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => select(style.trackId)}
                      className={cn(
                        "flex min-h-16 items-center gap-3 rounded-md p-3 pr-7 text-left",
                        FOCUS_RING,
                        selectableClasses(selected),
                      )}
                    >
                      <span aria-hidden className={cn("hidden size-9 shrink-0 rounded-sm min-[480px]:block", trackArtClass(style.trackId))} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2">
                          <span className="text-label font-semibold text-cv-text-primary">{style.label}</span>
                          {suggestedStyle?.mood === style.mood ? (
                            <span className="text-caption font-medium text-cv-accent">Suggested</span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block text-caption text-cv-text-tertiary">{style.description}</span>
                      </span>
                      {selected ? <SelectedCheck className="absolute right-2 top-2" /> : null}
                    </button>
                  );
                })}
              </div>
            </div>
            <MusicDirectionFields
              value={settings.palette ?? {}}
              onChange={(palette) => onSettingsChange((current) => ({ ...current, palette }))}
            />
          </div>
        ) : null}
      </div>

      <div className={PICKER_FOOTER_CLASS}>
        <div className="min-w-0">
          <p className="text-caption font-medium text-cv-text-tertiary">Selected</p>
          <p className="mt-0.5 truncate text-body font-semibold text-cv-text-primary">{summary}</p>
          {cost ? <p className="font-mono text-caption tabular-nums text-cv-text-tertiary">{cost}</p> : null}
        </div>
        <button
          type="button"
          disabled={mode === "library" && !track}
          onClick={() => {
            preview.stop();
            onDone();
          }}
          className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 shrink-0 sm:min-h-10" })}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
}

function VolumeRow({ volume, onChange }: { volume: number; onChange: (volume: number) => void }): React.ReactElement {
  const id = useId();
  const percent = Math.round(volume * 100);
  return (
    <div className="flex items-center gap-4 rounded-md bg-cv-bg-card/60 px-3 py-1 shadow-[inset_0_0_0_1px_var(--cv-border)] sm:px-4">
      <label htmlFor={id} className="shrink-0 text-label font-medium text-cv-text-primary">
        Volume
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={60}
        step={5}
        value={percent}
        onChange={(event) => onChange(Number(event.target.value) / 100)}
        aria-describedby={`${id}-hint`}
        className="cv-range min-w-0 flex-1"
        style={{ "--cv-range-fill": `${(percent / 60) * 100}%` } as React.CSSProperties}
      />
      <span className="w-10 shrink-0 text-right font-mono text-label font-semibold tabular-nums text-cv-text-primary">
        {percent}%
      </span>
      <span id={`${id}-hint`} className="sr-only">
        Music level under the voice for the whole video.
      </span>
    </div>
  );
}

function NoMusicPanel(): React.ReactElement {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg bg-cv-bg-card/60 px-6 py-10 text-center shadow-[inset_0_0_0_1px_var(--cv-border)]">
      <span className="flex size-11 items-center justify-center rounded-full bg-cv-bg-deep text-cv-text-tertiary">
        <VolumeX className="size-5" aria-hidden />
      </span>
      <p className="text-body font-semibold text-cv-text-primary">Voice only</p>
      <p className="max-w-sm text-caption text-cv-text-tertiary">
        Choose Library track or AI-composed above to add music under the voice.
      </p>
    </div>
  );
}

function LibraryTracks({
  selectedId,
  onSelect,
  search,
  onSearch,
  moodFilter,
  onMoodFilter,
  suggests,
  preview,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
  search: string;
  onSearch: (value: string) => void;
  moodFilter: "all" | MusicMood;
  onMoodFilter: (mood: "all" | MusicMood) => void;
  suggests?: (track: MusicTrack) => boolean;
  preview: MusicPreviewControls;
}): React.ReactElement {
  const query = search.trim().toLowerCase();
  const tracks = MUSIC_LIBRARY.filter((track) => {
    if (moodFilter !== "all" && track.mood !== moodFilter) return false;
    if (!query) return true;
    return [track.title, track.mood, track.description, track.intensity, String(track.bpm), ...track.tags]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });
  const ordered = suggests
    ? [...tracks].sort((a, b) => Number(suggests(b)) - Number(suggests(a)))
    : tracks;

  return (
    <div>
      {/* Search and moods stay in view while the list scrolls (sm+; on phones the wrapped moods would cover the list). */}
      <div className="space-y-3 pb-3 pt-2 sm:sticky sm:-top-5 sm:z-sticky sm:-mx-6 sm:bg-cv-bg-elevated sm:px-6">
        <label className="flex h-10 items-center gap-2.5 rounded-md border border-cv-border bg-cv-bg-deep px-3 transition-[border-color,box-shadow] duration-fast hover:border-cv-border-strong focus-within:border-cv-border-strong focus-within:ring-3 focus-within:ring-cv-accent/35">
          <Search className="size-4 shrink-0 text-cv-text-tertiary" aria-hidden />
          <input
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search by title, mood, BPM, or vibe"
            aria-label="Search music"
            className="w-full bg-transparent text-body text-cv-text-primary outline-none pointer-coarse:text-base placeholder:text-cv-text-tertiary"
          />
        </label>
        <ChipTrack aria-label="Mood">
          <ChoiceChip size="sm" selected={moodFilter === "all"} onClick={() => onMoodFilter("all")}>
            All moods
          </ChoiceChip>
          {MOOD_FILTERS.map((mood) => (
            <ChoiceChip key={mood} size="sm" selected={moodFilter === mood} onClick={() => onMoodFilter(mood)}>
              {musicMoodLabel(mood)}
            </ChoiceChip>
          ))}
        </ChipTrack>
        {preview.error ? (
          <p role="alert" className="text-caption text-cv-danger">
            {preview.error}
          </p>
        ) : null}
      </div>

      <ul className="space-y-1.5 pt-1">
        {ordered.length === 0 ? (
          <li className="rounded-lg bg-cv-bg-card/50 px-4 py-6 text-center text-body text-cv-text-secondary">
            No tracks match these filters.
          </li>
        ) : null}
        {ordered.map((track) => {
          const selected = selectedId === track.id;
          const playing = preview.activeId === track.id;
          const loading = preview.loadingId === track.id;
          return (
            <li
              key={track.id}
              className={cn("flex w-full items-center gap-3 rounded-md p-3 sm:gap-4 sm:p-4", selectableClasses(selected))}
            >
              <button
                type="button"
                onClick={() => preview.toggle(track)}
                disabled={Boolean(preview.loadingId && !loading)}
                aria-label={`${playing ? "Pause" : "Play"} preview: ${track.title}`}
                className={cn(
                  "inline-flex size-10 shrink-0 touch-manipulation items-center justify-center rounded-full transition-colors duration-fast ease-cv disabled:pointer-events-none disabled:opacity-45 pointer-coarse:size-11",
                  FOCUS_RING,
                  playing || selected
                    ? "bg-cv-accent text-cv-accent-ink hover:bg-cv-accent-hover"
                    : "bg-cv-bg-elevated text-cv-text-primary ring-1 ring-cv-border-strong hover:bg-cv-bg-deep",
                )}
              >
                {loading ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : playing ? (
                  <Pause className="size-4" aria-hidden />
                ) : (
                  <Play className="size-4 translate-x-px" fill="currentColor" aria-hidden />
                )}
              </button>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(track.id)}
                className={cn("flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm py-0.5 text-left", FOCUS_RING)}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-semibold text-cv-text-primary">{track.title}</span>
                  {suggests?.(track) ? (
                    <span className="text-caption font-medium text-cv-accent">Suggested</span>
                  ) : null}
                  {playing ? <PlayingBars /> : null}
                </span>
                <span className="text-caption text-cv-text-tertiary">
                  {musicMoodLabel(track.mood)} · <span className="font-mono tabular-nums">{track.bpm} BPM</span> ·{" "}
                  {INTENSITY_LABEL[track.intensity]} ·{" "}
                  <span className="font-mono tabular-nums">{track.durationSeconds}s</span>
                </span>
                <span className="line-clamp-1 text-caption text-cv-text-secondary">{track.description}</span>
              </button>
              {selected ? <SelectedCheck className="shrink-0" /> : <span aria-hidden className="size-5 shrink-0" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PlayingBars(): React.ReactElement {
  return (
    <span aria-label="Playing music preview" role="img" className="inline-flex items-end gap-[2px] align-middle">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="block w-[3px] rounded-xs bg-cv-accent motion-reduce:[animation:none!important]"
          style={{
            height: "12px",
            animation: `cvBars 900ms ease-in-out ${i * 120}ms infinite`,
            transformOrigin: "bottom center",
          }}
        />
      ))}
      <style>{`@keyframes cvBars { 0%, 100% { transform: scaleY(0.35);} 50% { transform: scaleY(1);} }`}</style>
    </span>
  );
}
