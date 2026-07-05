"use client";

import { cn } from "@/lib/utils";
import {
  ASPECT_RATIOS,
  CAPTION_OPTIONS,
  applyCaptionSettings,
  DEFAULT_CAPTION_SETTINGS,
  DEFAULT_MUSIC_SETTINGS,
  DEFAULT_VISUAL_TRANSFORM_PRESET,
  FULL_AI_QUALITY_OPTIONS,
  buildMusicPreviewPath,
  DURATION_OPTIONS,
  getMusicTrackById,
  IMAGE_QUALITY_OPTIONS,
  type FullAiQualityId,
  type ImageQualityId,
  MUSIC_LIBRARY,
  MUSIC_MOODS,
  MUSIC_NONE_ID,
  type AspectRatioId,
  type CaptionPlacement,
  type CaptionSettings,
  type DurationSecondsId,
  type MusicIntensity,
  type MusicMood,
  type MusicSettings,
  type MusicTrack,
  type TransformPresetId,
  type TransitionPresetId,
  TRANSFORM_PRESETS,
  TRANSITION_PRESETS,
  type VideoTypeId,
  VIDEO_STYLES,
  VIDEO_TYPES,
  VOICE_OPTIONS,
} from "./constants";
import { requestFacelessVideoGeneration } from "@/app/dashboard/create/faceless/actions";
import { requestGameplayVideoGeneration } from "@/app/dashboard/create/gameplay/actions";
import {
  buildGameplayPreviewPath,
  DEFAULT_GAMEPLAY_CLIP_ID,
  DEFAULT_GAMEPLAY_GAME_ID,
  GAMEPLAY_GAMES,
  getGameplayGameById,
  type GameplayGameId,
} from "@/lib/gameplay/catalog";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { PickerModal } from "./PickerModal";
import { VideoPreviewPanel } from "./VideoPreviewPanel";
import {
  FormSection,
  GenerateBar,
  MediaThumb,
  OptionCard,
  SegmentedControl,
  SettingRow,
} from "@/app/dashboard/components/create/ui";
import { useCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import {
  AudioWaveform,
  Captions,
  ChevronDown,
  Gauge,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Search,
  Settings2,
  Star,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useTransition } from "react";

/**
 * Catalog media conventions — drop assets into /public at these paths and
 * the pickers render them automatically (MediaThumb falls back to a neutral
 * placeholder until the file exists).
 */
const videoTypeMedia = (id: VideoTypeId): { video: string; image: string } => ({
  video: `/dashboard/video-types/${id}.mp4`,
  image: `/dashboard/video-types/${id}.webp`,
});
const styleThumbSrc = (id: string): string => `/dashboard/styles/${id}.webp`;

type PickerKind = "voice" | "music" | "caption" | "advanced";
type VoiceTypeFilter =
  | "all"
  | "mine"
  | "premade";

type FacelessVoiceOption = {
  voiceId: string;
  name: string;
  category: string | null;
  description: string | null;
  previewUrl: string | null;
  labels: Record<string, string>;
  isOwner: boolean;
};
const FALLBACK_VOICE_OPTIONS: FacelessVoiceOption[] = VOICE_OPTIONS.map(
  (v) =>
    ({
      voiceId: v.elevenLabsVoiceId,
      name: v.label,
      category: "premade",
      description: v.description,
      previewUrl: null,
      labels: { gender: v.tag },
      isOwner: false,
    }) satisfies FacelessVoiceOption,
);

const RECENT_VOICES_STORAGE_KEY = "cv.recentVoiceIds.v1";
const MAX_RECENT_VOICES = 5;

function loadRecentVoiceIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_VOICES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function persistRecentVoiceIds(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RECENT_VOICES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore quota / private-mode errors
  }
}

/** Approximate per-scene visual cost shown on the video-type cards (matches the
 *  design's source cards). The right-rail cost estimate remains the source of truth. */
const VIDEO_TYPE_COST_HINT: Record<VideoTypeId, string> = {
  stock: "~10 cr",
  moving: "~24 cr",
  full_ai: "~60 cr",
};

const INTENSITY_LABEL: Record<MusicIntensity, string> = {
  low: "Soft",
  mid: "Steady",
  high: "Driving",
};

const CAPTION_PLACEMENTS: { id: CaptionPlacement; label: string }[] = [
  { id: "top", label: "Top" },
  { id: "center", label: "Center" },
  { id: "bottom", label: "Bottom" },
];

const CAPTION_TEXT_COLORS = ["#FFFFFF", "#FDE047", "#BEF264", "#DFF7FF", "#FFEDD5"];
const CAPTION_BACKGROUND_COLORS = [
  "transparent",
  "#000000",
  "#111827",
  "#7C2D12",
  "#052E16",
];

function voiceRowClass(selected: boolean): string {
  return cn(
    "flex w-full items-stretch gap-2 rounded-xl border p-3 text-left transition sm:gap-3 sm:p-3.5",
    selected
      ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
      : "border-cv-border bg-cv-bg-elevated/50 hover:border-cv-border-strong hover:bg-cv-bg-elevated",
  );
}

function PlayingBars({ label }: { label: string }): React.ReactElement {
  return (
    <span
      aria-label={label}
      role="img"
      className="inline-flex items-end gap-[2px] align-middle"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="block w-[3px] rounded-sm bg-cv-gold-bright"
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

function VoicePreviewButton({
  isPlaying,
  loading,
  disabled,
  ariaLabel,
  onClick,
  selectedBadge = false,
}: {
  isPlaying: boolean;
  loading: boolean;
  disabled: boolean;
  ariaLabel: string;
  onClick: () => void;
  selectedBadge?: boolean;
}): React.ReactElement {
  return (
    <div className="flex shrink-0 flex-col items-center justify-center gap-1 border-l border-cv-border/60 pl-2 sm:pl-3">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClick();
        }}
        disabled={disabled}
        aria-label={ariaLabel}
        className="inline-flex h-11 w-11 touch-manipulation items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep/70 text-cv-gold-bright transition hover:border-cv-border-strong hover:bg-cv-bg-elevated disabled:pointer-events-none disabled:opacity-40"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : isPlaying ? (
          <Pause className="h-4 w-4" aria-hidden />
        ) : (
          <Play className="h-4 w-4 translate-x-px" aria-hidden fill="currentColor" />
        )}
      </button>
      {selectedBadge ? (
        <span className="text-[10px] font-medium text-cv-gold-bright">Selected</span>
      ) : null}
    </div>
  );
}

function ChoiceTitle({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <span className="block min-w-0 truncate px-0.5 text-sm font-semibold text-cv-text-primary">
      {children}
    </span>
  );
}

export function FacelessVideoForm({
  mode = "faceless",
}: {
  mode?: "faceless" | "gameplay";
}): React.ReactElement {
  const isGameplay = mode === "gameplay";
  const creditBalance = useCreditBalance();
  const briefFieldId = useId();
  const briefHintId = useId();
  const [brief, setBrief] = useState("");
  const [gameplayGameId, setGameplayGameId] =
    useState<GameplayGameId>(DEFAULT_GAMEPLAY_GAME_ID);
  const [gameplayClipId, setGameplayClipId] = useState(DEFAULT_GAMEPLAY_CLIP_ID);
  const [videoType, setVideoType] = useState<VideoTypeId>("moving");
  const [imageQuality, setImageQuality] = useState<ImageQualityId>("low");
  const [fullAiQuality, setFullAiQuality] = useState<FullAiQualityId>("high");
  const [styleId, setStyleId] = useState<string | null>(VIDEO_STYLES[0]?.id ?? null);
  const [transitionPreset, setTransitionPreset] =
    useState<TransitionPresetId>("whip_slide");
  const [transformPreset, setTransformPreset] = useState<TransformPresetId>(
    DEFAULT_VISUAL_TRANSFORM_PRESET,
  );
  const [aspect, setAspect] = useState<AspectRatioId>("9:16");
  const [durationSeconds, setDurationSeconds] = useState<DurationSecondsId>(60);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(
    VOICE_OPTIONS[0]?.elevenLabsVoiceId ?? "",
  );
  const [selectedVoiceName, setSelectedVoiceName] = useState(VOICE_OPTIONS[0]?.label ?? "Voice");
  const [musicId, setMusicId] = useState<string | null>(
    isGameplay
      ? MUSIC_LIBRARY.find((track) => track.id === "action-drive")?.id ??
          MUSIC_LIBRARY[0]?.id ??
          null
      : null,
  );
  const [musicSettings, setMusicSettings] = useState<MusicSettings>(
    DEFAULT_MUSIC_SETTINGS,
  );
  const [captionId, setCaptionId] = useState<string>(
    CAPTION_OPTIONS.find((c) => c.id === "tiktok")?.id ?? CAPTION_OPTIONS[0].id,
  );
  const [captionSettings, setCaptionSettings] = useState<CaptionSettings>(
    DEFAULT_CAPTION_SETTINGS,
  );
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const previewReturnFocusRef = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);
  const [isGeneratePending, startGenerateTransition] = useTransition();
  const [voicePreviewLoadingId, setVoicePreviewLoadingId] = useState<string | null>(null);
  const [activeVoiceId, setActiveVoiceId] = useState<string | null>(null);
  const [voicePreviewError, setVoicePreviewError] = useState<string | null>(null);
  const [voiceSearch, setVoiceSearch] = useState("");
  const [voiceTypeFilter, setVoiceTypeFilter] = useState<VoiceTypeFilter>("all");
  const [voiceCategoryFilter, setVoiceCategoryFilter] = useState("all");
  const [voiceGenderFilter, setVoiceGenderFilter] = useState("all");
  const [voiceAccentFilter, setVoiceAccentFilter] = useState("all");
  const [voiceAgeFilter, setVoiceAgeFilter] = useState("all");
  const [voiceOptions, setVoiceOptions] = useState<FacelessVoiceOption[]>(FALLBACK_VOICE_OPTIONS);
  const [isVoiceOptionsLoading, setIsVoiceOptionsLoading] = useState(false);
  const [recentVoiceIds, setRecentVoiceIds] = useState<string[]>([]);
  const [moreVoiceFiltersOpen, setMoreVoiceFiltersOpen] = useState(false);
  const [musicMoodFilter, setMusicMoodFilter] = useState<"all" | MusicMood>("all");
  const [musicSearch, setMusicSearch] = useState("");
  const [activeMusicId, setActiveMusicId] = useState<string | null>(null);
  const [musicPreviewLoadingId, setMusicPreviewLoadingId] = useState<string | null>(null);
  const [musicPreviewError, setMusicPreviewError] = useState<string | null>(null);
  const voicePreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const musicPreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  /** Cached preview blob URLs keyed by ElevenLabs voice id (do not revoke until unmount or replace). */
  const voicePreviewCacheRef = useRef<Map<string, string>>(new Map());
  /** Cached preview blob URLs keyed by music track id. */
  const musicPreviewCacheRef = useRef<Map<string, string>>(new Map());
  const voiceFetchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setRecentVoiceIds(loadRecentVoiceIds());
  }, []);

  const closePreview = useCallback((): void => {
    setPreviewOpen(false);
    window.setTimeout(() => {
      previewReturnFocusRef.current?.focus();
      previewReturnFocusRef.current = null;
    }, 0);
  }, []);

  // The "Preview" button in the Create tabs row dispatches this event.
  useEffect(() => {
    const onOpen = (): void => {
      previewReturnFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      setPreviewOpen(true);
    };
    window.addEventListener("cv:open-preview", onOpen);
    return () => window.removeEventListener("cv:open-preview", onOpen);
  }, []);

  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") closePreview();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [closePreview, previewOpen]);

  useEffect(() => {
    if (!previewOpen) return;
    const t = window.setTimeout(() => {
      previewCloseButtonRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, [previewOpen]);

  useEffect(() => {
    const voicePreviewCache = voicePreviewCacheRef.current;
    const musicPreviewCache = musicPreviewCacheRef.current;
    const previewAudio = voicePreviewAudioRef.current;
    const musicPreviewAudio = musicPreviewAudioRef.current;

    return () => {
      voiceFetchAbortRef.current?.abort();
      for (const url of voicePreviewCache.values()) {
        URL.revokeObjectURL(url);
      }
      for (const url of musicPreviewCache.values()) {
        URL.revokeObjectURL(url);
      }
      voicePreviewCache.clear();
      musicPreviewCache.clear();
      previewAudio?.pause();
      musicPreviewAudio?.pause();
    };
  }, []);

  const rememberVoiceId = useCallback((voiceId: string) => {
    setRecentVoiceIds((prev) => {
      const next = [voiceId, ...prev.filter((id) => id !== voiceId)].slice(
        0,
        MAX_RECENT_VOICES,
      );
      persistRecentVoiceIds(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const audio = voicePreviewAudioRef.current;
    if (!audio) {
      return;
    }
    const onPlay = () => setVoicePreviewError(null);
    const onPause = () => setActiveVoiceId(null);
    const onEnded = () => setActiveVoiceId(null);
    const onError = () => {
      setActiveVoiceId(null);
      setVoicePreviewError("Preview failed to play. Try another voice.");
    };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, []);

  useEffect(() => {
    const audio = musicPreviewAudioRef.current;
    if (!audio) {
      return;
    }
    const onPlay = () => setMusicPreviewError(null);
    const onPause = () => setActiveMusicId(null);
    const onEnded = () => setActiveMusicId(null);
    const onError = () => {
      setActiveMusicId(null);
      setMusicPreviewError(
        "Music preview is unavailable. Check that the track file exists and is a playable MP3.",
      );
    };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, []);

  useEffect(() => {
    const audio = musicPreviewAudioRef.current;
    if (audio) {
      audio.volume = Math.max(0, Math.min(1, musicSettings.volume));
    }
  }, [musicSettings.volume]);

  useEffect(() => {
    voiceFetchAbortRef.current?.abort();
    const controller = new AbortController();
    voiceFetchAbortRef.current = controller;
    setIsVoiceOptionsLoading(true);
    void (async () => {
      try {
        const res = await fetch("/api/faceless/voices", {
          method: "GET",
          credentials: "include",
          signal: controller.signal,
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(err?.error || "Could not fetch voices.");
        }
        const data = (await res.json()) as { voices?: FacelessVoiceOption[] };
        const nextVoicesApi = Array.isArray(data.voices) ? data.voices : [];
        const deduped = new Map<string, FacelessVoiceOption>();
        for (const voice of [...nextVoicesApi, ...FALLBACK_VOICE_OPTIONS]) {
          if (!deduped.has(voice.voiceId)) {
            deduped.set(voice.voiceId, voice);
          }
        }
        const nextVoices = Array.from(deduped.values());
        setVoiceOptions(nextVoices);
        if (selectedVoiceId === "" && nextVoices[0]) {
          setSelectedVoiceId(nextVoices[0].voiceId);
          setSelectedVoiceName(nextVoices[0].name);
        }
      } catch {
        if (controller.signal.aborted) {
          return;
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsVoiceOptionsLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [
    selectedVoiceId,
  ]);

  function stopMusicPreview(): void {
    const audio = musicPreviewAudioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setActiveMusicId(null);
  }

  /**
   * Fetches the catalog MP3 through the same-origin preview route, then plays a
   * local blob URL. This mirrors the voice preview path and avoids browser
   * audio-tag issues with authenticated API routes, redirects, and R2 headers.
   */
  async function toggleMusicPreview(track: MusicTrack | null): Promise<void> {
    setMusicPreviewError(null);
    const audio = musicPreviewAudioRef.current;
    if (!track) {
      stopMusicPreview();
      return;
    }

    if (!audio) {
      return;
    }

    if (activeMusicId === track.id && !audio.paused) {
      audio.pause();
      return;
    }

    voicePreviewAudioRef.current?.pause();
    audio.pause();
    audio.volume = Math.max(0, Math.min(1, musicSettings.volume));

    const cachedUrl = musicPreviewCacheRef.current.get(track.id);
    if (cachedUrl) {
      audio.src = cachedUrl;
      setActiveMusicId(track.id);
      await audio.play().catch((err: unknown) => {
        setActiveMusicId(null);
        const reason = err instanceof DOMException ? err.name : "PlaybackError";
        setMusicPreviewError(`Could not start music preview (${reason}).`);
      });
      return;
    }

    if (musicPreviewLoadingId) {
      return;
    }

    setMusicPreviewLoadingId(track.id);
    try {
      const res = await fetch(buildMusicPreviewPath(track.id), {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        setMusicPreviewError(
          typeof err?.error === "string" ? err.error : "Could not load music preview.",
        );
        return;
      }

      const blob = await res.blob();
      if (blob.size === 0) {
        setMusicPreviewError("Music preview is empty.");
        return;
      }

      const url = URL.createObjectURL(blob);
      const existing = musicPreviewCacheRef.current.get(track.id);
      if (existing) {
        URL.revokeObjectURL(existing);
      }
      musicPreviewCacheRef.current.set(track.id, url);
      const readyToPlay = new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          audio.removeEventListener("canplay", onCanPlay);
          audio.removeEventListener("error", onError);
        };
        const onCanPlay = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(new Error("Browser could not decode the music preview."));
        };
        audio.addEventListener("canplay", onCanPlay, { once: true });
        audio.addEventListener("error", onError, { once: true });
      });
      audio.src = url;
      audio.load();
      await readyToPlay;

      setActiveMusicId(track.id);
      await audio.play().catch((err: unknown) => {
        setActiveMusicId(null);
        const reason = err instanceof DOMException ? err.name : "PlaybackError";
        setMusicPreviewError(`Could not start music preview (${reason}).`);
      });
    } catch (err) {
      setActiveMusicId(null);
      setMusicPreviewError(
        err instanceof Error ? err.message : "Could not load music preview.",
      );
    } finally {
      setMusicPreviewLoadingId(null);
    }
  }

  function playCachedPreview(elevenLabsVoiceId: string): void {
    const audio = voicePreviewAudioRef.current;
    const url = voicePreviewCacheRef.current.get(elevenLabsVoiceId);
    if (!audio || !url) {
      return;
    }
    audio.pause();
    audio.src = url;
    setActiveVoiceId(elevenLabsVoiceId);
    void audio.play().catch(() => {
      setActiveVoiceId(null);
      setVoicePreviewError("Tap Play again — your browser needs a direct tap to start audio.");
    });
  }

  async function toggleVoicePreview(v: FacelessVoiceOption): Promise<void> {
    setVoicePreviewError(null);
    stopMusicPreview();
    const audio = voicePreviewAudioRef.current;
    if (!audio) {
      return;
    }

    if (activeVoiceId === v.voiceId && !audio.paused) {
      audio.pause();
      return;
    }

    if (v.previewUrl?.trim()) {
      audio.pause();
      audio.src = v.previewUrl;
      setActiveVoiceId(v.voiceId);
      void audio.play().catch(() => {
        setActiveVoiceId(null);
        setVoicePreviewError("Preview loaded. Tap Play once more to hear it.");
      });
      return;
    }

    if (voicePreviewCacheRef.current.has(v.voiceId)) {
      playCachedPreview(v.voiceId);
      return;
    }

    if (voicePreviewLoadingId) {
      return;
    }

    setVoicePreviewLoadingId(v.voiceId);
    try {
      const res = await fetch("/api/faceless/voice-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ elevenLabsVoiceId: v.voiceId }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        setVoicePreviewError(
          typeof err?.error === "string" ? err.error : "Preview failed. Try again.",
        );
        return;
      }
      const blob = await res.blob();
      if (blob.size === 0) {
        setVoicePreviewError("Empty preview from server.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const existing = voicePreviewCacheRef.current.get(v.voiceId);
      if (existing) {
        URL.revokeObjectURL(existing);
      }
      voicePreviewCacheRef.current.set(v.voiceId, url);
      audio.src = url;
      setActiveVoiceId(v.voiceId);
      void audio.play().catch(() => {
        setActiveVoiceId(null);
        setVoicePreviewError("Preview loaded. Tap Play once more to hear it.");
      });
    } catch {
      setVoicePreviewError("Could not load preview.");
    } finally {
      setVoicePreviewLoadingId(null);
    }
  }
  const fallbackVoice =
    selectedVoiceId === null
      ? null
      : VOICE_OPTIONS.find((v) => v.elevenLabsVoiceId === selectedVoiceId) ?? VOICE_OPTIONS[0];
  const voice =
    selectedVoiceId === null
      ? null
      : (voiceOptions.find((v) => v.voiceId === selectedVoiceId) ??
        (fallbackVoice
          ? ({
              voiceId: fallbackVoice.elevenLabsVoiceId,
              name: fallbackVoice.label,
              category: null,
              description: fallbackVoice.description,
              previewUrl: null,
              labels: { gender: fallbackVoice.tag },
              isOwner: false,
            } satisfies FacelessVoiceOption)
          : null));
  const availableCategories = useMemo(
    () =>
      Array.from(
        new Set(
          voiceOptions.map((v) => (v.category ?? "").trim()).filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [voiceOptions],
  );
  const availableGenders = useMemo(
    () =>
      Array.from(
        new Set(voiceOptions.map((v) => (v.labels.gender ?? "").trim()).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [voiceOptions],
  );
  const availableAccents = useMemo(
    () =>
      Array.from(
        new Set(voiceOptions.map((v) => (v.labels.accent ?? "").trim()).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [voiceOptions],
  );
  const availableAges = useMemo(
    () =>
      Array.from(
        new Set(voiceOptions.map((v) => (v.labels.age ?? "").trim()).filter(Boolean)),
      ).sort((a, b) => a.localeCompare(b)),
    [voiceOptions],
  );
  useEffect(() => {
    if (voiceCategoryFilter !== "all" && !availableCategories.includes(voiceCategoryFilter)) {
      setVoiceCategoryFilter("all");
    }
  }, [voiceCategoryFilter, availableCategories]);
  useEffect(() => {
    if (voiceGenderFilter !== "all" && !availableGenders.includes(voiceGenderFilter)) {
      setVoiceGenderFilter("all");
    }
  }, [voiceGenderFilter, availableGenders]);
  useEffect(() => {
    if (voiceAccentFilter !== "all" && !availableAccents.includes(voiceAccentFilter)) {
      setVoiceAccentFilter("all");
    }
  }, [voiceAccentFilter, availableAccents]);
  useEffect(() => {
    if (voiceAgeFilter !== "all" && !availableAges.includes(voiceAgeFilter)) {
      setVoiceAgeFilter("all");
    }
  }, [voiceAgeFilter, availableAges]);
  const filteredVoiceOptions = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    return voiceOptions.filter((v) => {
      if (voiceTypeFilter === "mine" && !v.isOwner) return false;
      if (voiceTypeFilter === "premade" && (v.category ?? "").toLowerCase() !== "premade") return false;
      if (voiceCategoryFilter !== "all" && (v.category ?? "") !== voiceCategoryFilter) return false;
      if (voiceGenderFilter !== "all" && (v.labels.gender ?? "") !== voiceGenderFilter) return false;
      if (voiceAccentFilter !== "all" && (v.labels.accent ?? "") !== voiceAccentFilter) return false;
      if (voiceAgeFilter !== "all" && (v.labels.age ?? "") !== voiceAgeFilter) return false;
      if (!q) return true;
      const hay = [
        v.name,
        v.description ?? "",
        v.category ?? "",
        v.labels.gender ?? "",
        v.labels.accent ?? "",
        v.labels.age ?? "",
        v.labels.language ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [
    voiceOptions,
    voiceSearch,
    voiceTypeFilter,
    voiceCategoryFilter,
    voiceGenderFilter,
    voiceAccentFilter,
    voiceAgeFilter,
  ]);
  const recentVoices = useMemo<FacelessVoiceOption[]>(() => {
    if (recentVoiceIds.length === 0) return [];
    const byId = new Map(voiceOptions.map((v) => [v.voiceId, v] as const));
    const seen = new Set<string>();
    const out: FacelessVoiceOption[] = [];
    for (const id of recentVoiceIds) {
      const match = byId.get(id);
      if (match && !seen.has(match.voiceId)) {
        seen.add(match.voiceId);
        out.push(match);
      }
      if (out.length >= MAX_RECENT_VOICES) break;
    }
    return out;
  }, [recentVoiceIds, voiceOptions]);

  const availableMusicMoods = useMemo<MusicMood[]>(
    () =>
      MUSIC_MOODS.filter((mood) => MUSIC_LIBRARY.some((track) => track.mood === mood)),
    [],
  );
  const filteredMusicTracks = useMemo(() => {
    const q = musicSearch.trim().toLowerCase();
    return MUSIC_LIBRARY.filter((track) => {
      if (musicMoodFilter !== "all" && track.mood !== musicMoodFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        track.title,
        track.mood,
        track.description,
        track.intensity,
        String(track.bpm),
        ...track.tags,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [musicMoodFilter, musicSearch]);
  const selectedMusicTrack = getMusicTrackById(musicId) ?? null;
  const caption = CAPTION_OPTIONS.find((c) => c.id === captionId) ?? CAPTION_OPTIONS[0];
  const voiceMeta =
    voice === null
      ? "No voiceover"
      : [
          voice.labels.gender,
          voice.labels.accent,
          voice.labels.age,
          voice.category && voice.category !== "premade" ? voice.category : "ElevenLabs",
        ]
          .filter(Boolean)
          .join(" · ") ||
        voice.description ||
        "ElevenLabs voice";
  const musicMeta = selectedMusicTrack
    ? `${selectedMusicTrack.mood} · ${selectedMusicTrack.bpm} BPM · ${
        INTENSITY_LABEL[selectedMusicTrack.intensity]
      }`
    : "No background music";
  const captionMeta =
    captionId === "off"
      ? "Captions disabled"
      : `${captionSettings.placement} placement · ${captionSettings.textColor}`;
  const selectedTransition =
    TRANSITION_PRESETS.find((preset) => preset.id === transitionPreset) ??
    TRANSITION_PRESETS[0];
  const selectedTransform =
    TRANSFORM_PRESETS.find((preset) => preset.id === transformPreset) ??
    TRANSFORM_PRESETS[0];
  const selectedGameplayGame = getGameplayGameById(gameplayGameId);
  const selectedGameplayClip =
    selectedGameplayGame?.clips.find((clip) => clip.id === gameplayClipId) ??
    selectedGameplayGame?.clips[0] ??
    null;
  const creditEstimate = useMemo(
    () =>
      isGameplay
        ? estimateVideoCredits({
            family: "gameplay",
            durationSeconds,
            aspect: "9:16",
            hasVoiceover: Boolean(selectedVoiceId),
            hasMusic: Boolean(musicId && musicId !== MUSIC_NONE_ID),
            hasCaptions: Boolean(captionId && captionId !== "off"),
          })
        : estimateVideoCredits({
            family: "faceless",
            videoType,
            durationSeconds,
            aspect,
            imageQuality,
            fullAiQuality,
            hasVoiceover: Boolean(selectedVoiceId),
            hasMusic: Boolean(musicId && musicId !== MUSIC_NONE_ID),
            hasCaptions: Boolean(captionId && captionId !== "off"),
          }),
    [
      aspect,
      captionId,
      durationSeconds,
      fullAiQuality,
      imageQuality,
      isGameplay,
      musicId,
      selectedVoiceId,
      videoType,
    ],
  );

  function onGameplayGameChange(nextGameId: GameplayGameId): void {
    const nextGame = getGameplayGameById(nextGameId);
    setGameplayGameId(nextGameId);
    setGameplayClipId(nextGame?.clips[0]?.id ?? DEFAULT_GAMEPLAY_CLIP_ID);
  }

  function onVideoTypeChange(next: VideoTypeId): void {
    setVideoType(next);
    if (next === "stock") {
      setStyleId(null);
      setTransitionPreset("off");
      setTransformPreset(DEFAULT_VISUAL_TRANSFORM_PRESET);
    } else if (!styleId) {
      setStyleId(VIDEO_STYLES[0]?.id ?? null);
    }
    if (next === "moving") {
      setTransitionPreset("whip_slide");
    }
    if (next === "full_ai") {
      setTransitionPreset("dreamy_zoom");
    }
  }

  const canSubmit =
    brief.trim().length >= 8 && (!isGameplay || Boolean(selectedGameplayClip));

  function onGenerateVideoClick(): void {
    if (!canSubmit || isGeneratePending) {
      return;
    }
    if (isGameplay && !selectedGameplayClip) {
      setGenerateMessage("Pick a gameplay video to continue.");
      return;
    }
    setGenerateMessage(
      "Preparing your render. History will show scripting, voice, captions, visuals, and final render progress.",
    );
    startGenerateTransition(() => {
      void (async () => {
        const result = isGameplay
          ? await requestGameplayVideoGeneration({
              prompt: brief,
              gameId: gameplayGameId,
              clipId: selectedGameplayClip!.id,
              durationSeconds,
              aspect: "9:16",
              scriptMode: false,
              elevenLabsVoiceId: selectedVoiceId,
              musicTrackId: musicId ?? MUSIC_NONE_ID,
              musicSettings,
              captionStyleId: captionId,
              captionSettings,
            })
          : await requestFacelessVideoGeneration({
              prompt: brief,
              videoType,
              durationSeconds,
              aspect,
              scriptMode: false,
              videoStyle: videoType === "stock" ? null : styleId,
              imageQuality: videoType === "moving" ? imageQuality : null,
              fullAiQuality: videoType === "full_ai" ? fullAiQuality : null,
              elevenLabsVoiceId: selectedVoiceId,
              musicTrackId: musicId ?? MUSIC_NONE_ID,
              musicSettings,
              captionStyleId: captionId,
              captionSettings,
              transitionPreset:
                videoType === "moving" || videoType === "full_ai"
                  ? transitionPreset
                  : null,
              transformPreset: videoType === "moving" ? transformPreset : null,
            });
        if (result.ok) {
          window.dispatchEvent(new Event("cv:credits-refresh"));
          // Land the user on the History page so they can watch the new card
          // tick through scripting → voicing → captions → images.
          router.push(`/dashboard/history?new=${encodeURIComponent(result.generationId)}`);
        } else {
          setGenerateMessage(result.error);
        }
      })();
    });
  }

  return (
    <>
      <audio ref={voicePreviewAudioRef} className="hidden" playsInline preload="none" />
      <audio ref={musicPreviewAudioRef} className="hidden" playsInline preload="none" />
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="cv-scrollbar-dashboard min-h-0 flex-1 basis-0 overflow-y-auto overflow-x-hidden px-1">
          <div className="mx-auto w-full max-w-3xl">
            <div>
            <FormSection
              title="Brief"
              required
              hint="Idea, audience, tone, and hook — defaults handle the rest"
              hintId={briefHintId}
            >
              <label className="block" htmlFor={briefFieldId}>
                <span className="sr-only">Prompt</span>
                <textarea
                  id={briefFieldId}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  rows={4}
                  required
                  aria-describedby={briefHintId}
                  placeholder="Describe your video: hook, main message, tone (e.g. calm, urgent, funny), target viewer, and rough length…"
                  className="min-h-[104px] w-full resize-y rounded-lg border border-cv-border bg-cv-bg-deep/60 px-3.5 py-2.5 text-sm leading-relaxed text-cv-text-primary transition placeholder:text-cv-text-tertiary focus:border-cv-gold focus:outline-none"
                />
              </label>
            </FormSection>

            {isGameplay ? (
              <FormSection
                title="Gameplay"
                hint="Pick a game, then one of its portrait clips"
              >
                <div className="space-y-4">
                  <fieldset className="grid grid-cols-2 gap-2 lg:grid-cols-5">
                    <legend className="sr-only">Gameplay game</legend>
                    {GAMEPLAY_GAMES.map((game) => {
                      const selected = gameplayGameId === game.id;
                      return (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => onGameplayGameChange(game.id)}
                          className={cn(
                            "flex min-w-0 flex-col gap-2 rounded-xl border p-2 text-left transition",
                            selected
                              ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                              : "border-cv-border bg-cv-bg-elevated/40 hover:border-cv-border-strong hover:bg-cv-bg-elevated/70",
                          )}
                        >
                          <GameplayClipPreview
                            clipId={game.clips[0]?.id ?? DEFAULT_GAMEPLAY_CLIP_ID}
                            previewClassName="aspect-[9/16] h-44 w-auto max-w-full self-center sm:h-48 lg:h-52"
                          />
                          <ChoiceTitle>{game.label}</ChoiceTitle>
                        </button>
                      );
                    })}
                  </fieldset>

                  <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    <legend className="sr-only">Gameplay video</legend>
                    {(selectedGameplayGame?.clips ?? []).map((clip) => {
                      const selected = gameplayClipId === clip.id;
                      return (
                        <button
                          key={clip.id}
                          type="button"
                          onClick={() => setGameplayClipId(clip.id)}
                          className={cn(
                            "group flex min-w-0 flex-col gap-2 rounded-xl border p-2 text-left transition",
                            selected
                              ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-cv-gold-muted"
                              : "border-cv-border bg-cv-bg-elevated/40 text-cv-text-secondary hover:border-cv-border-strong hover:bg-cv-bg-elevated/70",
                          )}
                        >
                          <GameplayClipPreview
                            clipId={clip.id}
                            previewClassName="aspect-[9/16] h-40 w-auto max-w-full self-center sm:h-44 lg:h-44"
                          />
                          <ChoiceTitle>{clip.label}</ChoiceTitle>
                        </button>
                      );
                    })}
                  </fieldset>
                </div>
              </FormSection>
            ) : null}

            {!isGameplay ? (
            <FormSection
              title="Video type"
              hint="How visuals are produced — this drives most of the cost"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Video type">
                {VIDEO_TYPES.map((opt) => (
                  <OptionCard
                    key={opt.id}
                    selected={videoType === opt.id}
                    onSelect={() => onVideoTypeChange(opt.id)}
                    media={
                      <MediaThumb
                        video={videoTypeMedia(opt.id).video}
                        image={videoTypeMedia(opt.id).image}
                        alt={`${opt.label} example`}
                        kind="video"
                      />
                    }
                    title={opt.label}
                    meta={VIDEO_TYPE_COST_HINT[opt.id]}
                    description={opt.description}
                  />
                ))}
              </div>
            </FormSection>
            ) : null}

            {!isGameplay && videoType === "moving" ? (
              <FormSection
                title="Image quality"
                hint="Model used for Moving Image scenes"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Image quality">
                  {IMAGE_QUALITY_OPTIONS.map((option) => (
                    <OptionCard
                      key={option.id}
                      selected={imageQuality === option.id}
                      onSelect={() => setImageQuality(option.id)}
                      title={option.label}
                      meta={option.credits > 0 ? `+${option.credits} cr` : "included"}
                      description={option.modelLabel}
                      className="p-2.5"
                    />
                  ))}
                </div>
              </FormSection>
            ) : null}

            {!isGameplay && videoType === "full_ai" ? (
              <FormSection
                title="Full AI quality"
                hint="Image model and generated-clip resolution per scene"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Full AI quality">
                  {FULL_AI_QUALITY_OPTIONS.map((option) => (
                    <OptionCard
                      key={option.id}
                      selected={fullAiQuality === option.id}
                      onSelect={() => setFullAiQuality(option.id)}
                      title={option.label}
                      meta={option.resolutionLabel}
                      description={`${option.imageModelLabel} · ${option.videoModelLabel}`}
                      className="p-2.5"
                    />
                  ))}
                </div>
              </FormSection>
            ) : null}

            <FormSection
              title="Format"
              hint="Preview on the right updates to match"
            >
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                <div className="min-w-0 space-y-1.5">
                  <span className="block text-xs font-medium text-cv-text-secondary">
                    Aspect ratio
                  </span>
                  <SegmentedControl
                    ariaLabel="Aspect ratio"
                    options={ASPECT_RATIOS.filter((r) => !isGameplay || r.id === "9:16").map((r) => ({
                      id: r.id,
                      label: r.id,
                      sublabel: r.hint,
                      disabled: isGameplay,
                    }))}
                    value={isGameplay ? "9:16" : aspect}
                    onChange={(next) => {
                      if (!isGameplay) setAspect(next);
                    }}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <span className="block text-xs font-medium text-cv-text-secondary">
                    Duration
                  </span>
                  <SegmentedControl
                    ariaLabel="Target duration"
                    options={DURATION_OPTIONS.map((d) => ({
                      id: d.id,
                      label: d.label,
                      sublabel: d.hint,
                    }))}
                    value={durationSeconds}
                    onChange={setDurationSeconds}
                  />
                </div>
              </div>
            </FormSection>
            {!isGameplay && videoType !== "stock" ? (
              <FormSection
                title="Video style"
                hint="One visual system carried across every scene"
              >
                <div className="cv-scrollbar-dashboard max-h-[min(340px,44vh)] overflow-y-auto rounded-lg border border-cv-border bg-cv-bg-deep/40 p-2">
                  <div
                    className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
                    role="radiogroup"
                    aria-label="Video style"
                  >
                    {VIDEO_STYLES.map((style) => (
                      <OptionCard
                        key={style.id}
                        selected={styleId === style.id}
                        onSelect={() => setStyleId(style.id)}
                        media={
                          <MediaThumb
                            image={styleThumbSrc(style.id)}
                            alt={`${style.label} style example`}
                            aspectClass="aspect-[4/3]"
                          />
                        }
                        title={style.label}
                      />
                    ))}
                  </div>
                </div>
              </FormSection>
            ) : null}

            <FormSection
              title="Audio, captions & motion"
              hint="Estimate includes your current picks"
            >
              <div className="space-y-2">
                <SettingRow
                  icon={Mic}
                  label="Voice"
                  value={voice?.name ?? selectedVoiceName}
                  detail={voiceMeta}
                  actionLabel="Change voice"
                  onClick={() => setPicker("voice")}
                />
                <SettingRow
                  icon={Music}
                  label="Music"
                  value={selectedMusicTrack ? selectedMusicTrack.title : "None"}
                  detail={musicMeta}
                  actionLabel="Change music"
                  onClick={() => setPicker("music")}
                />
                <SettingRow
                  icon={Captions}
                  label="Captions"
                  value={caption?.label ?? "Off"}
                  detail={captionMeta}
                  actionLabel="Change captions"
                  onClick={() => setPicker("caption")}
                />
                {!isGameplay && (videoType === "moving" || videoType === "full_ai") ? (
                  <SettingRow
                    icon={Settings2}
                    label="Motion"
                    value={selectedTransition?.label ?? "Default"}
                    detail={
                      videoType === "moving" ? selectedTransform?.label : "Transition preset"
                    }
                    actionLabel="Change motion"
                    onClick={() => setPicker("advanced")}
                  />
                ) : null}
              </div>
            </FormSection>
              </div>

            <GenerateBar
              estimateCredits={creditEstimate.total}
              balance={creditBalance}
              meta={`${durationSeconds}s · ${isGameplay ? "9:16" : aspect}`}
              hint={
                generateMessage ??
                (!canSubmit
                  ? isGameplay
                    ? "Add a brief and choose a gameplay clip to enable Generate."
                    : "Add a brief with at least a few words to enable Generate."
                  : null)
              }
              pending={isGeneratePending}
              disabled={!canSubmit}
              onGenerate={onGenerateVideoClick}
            />
            </div>
          </div>

        <aside className="hidden min-h-0 xl:block">
          <div className="cv-scrollbar-dashboard sticky top-0 max-h-[calc(100dvh-8.5rem)] space-y-3 overflow-y-auto pr-0.5">
            <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
              <VideoPreviewPanel
                aspect={isGameplay ? "9:16" : aspect}
                durationSeconds={durationSeconds}
                exampleKey={
                  isGameplay
                    ? "gameplay"
                    : videoType === "full_ai"
                      ? "faceless-full-ai"
                      : videoType === "stock"
                        ? "faceless-stock"
                        : "faceless-moving"
                }
              />
            </div>
            <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
              <div className="border-b border-cv-border px-3 py-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">
                  Output
                </h3>
              </div>
              <dl className="px-3 py-1.5">
                {(() => {
                  const resLabel = isGameplay
                    ? "1080×1920"
                    : aspect === "16:9"
                      ? "1920×1080"
                      : aspect === "1:1"
                        ? "1080×1080"
                        : "1080×1920";
                  const rows: { label: string; value: string }[] = [
                    { label: "Resolution", value: resLabel },
                    { label: "Length", value: `${durationSeconds}s` },
                    {
                      label: "Voice",
                      value: voice === null ? "No voiceover" : voice?.name ?? selectedVoiceName,
                    },
                    { label: "Captions", value: caption?.label ?? "Off" },
                  ];
                  return rows.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-baseline justify-between gap-3 py-1"
                    >
                      <dt className="min-w-0 truncate text-xs text-cv-text-secondary">
                        {row.label}
                      </dt>
                      <dd className="min-w-0 shrink-0 truncate text-xs tabular-nums text-cv-text-primary">
                        {row.value}
                      </dd>
                    </div>
                  ));
                })()}
              </dl>
            </div>
            <div className="overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
              <div className="flex items-baseline justify-between border-b border-cv-border px-3 py-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">
                  Cost estimate
                </h3>
                <span className="text-[11px] tabular-nums text-cv-text-tertiary">
                  {durationSeconds}s · {isGameplay ? "9:16" : aspect}
                </span>
              </div>
              <dl className="px-3 py-1.5">
                {creditEstimate.lines.map((line) => (
                  <div
                    key={line.key}
                    className="flex items-baseline justify-between gap-3 py-1"
                  >
                    <dt className="min-w-0 truncate text-xs text-cv-text-secondary" title={line.detail}>
                      {line.label}
                    </dt>
                    <dd className="shrink-0 text-xs tabular-nums text-cv-text-secondary">
                      {line.credits}
                    </dd>
                  </div>
                ))}
                <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-cv-border py-2">
                  <dt className="text-xs font-semibold text-cv-text-primary">Total</dt>
                  <dd className="shrink-0 text-sm font-semibold tabular-nums text-cv-gold-bright">
                    {creditEstimate.total}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </aside>
        </div>
      </div>

      <PickerModal
        open={picker === "voice"}
        onClose={() => {
          setVoicePreviewError(null);
          setPicker(null);
        }}
        size="wide"
        title="Narrator voice"
        description="Search ElevenLabs voices, preview with one tap, and lock in the one that fits your hook."
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="space-y-2.5 border-b border-cv-border/70 bg-cv-bg-surface/40 pb-3">
            <label className="flex items-center gap-2 rounded-lg border border-cv-border bg-cv-bg-elevated/50 px-3 py-2">
              <Search className="h-4 w-4 text-cv-text-tertiary" aria-hidden />
              <input
                value={voiceSearch}
                onChange={(e) => setVoiceSearch(e.target.value)}
                placeholder="Search by name, accent, or vibe"
                className="w-full bg-transparent text-sm text-cv-text-primary outline-none placeholder:text-cv-text-tertiary"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "mine", "premade"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setVoiceTypeFilter(option)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                    voiceTypeFilter === option
                      ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                      : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                  )}
                >
                  {option === "all" ? "All voices" : option === "mine" ? "My voices" : "Premade"}
                </button>
              ))}
              {availableGenders.length > 0 ? (
                <>
                  <span className="mx-0.5 h-4 w-px bg-cv-border" aria-hidden />
                  {["all", ...availableGenders].map((gender) => (
                    <button
                      key={`gender-${gender}`}
                      type="button"
                      onClick={() => setVoiceGenderFilter(gender)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                        voiceGenderFilter === gender
                          ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                          : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                      )}
                    >
                      {gender === "all" ? "Any gender" : gender}
                    </button>
                  ))}
                </>
              ) : null}
              <button
                type="button"
                onClick={() => setMoreVoiceFiltersOpen((open) => !open)}
                className="ml-auto inline-flex items-center gap-1 rounded-full border border-cv-border bg-cv-bg-elevated/50 px-3 py-1.5 text-xs font-medium text-cv-text-secondary transition hover:border-cv-border-strong hover:text-cv-text-primary"
                aria-expanded={moreVoiceFiltersOpen}
              >
                More filters
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition",
                    moreVoiceFiltersOpen ? "rotate-180" : "",
                  )}
                  aria-hidden
                />
              </button>
            </div>
            {moreVoiceFiltersOpen ? (
              <div className="space-y-2 rounded-xl border border-cv-border/60 bg-cv-bg-deep/40 p-2.5">
                {availableCategories.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    <span className="self-center text-[11px] font-semibold uppercase tracking-wider text-cv-text-tertiary">
                      Category
                    </span>
                    {["all", ...availableCategories].map((category) => (
                      <button
                        key={`cat-${category}`}
                        type="button"
                        onClick={() => setVoiceCategoryFilter(category)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                          voiceCategoryFilter === category
                            ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                            : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                        )}
                      >
                        {category === "all" ? "Any" : category}
                      </button>
                    ))}
                  </div>
                ) : null}
                {availableAccents.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    <span className="self-center text-[11px] font-semibold uppercase tracking-wider text-cv-text-tertiary">
                      Accent
                    </span>
                    {["all", ...availableAccents].map((accent) => (
                      <button
                        key={`accent-${accent}`}
                        type="button"
                        onClick={() => setVoiceAccentFilter(accent)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                          voiceAccentFilter === accent
                            ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                            : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                        )}
                      >
                        {accent === "all" ? "Any" : accent}
                      </button>
                    ))}
                  </div>
                ) : null}
                {availableAges.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    <span className="self-center text-[11px] font-semibold uppercase tracking-wider text-cv-text-tertiary">
                      Age
                    </span>
                    {["all", ...availableAges].map((age) => (
                      <button
                        key={`age-${age}`}
                        type="button"
                        onClick={() => setVoiceAgeFilter(age)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                          voiceAgeFilter === age
                            ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                            : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                        )}
                      >
                        {age === "all" ? "Any" : age}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto pr-1 pt-3">
            {recentVoices.length > 0 ? (
              <div className="mb-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Star className="h-3.5 w-3.5 text-cv-gold-bright" aria-hidden />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-cv-text-tertiary">
                    Recently used
                  </span>
                </div>
                <ul className="space-y-2">
                  {recentVoices.map((v) => {
                    const selected = selectedVoiceId === v.voiceId;
                    const loading = voicePreviewLoadingId === v.voiceId;
                    const isPlaying = activeVoiceId === v.voiceId;
                    return (
                      <li key={`recent-${v.voiceId}`} className={voiceRowClass(selected)}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedVoiceId(v.voiceId);
                            setSelectedVoiceName(v.name);
                            rememberVoiceId(v.voiceId);
                            setVoicePreviewError(null);
                            setPicker(null);
                          }}
                          className="flex min-w-0 flex-1 flex-col gap-1 rounded-lg py-0.5 text-left transition hover:opacity-95"
                        >
                          <span className="text-sm font-semibold text-cv-text-primary">{v.name}</span>
                          <span className="text-[11px] font-medium uppercase tracking-wide text-cv-text-tertiary">
                            {(v.labels.gender ?? "voice").trim() || "voice"}
                            {v.labels.accent ? ` · ${v.labels.accent}` : ""}
                          </span>
                        </button>
                        <VoicePreviewButton
                          isPlaying={isPlaying}
                          loading={loading}
                          disabled={Boolean(
                            voicePreviewLoadingId && voicePreviewLoadingId !== v.voiceId,
                          )}
                          ariaLabel={`${isPlaying ? "Pause" : "Play"} preview: ${v.name}`}
                          onClick={() => {
                            void toggleVoicePreview(v);
                          }}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <ul className="space-y-2 sm:space-y-2.5">
              {isVoiceOptionsLoading && filteredVoiceOptions.length === 0 ? (
                <li className="flex items-center gap-3 rounded-lg border border-cv-border bg-cv-bg-elevated/40 px-3 py-3 text-sm text-cv-text-secondary">
                  <Loader2 className="h-4 w-4 animate-spin text-cv-gold-bright" aria-hidden />
                  Loading voices from ElevenLabs…
                </li>
              ) : null}
              {!isVoiceOptionsLoading && filteredVoiceOptions.length === 0 ? (
                <li className="rounded-lg border border-cv-border bg-cv-bg-elevated/40 px-3 py-3 text-sm text-cv-text-secondary">
                  No voices match the current filters.
                </li>
              ) : null}
              {filteredVoiceOptions.map((v) => {
                const selected = selectedVoiceId === v.voiceId;
                const loading = voicePreviewLoadingId === v.voiceId;
                const isPlaying = activeVoiceId === v.voiceId;
                const gender = v.labels.gender ?? "Unknown";
                const accent = v.labels.accent ?? "";
                return (
                  <li key={v.voiceId} className={voiceRowClass(selected)}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVoiceId(v.voiceId);
                        setSelectedVoiceName(v.name);
                        rememberVoiceId(v.voiceId);
                        setVoicePreviewError(null);
                      }}
                      className="flex min-w-0 flex-1 flex-col gap-1 rounded-lg py-0.5 text-left transition hover:opacity-95"
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-cv-text-primary">
                        {v.name}
                        {isPlaying ? (
                          <PlayingBars label="Playing preview" />
                        ) : null}
                      </span>
                      <span className="text-[11px] font-medium uppercase tracking-wide text-cv-text-tertiary">
                        {gender}
                        {accent ? ` · ${accent}` : ""}
                      </span>
                      <span className="text-xs leading-relaxed text-cv-text-secondary">
                        {v.description ?? "No description from ElevenLabs."}
                      </span>
                      <span className="mt-1 text-[11px] tabular-nums text-cv-text-tertiary">
                        {v.category ?? "uncategorized"} · {v.previewUrl ? "native preview" : "generated preview"}
                      </span>
                    </button>
                    <VoicePreviewButton
                      isPlaying={isPlaying}
                      loading={loading}
                      disabled={Boolean(
                        voicePreviewLoadingId && voicePreviewLoadingId !== v.voiceId,
                      )}
                      ariaLabel={`${isPlaying ? "Pause" : "Play"} preview: ${v.name}`}
                      onClick={() => {
                        void toggleVoicePreview(v);
                      }}
                      selectedBadge={selected}
                    />
                  </li>
                );
              })}
            </ul>
          </div>

          {voicePreviewError ? (
            <p className="mt-2 text-xs text-cv-text-secondary" role="alert">
              {voicePreviewError}
            </p>
          ) : null}

          <div className="sticky bottom-0 -mx-3 mt-3 flex items-center justify-between gap-3 border-t border-cv-border/70 bg-cv-bg-surface/95 px-3 pb-1 pt-3 backdrop-blur sm:-mx-4 sm:px-4">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-cv-text-tertiary">
                Selected voice
              </p>
              <p className="truncate text-sm font-semibold text-cv-text-primary">
                {voice?.name ?? selectedVoiceName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (selectedVoiceId) {
                  rememberVoiceId(selectedVoiceId);
                }
                setPicker(null);
              }}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-cv-accent px-4 text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
            >
              Use selection
            </button>
          </div>
        </div>
      </PickerModal>

      <PickerModal
        open={picker === "music"}
        onClose={() => {
          stopMusicPreview();
          setPicker(null);
        }}
        size="wide"
        title="Background music"
        description="Tracks tuned for short-form. Preview the real MP3 before adding it to the render."
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="space-y-2.5 border-b border-cv-border/70 bg-cv-bg-surface/40 pb-3">
            <label className="flex items-center gap-2 rounded-lg border border-cv-border bg-cv-bg-elevated/50 px-3 py-2">
              <Search className="h-4 w-4 text-cv-text-tertiary" aria-hidden />
              <input
                value={musicSearch}
                onChange={(e) => setMusicSearch(e.target.value)}
                placeholder="Search by title, mood, BPM, or vibe"
                className="w-full bg-transparent text-sm text-cv-text-primary outline-none placeholder:text-cv-text-tertiary"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMusicMoodFilter("all")}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                  musicMoodFilter === "all"
                    ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                    : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                )}
              >
                All moods
              </button>
              {availableMusicMoods.map((mood) => (
                <button
                  key={mood}
                  type="button"
                  onClick={() => setMusicMoodFilter(mood)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                    musicMoodFilter === mood
                      ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                      : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                  )}
                >
                  {mood}
                </button>
              ))}
            </div>
            <div className="rounded-xl border border-cv-border/70 bg-cv-bg-deep/45 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-cv-text-primary">
                    Music volume
                  </p>
                  <p className="mt-0.5 text-[11px] text-cv-text-tertiary">
                    Mixed under voiceover and looped through the full render.
                  </p>
                </div>
                <span className="text-xs font-semibold tabular-nums text-cv-gold-bright">
                  {Math.round(musicSettings.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={5}
                value={Math.round(musicSettings.volume * 100)}
                onChange={(e) =>
                  setMusicSettings({
                    volume: Number(e.target.value) / 100,
                  })
                }
                className="mt-3 w-full accent-cv-gold"
              />
            </div>
            {musicPreviewError ? (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-100">
                {musicPreviewError}
              </p>
            ) : null}
          </div>

          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto pr-1 pt-3">
            <ul className="space-y-2 sm:space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMusicId(null);
                    stopMusicPreview();
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition sm:p-3.5",
                    musicId === null
                      ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                      : "border-cv-border bg-cv-bg-elevated/50 hover:border-cv-border-strong hover:bg-cv-bg-elevated",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep/60 text-cv-text-tertiary">
                      <Music className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-cv-text-primary">
                        No background music
                      </span>
                      <span className="text-xs text-cv-text-tertiary">
                        Voice only — ducks out cleanly under captions.
                      </span>
                    </span>
                  </span>
                  {musicId === null ? (
                    <span className="text-[11px] font-medium text-cv-gold-bright">Selected</span>
                  ) : null}
                </button>
              </li>

              {filteredMusicTracks.length === 0 ? (
                <li className="rounded-lg border border-cv-border bg-cv-bg-elevated/40 px-3 py-3 text-sm text-cv-text-secondary">
                  No tracks match the current filters.
                </li>
              ) : null}

              {filteredMusicTracks.map((track) => {
                const selected = musicId === track.id;
                const isPlaying = activeMusicId === track.id;
                const isLoading = musicPreviewLoadingId === track.id;
                return (
                  <li
                    key={track.id}
                    className={cn(
                      "flex w-full items-stretch gap-2 rounded-xl border p-3 text-left transition sm:gap-3 sm:p-3.5",
                      selected
                        ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                        : "border-cv-border bg-cv-bg-elevated/50 hover:border-cv-border-strong hover:bg-cv-bg-elevated",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setMusicId(track.id)}
                      className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-lg py-0.5 text-left transition hover:opacity-95"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-cv-text-primary">
                          {track.title}
                        </span>
                        {isPlaying ? <PlayingBars label="Playing music preview" /> : null}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-cv-text-tertiary">
                        <span className="rounded-full border border-cv-border bg-cv-bg-deep/60 px-2 py-0.5 text-cv-text-secondary">
                          {track.mood}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-cv-border bg-cv-bg-deep/60 px-2 py-0.5 tabular-nums">
                          <Gauge className="h-3 w-3" aria-hidden />
                          {track.bpm} BPM
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-cv-border bg-cv-bg-deep/60 px-2 py-0.5">
                          <AudioWaveform className="h-3 w-3" aria-hidden />
                          {INTENSITY_LABEL[track.intensity]}
                        </span>
                        <span className="tabular-nums">{track.durationSeconds}s</span>
                      </span>
                      <span className="text-xs leading-relaxed text-cv-text-secondary">
                        {track.description}
                      </span>
                      {track.tags.length > 0 ? (
                        <span className="text-[11px] text-cv-text-tertiary">
                          {track.tags.slice(0, 4).map((t) => `#${t}`).join(" ")}
                        </span>
                      ) : null}
                    </button>
                    <div className="flex shrink-0 flex-col items-center justify-center gap-1 border-l border-cv-border/60 pl-2 sm:pl-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          void toggleMusicPreview(track);
                        }}
                        aria-label={`${isPlaying ? "Pause" : "Play"} preview: ${track.title}`}
                        disabled={Boolean(musicPreviewLoadingId && !isLoading)}
                        className="inline-flex h-11 w-11 touch-manipulation items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep/70 text-cv-gold-bright transition hover:border-cv-border-strong hover:bg-cv-bg-elevated"
                      >
                        {isLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                        ) : isPlaying ? (
                          <Pause className="h-4 w-4" aria-hidden />
                        ) : (
                          <Play className="h-4 w-4 translate-x-px" aria-hidden fill="currentColor" />
                        )}
                      </button>
                      {selected ? (
                        <span className="shrink-0 text-[11px] font-medium text-cv-gold-bright">
                          Selected
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="sticky bottom-0 -mx-3 mt-3 flex items-center justify-between gap-3 border-t border-cv-border/70 bg-cv-bg-surface/95 px-3 pb-1 pt-3 backdrop-blur sm:-mx-4 sm:px-4">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-cv-text-tertiary">
                Selected
              </p>
              <p className="truncate text-sm font-semibold text-cv-text-primary">
                {selectedMusicTrack
                  ? `${selectedMusicTrack.title} · ${selectedMusicTrack.mood}`
                  : "No background music"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                stopMusicPreview();
                setPicker(null);
              }}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-cv-accent px-4 text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
            >
              Use this track
            </button>
          </div>
        </div>
      </PickerModal>

      <PickerModal
        open={picker === "caption"}
        onClose={() => setPicker(null)}
        size="wide"
        title="Captions"
        description="Choose a caption preset, then tune placement and colors for the final render."
      >
        <div className="flex h-full min-h-0 flex-col gap-4">
          <div className="grid gap-3 rounded-2xl border border-cv-border/70 bg-cv-bg-surface/45 p-3 sm:grid-cols-3">
            <div>
              <p className="mb-2 text-xs font-semibold text-cv-text-primary">
                Placement
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CAPTION_PLACEMENTS.map((placement) => (
                  <button
                    key={placement.id}
                    type="button"
                    onClick={() =>
                      setCaptionSettings((prev) => ({
                        ...prev,
                        placement: placement.id,
                      }))
                    }
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition",
                      captionSettings.placement === placement.id
                        ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                        : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                    )}
                  >
                    {placement.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-cv-text-primary">
                Caption color
              </p>
              <div className="flex flex-wrap gap-2">
                {CAPTION_TEXT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Use caption color ${color}`}
                    onClick={() =>
                      setCaptionSettings((prev) => ({
                        ...prev,
                        textColor: color,
                      }))
                    }
                    className={cn(
                      "h-8 w-8 rounded-full border-2 transition",
                      captionSettings.textColor === color
                        ? "border-cv-gold-bright ring-2 ring-cv-gold/30"
                        : "border-cv-border hover:border-cv-border-strong",
                    )}
                    style={{ backgroundColor: color }}
                  />
                ))}
                <input
                  type="color"
                  value={captionSettings.textColor}
                  onChange={(e) =>
                    setCaptionSettings((prev) => ({
                      ...prev,
                      textColor: e.target.value,
                    }))
                  }
                  className="h-11 w-11 cursor-pointer rounded border border-cv-border bg-cv-bg-deep"
                  aria-label="Pick custom caption color"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-cv-text-primary">
                Background
              </p>
              <div className="flex flex-wrap gap-2">
                {CAPTION_BACKGROUND_COLORS.map((color) => {
                  const transparent = color === "transparent";
                  return (
                    <button
                      key={color}
                      type="button"
                      aria-label={
                        transparent ? "Use transparent caption background" : `Use ${color} background`
                      }
                      onClick={() =>
                        setCaptionSettings((prev) => ({
                          ...prev,
                          backgroundColor: color,
                        }))
                      }
                      className={cn(
                        "h-8 min-w-8 rounded-full border-2 px-2 text-[10px] font-semibold transition",
                        captionSettings.backgroundColor === color
                          ? "border-cv-gold-bright ring-2 ring-cv-gold/30"
                          : "border-cv-border hover:border-cv-border-strong",
                        transparent ? "bg-cv-bg-deep text-cv-text-tertiary" : "",
                      )}
                      style={transparent ? undefined : { backgroundColor: color }}
                    >
                      {transparent ? "None" : ""}
                    </button>
                  );
                })}
                <input
                  type="color"
                  value={
                    captionSettings.backgroundColor === "transparent"
                      ? "#000000"
                      : captionSettings.backgroundColor
                  }
                  onChange={(e) =>
                    setCaptionSettings((prev) => ({
                      ...prev,
                      backgroundColor: e.target.value,
                    }))
                  }
                  className="h-11 w-11 cursor-pointer rounded border border-cv-border bg-cv-bg-deep"
                  aria-label="Pick custom caption background"
                />
              </div>
            </div>
          </div>

          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto pr-1">
            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {CAPTION_OPTIONS.map((c) => {
                const selected = captionId === c.id;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setCaptionId(c.id)}
                      className={cn(
                        "flex w-full flex-col gap-2.5 overflow-hidden rounded-xl border bg-cv-bg-elevated/40 p-2.5 text-left transition",
                        selected
                          ? "border-cv-border-strong ring-1 ring-cv-gold-bright/50"
                          : "border-cv-border hover:border-cv-border-strong",
                      )}
                    >
                      <CaptionPreview style={c} settings={captionSettings} />
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-cv-text-primary">
                            {c.label}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-cv-text-tertiary">
                            {c.description}
                          </p>
                        </div>
                        {selected ? (
                          <span className="shrink-0 rounded-md border border-cv-gold-bright/50 bg-cv-gold-subtle px-2 py-0.5 text-[10px] font-semibold text-cv-gold-bright">
                            Selected
                          </span>
                        ) : null}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="sticky bottom-0 -mx-3 flex items-center justify-between gap-3 border-t border-cv-border/70 bg-cv-bg-surface/95 px-3 pb-1 pt-3 backdrop-blur sm:-mx-4 sm:px-4">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-cv-text-tertiary">
                Selected captions
              </p>
              <p className="truncate text-sm font-semibold text-cv-text-primary">
                {caption?.label} · {captionSettings.placement}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicker(null)}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-cv-accent px-4 text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
            >
              Use captions
            </button>
          </div>
        </div>
      </PickerModal>

      <PickerModal
        open={picker === "advanced"}
        onClose={() => setPicker(null)}
        size="wide"
        title="Visual motion"
        description={
          videoType === "moving"
            ? "Tune scene transitions and still-image movement for the final edit."
            : "Choose the scene transition for generated AI video clips."
        }
      >
        <div className="flex h-full min-h-0 flex-col gap-4">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-cv-text-primary">
                Scene transition
              </p>
              <span className="text-[11px] text-cv-text-tertiary">
                Applied between scenes
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {TRANSITION_PRESETS.filter((preset) => preset.id !== "off").map((preset) => (
                <OptionCard
                  key={preset.id}
                  selected={transitionPreset === preset.id}
                  onSelect={() => setTransitionPreset(preset.id)}
                  media={
                    <MediaThumb
                      video={`/dashboard/transitions/${preset.id}.mp4`}
                      alt={`${preset.label} transition example`}
                      kind="video"
                    />
                  }
                  title={preset.label}
                />
              ))}
            </div>
          </div>

          {videoType === "moving" ? (
            <div className="border-t border-cv-border pt-4">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-cv-text-primary">
                  Image transform
                </p>
                <span className="text-[11px] text-cv-text-tertiary">
                  Moving AI only
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {TRANSFORM_PRESETS.map((preset) => (
                  <OptionCard
                    key={preset.id}
                    selected={transformPreset === preset.id}
                    onSelect={() => setTransformPreset(preset.id)}
                    media={
                      <MediaThumb
                        video={`/dashboard/transforms/${preset.id}.mp4`}
                        alt={`${preset.label} motion example`}
                        kind="video"
                      />
                    }
                    title={preset.label}
                  />
                ))}
              </div>
            </div>
          ) : null}

          <div className="sticky bottom-0 -mx-3 mt-auto flex items-center justify-between gap-3 border-t border-cv-border/70 bg-cv-bg-surface/95 px-3 pb-1 pt-3 backdrop-blur sm:-mx-4 sm:px-4">
            <div className="min-w-0">
              <p className="text-[11px] text-cv-text-tertiary">
                Selected motion
              </p>
              <p className="truncate text-sm font-semibold text-cv-text-primary">
                {TRANSITION_PRESETS.find((preset) => preset.id === transitionPreset)?.label}
                {videoType === "moving" ? (
                  <span className="text-cv-text-tertiary">
                    {" "}
                    · {TRANSFORM_PRESETS.find((preset) => preset.id === transformPreset)?.label}
                  </span>
                ) : null}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicker(null)}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-cv-accent px-4 text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
            >
              Use motion
            </button>
          </div>
        </div>
      </PickerModal>

      {/* Preview slide-over ("slider") — the preview is a low-priority sample, so it lives here on every breakpoint rather than taking a persistent rail. Opened from the "Preview" button in the Create tabs row. */}
      {previewOpen ? (
      <div className="fixed inset-0 z-[80]">
        <div
          className="absolute inset-0 bg-cv-bg-deep/70 backdrop-blur-[3px] transition-opacity duration-300"
          onClick={closePreview}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Video preview"
          className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col border-l border-cv-border-strong/60 bg-cv-bg-surface shadow-[-16px_0_32px_-20px_rgba(0,0,0,0.85)] transition-transform duration-300 ease-out"
        >
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-cv-border px-4 sm:px-5">
            <h2 className="text-sm font-semibold text-cv-text-primary">Preview</h2>
            <button
              ref={previewCloseButtonRef}
              type="button"
              onClick={closePreview}
              aria-label="Close preview"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep/60 text-cv-text-secondary transition hover:border-cv-border-strong hover:text-cv-gold-bright active:scale-95"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </header>
          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto">
            <VideoPreviewPanel
              aspect={isGameplay ? "9:16" : aspect}
              durationSeconds={durationSeconds}
              exampleKey={
                isGameplay
                  ? "gameplay"
                  : videoType === "full_ai"
                    ? "faceless-full-ai"
                    : videoType === "stock"
                      ? "faceless-stock"
                      : "faceless-moving"
              }
            />
          </div>
        </aside>
      </div>
      ) : null}
    </>
  );
}

/**
 * Renders a tiny preview of the caption style using the same CSS bag that
 * the Remotion <Caption /> reads. Gives the picker an accurate "this is what
 * you'll get" feel.
 */
function CaptionPreview({
  style,
  settings,
}: {
  style: import("@/lib/captions/styles").CaptionStyle;
  settings?: CaptionSettings;
}): React.ReactElement {
  const r = applyCaptionSettings(style.render, settings ?? DEFAULT_CAPTION_SETTINGS);
  const stroke =
    r.strokeColor && r.strokeWidth > 0
      ? {
          WebkitTextStroke: `${Math.max(1, r.strokeWidth / 6)}px ${r.strokeColor}`,
          paintOrder: "stroke fill" as const,
        }
      : {};
  return (
    <div
      className="relative flex h-20 w-full items-center justify-center overflow-hidden rounded-lg"
      style={{ background: style.preview.background }}
    >
      <span
        style={{
          fontFamily: r.fontFamily,
          fontWeight: r.fontWeight,
          fontSize: 18,
          color: r.color,
          letterSpacing: `${r.letterSpacing}em`,
          textTransform: r.textTransform,
          textShadow: r.textShadow ?? undefined,
          background: r.background ?? undefined,
          padding: r.background ? "4px 10px" : undefined,
          borderRadius: r.background ? 6 : undefined,
          ...stroke,
        }}
      >
        {style.preview.sample}
      </span>
    </div>
  );
}

function GameplayClipPreview({
  clipId,
  previewClassName = "aspect-[9/16]",
}: {
  clipId: string;
  previewClassName?: string;
}): React.ReactElement {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.currentTime = 0;
    video.muted = true;
    void video.play().catch(() => undefined);

    const onTimeUpdate = () => {
      if (video.currentTime >= 5) {
        video.currentTime = 0;
        void video.play().catch(() => undefined);
      }
    };

    video.addEventListener("timeupdate", onTimeUpdate);
    return () => {
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.pause();
    };
  }, [clipId]);

  return (
    <span
      className={cn(
        "relative block w-full overflow-hidden rounded-lg border border-cv-border bg-black",
        previewClassName,
      )}
    >
      <video
        key={clipId}
        ref={videoRef}
        src={buildGameplayPreviewPath(clipId)}
        className="h-full w-full object-cover"
        muted
        playsInline
        preload="metadata"
        aria-hidden
      />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />
    </span>
  );
}
