"use client";

import { cn } from "@/lib/utils";
import {
  ASPECT_RATIOS,
  CAPTION_OPTIONS,
  DURATION_OPTIONS,
  estimateCredits,
  getMusicTrackById,
  IMAGE_QUALITY_OPTIONS,
  type ImageQualityId,
  MUSIC_LIBRARY,
  MUSIC_MOODS,
  MUSIC_NONE_ID,
  type AspectRatioId,
  type DurationSecondsId,
  type MusicIntensity,
  type MusicMood,
  type MusicTrack,
  type VideoTypeId,
  VIDEO_STYLES,
  VIDEO_TYPES,
  VOICE_OPTIONS,
} from "./constants";
import { requestFacelessVideoGeneration } from "@/app/dashboard/create/faceless/actions";
import { PickerModal } from "./PickerModal";
import { VideoPreviewPanel } from "./VideoPreviewPanel";
import {
  AudioWaveform,
  Captions,
  Check,
  ChevronDown,
  Clock,
  Gauge,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  RectangleHorizontal,
  Search,
  Smartphone,
  Square,
  Star,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useTransition } from "react";

const aspectIcons = {
  "9:16": Smartphone,
  "16:9": RectangleHorizontal,
  "1:1": Square,
} as const;

type PickerKind = "voice" | "music" | "caption";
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

type MusicPreviewState = {
  context: AudioContext;
  gain: GainNode;
  oscillators: OscillatorNode[];
  intervalId: number | null;
  timeoutId: number;
};

const MOOD_FREQUENCIES: Record<MusicMood, number[]> = {
  Cinematic: [220, 329.63, 440],
  Lofi: [196, 246.94, 293.66],
  Hype: [293.66, 369.99, 440, 523.25],
  Inspirational: [261.63, 329.63, 392],
  Dramatic: [164.81, 246.94, 329.63],
  Corporate: [261.63, 311.13, 392],
  Trending: [277.18, 349.23, 415.3],
  Cozy: [174.61, 220, 261.63],
  Action: [196, 261.63, 329.63, 392],
  Quirky: [261.63, 392, 523.25],
  Suspense: [146.83, 174.61, 220],
};

const INTENSITY_GAIN: Record<MusicIntensity, number> = {
  low: 0.04,
  mid: 0.07,
  high: 0.1,
};

const INTENSITY_LABEL: Record<MusicIntensity, string> = {
  low: "Soft",
  mid: "Steady",
  high: "Driving",
};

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
        className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep/70 text-cv-gold-bright transition hover:border-cv-border-strong hover:bg-cv-bg-elevated disabled:pointer-events-none disabled:opacity-40"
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

function FormSection({
  title,
  description,
  descriptionId,
  children,
}: {
  title: string;
  description?: string;
  descriptionId?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface/70 p-5 sm:p-6">
      <div className="mb-4">
        <h2 className="text-sm font-semibold tracking-tight text-cv-text-primary">{title}</h2>
        {description ? (
          <p
            id={descriptionId}
            className="mt-1 text-xs leading-relaxed text-cv-text-tertiary"
          >
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function FacelessVideoForm(): React.ReactElement {
  const briefFieldId = useId();
  const briefHintId = useId();
  const scriptToggleId = useId();
  const [scriptMode, setScriptMode] = useState(false);
  const [brief, setBrief] = useState("");
  const [videoType, setVideoType] = useState<VideoTypeId>("moving");
  const [imageQuality, setImageQuality] = useState<ImageQualityId>("low");
  const [styleId, setStyleId] = useState<string | null>(VIDEO_STYLES[0] ?? null);
  const [aspect, setAspect] = useState<AspectRatioId>("9:16");
  const [durationSeconds, setDurationSeconds] = useState<DurationSecondsId>(60);
  const [selectedVoiceId, setSelectedVoiceId] = useState(
    VOICE_OPTIONS[0]?.elevenLabsVoiceId ?? "",
  );
  const [selectedVoiceName, setSelectedVoiceName] = useState(VOICE_OPTIONS[0]?.label ?? "Voice");
  const [musicId, setMusicId] = useState<string | null>(null);
  const [captionId, setCaptionId] = useState<string>(
    CAPTION_OPTIONS.find((c) => c.id === "tiktok")?.id ?? CAPTION_OPTIONS[0].id,
  );
  const [picker, setPicker] = useState<PickerKind | null>(null);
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
  const voicePreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  /** Cached preview blob URLs keyed by ElevenLabs voice id (do not revoke until unmount or replace). */
  const voicePreviewCacheRef = useRef<Map<string, string>>(new Map());
  const voiceFetchAbortRef = useRef<AbortController | null>(null);
  const musicPreviewRef = useRef<MusicPreviewState | null>(null);

  useEffect(() => {
    setRecentVoiceIds(loadRecentVoiceIds());
  }, []);

  useEffect(() => {
    const previewCache = voicePreviewCacheRef.current;
    const previewAudio = voicePreviewAudioRef.current;

    return () => {
      voiceFetchAbortRef.current?.abort();
      for (const url of previewCache.values()) {
        URL.revokeObjectURL(url);
      }
      previewCache.clear();
      previewAudio?.pause();
      const current = musicPreviewRef.current;
      if (current) {
        if (current.intervalId !== null) {
          window.clearInterval(current.intervalId);
        }
        for (const osc of current.oscillators) {
          try {
            osc.stop();
          } catch {}
        }
        current.context.close().catch(() => undefined);
      }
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
        if (!selectedVoiceId && nextVoices[0]) {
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
    const current = musicPreviewRef.current;
    if (!current) {
      setActiveMusicId(null);
      return;
    }
    window.clearTimeout(current.timeoutId);
    if (current.intervalId !== null) {
      window.clearInterval(current.intervalId);
    }
    try {
      current.gain.gain.cancelScheduledValues(current.context.currentTime);
      current.gain.gain.linearRampToValueAtTime(
        0,
        current.context.currentTime + 0.12,
      );
    } catch {}
    for (const osc of current.oscillators) {
      try {
        osc.stop(current.context.currentTime + 0.15);
      } catch {}
    }
    const ctx = current.context;
    window.setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, 200);
    musicPreviewRef.current = null;
    setActiveMusicId(null);
  }

  /**
   * Synthesizes a small mood- and BPM-aware preview tone for the picker. When a
   * real track is uploaded later, replace this with an HTMLAudioElement that
   * streams the resolved R2 URL — the picker UX stays identical.
   */
  async function toggleMusicPreview(track: MusicTrack | null): Promise<void> {
    if (!track) {
      stopMusicPreview();
      return;
    }
    if (activeMusicId === track.id) {
      stopMusicPreview();
      return;
    }
    stopMusicPreview();
    const AudioCtor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) {
      return;
    }

    const context = new AudioCtor();
    const targetGain = INTENSITY_GAIN[track.intensity] ?? 0.06;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(targetGain, context.currentTime + 0.18);
    gain.connect(context.destination);

    const freqs = MOOD_FREQUENCIES[track.mood];
    const oscillators = freqs.map((frequency, index) => {
      const osc = context.createOscillator();
      osc.type =
        index === 0 ? "sine" : index === 1 ? "triangle" : index === 2 ? "sawtooth" : "square";
      osc.frequency.value = frequency;
      osc.connect(gain);
      osc.start();
      return osc;
    });

    // Pulse the gain at the track's BPM so previews feel rhythmic.
    const beatMs = Math.max(180, Math.round(60000 / Math.max(40, track.bpm)));
    let downbeat = true;
    const intervalId = window.setInterval(() => {
      const now = context.currentTime;
      const peak = downbeat ? targetGain : targetGain * 0.55;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.04);
      gain.gain.linearRampToValueAtTime(targetGain * 0.18, now + beatMs / 1000 - 0.04);
      downbeat = !downbeat;
    }, beatMs);

    const timeoutId = window.setTimeout(() => {
      stopMusicPreview();
    }, 7000);

    musicPreviewRef.current = { context, gain, oscillators, intervalId, timeoutId };
    setActiveMusicId(track.id);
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
  const fallbackVoice = VOICE_OPTIONS.find((v) => v.elevenLabsVoiceId === selectedVoiceId) ?? VOICE_OPTIONS[0];
  const voice =
    voiceOptions.find((v) => v.voiceId === selectedVoiceId) ??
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
      : null);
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
  const selectedImageQuality =
    IMAGE_QUALITY_OPTIONS.find((option) => option.id === imageQuality) ??
    IMAGE_QUALITY_OPTIONS[0];

  const { total, lines } = useMemo(
    () =>
      estimateCredits({
        videoType,
        styleId: videoType === "stock" ? null : styleId,
        aspect,
        durationSeconds,
        voiceCredits: 2,
        musicCredits: selectedMusicTrack?.creditCost ?? 0,
        captionCredits: caption?.credits ?? 0,
        imageQualityCredits:
          videoType === "moving" ? selectedImageQuality?.credits ?? 0 : 0,
        scriptMode,
      }),
    [
      videoType,
      styleId,
      aspect,
      durationSeconds,
      selectedMusicTrack,
      caption,
      selectedImageQuality,
      scriptMode,
    ],
  );

  function onVideoTypeChange(next: VideoTypeId): void {
    setVideoType(next);
    if (next === "stock") {
      setStyleId(null);
    } else if (!styleId) {
      setStyleId(VIDEO_STYLES[0] ?? null);
    }
  }

  const canSubmit = brief.trim().length >= 8;

  function onGenerateVideoClick(): void {
    if (!canSubmit || isGeneratePending) {
      return;
    }
    setGenerateMessage(null);
    startGenerateTransition(() => {
      void (async () => {
        const result = await requestFacelessVideoGeneration({
          prompt: brief,
          videoType,
          durationSeconds,
          aspect,
          scriptMode,
          videoStyle: videoType === "stock" ? null : styleId,
          imageQuality: videoType === "moving" ? imageQuality : null,
          elevenLabsVoiceId: selectedVoiceId,
          musicTrackId: musicId ?? MUSIC_NONE_ID,
          captionStyleId: captionId,
        });
        if (result.ok) {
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
      <div className="flex min-h-0 flex-1 flex-col gap-5 lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(200px,280px)] lg:items-stretch lg:gap-x-8 lg:gap-y-0 xl:grid-cols-[minmax(0,1fr)_minmax(220px,300px)] xl:gap-x-10">
        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden max-lg:flex-1 max-lg:min-h-0 lg:h-full lg:min-h-0">
          <div className="cv-scrollbar-dashboard min-h-0 flex-1 basis-0 space-y-6 overflow-y-auto overflow-x-hidden pr-1 sm:space-y-7">
            <FormSection
              title="Brief"
              description={
                scriptMode
                  ? "Paste a full script for tighter alignment with scenes and pacing."
                  : "Describe the idea—topic, tone, audience, and how long it should feel."
              }
              descriptionId={briefHintId}
            >
              <div className="flex flex-col gap-3.5">
                <label
                  htmlFor={scriptToggleId}
                  className="flex cursor-pointer items-start gap-3.5 rounded-xl border border-cv-border bg-cv-bg-elevated/50 px-3.5 py-3.5 transition hover:border-cv-border-strong has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cv-gold/35 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-cv-bg-surface sm:px-4 sm:py-3.5"
                >
                  <input
                    id={scriptToggleId}
                    type="checkbox"
                    checked={scriptMode}
                    onChange={(e) => setScriptMode(e.target.checked)}
                    className="sr-only"
                  />
                  <span
                    className={cn(
                      "pointer-events-none mt-0.5 flex h-[1.125rem] w-[1.125rem] shrink-0 items-center justify-center rounded border-2 transition sm:mt-1",
                      scriptMode
                        ? "border-cv-gold-bright bg-cv-gold shadow-[0_0_14px_var(--cv-gold-glow)]"
                        : "border-cv-border-strong bg-cv-bg-deep",
                    )}
                    aria-hidden
                  >
                    <Check
                      strokeWidth={3.5}
                      className={cn(
                        "h-2.5 w-2.5 text-cv-bg-deep transition",
                        scriptMode ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </span>
                  <span className="min-w-0 pt-0.5">
                    <span className="block text-sm font-medium leading-snug text-cv-text-primary">
                      This is a full script
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-cv-text-tertiary">
                      Placeholder and timing hints switch to script mode.
                    </span>
                  </span>
                </label>

                <label className="block" htmlFor={briefFieldId}>
                  <span className="sr-only">{scriptMode ? "Script" : "Prompt"}</span>
                  <textarea
                    id={briefFieldId}
                    value={brief}
                    onChange={(e) => setBrief(e.target.value)}
                    rows={9}
                    aria-describedby={briefHintId}
                    placeholder={
                      scriptMode
                        ? "Paste your full script. Use blank lines between beats or scenes when you want a natural pause…"
                        : "Describe your video: hook, main message, tone (e.g. calm, urgent, funny), target viewer, and rough length…"
                    }
                    className="min-h-[220px] w-full resize-y rounded-xl border border-cv-border bg-cv-bg-deep/60 px-4 py-3.5 text-sm leading-relaxed text-cv-text-primary transition placeholder:text-cv-text-tertiary focus:border-cv-border-strong focus:outline-none focus:ring-2 focus:ring-cv-gold/25"
                  />
                </label>
              </div>
            </FormSection>

            <FormSection
              title="Video type"
            description="Choose how visuals are produced. Stock skips creative style to match library footage."
          >
            <fieldset className="grid gap-2 sm:grid-cols-3">
              <legend className="sr-only">Video type</legend>
              {VIDEO_TYPES.map((opt) => {
                const selected = videoType === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={cn(
                      "relative flex cursor-pointer flex-col rounded-xl border p-3.5 transition sm:p-4",
                      selected
                        ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                        : "border-cv-border bg-cv-bg-elevated/40 hover:border-cv-border-strong hover:bg-cv-bg-elevated/70",
                    )}
                  >
                    <input
                      type="radio"
                      name="video-type"
                      value={opt.id}
                      checked={selected}
                      onChange={() => onVideoTypeChange(opt.id)}
                      className="sr-only"
                    />
                    <span className="text-sm font-semibold text-cv-text-primary">{opt.label}</span>
                    <span className="mt-2 text-xs leading-relaxed text-cv-text-tertiary">
                      {opt.description}
                    </span>
                  </label>
                );
              })}
            </fieldset>
            </FormSection>

            {videoType === "moving" ? (
              <FormSection
                title="Video quality"
                description="Choose the image generation model for Moving Image scenes."
              >
                <fieldset className="grid gap-2 sm:grid-cols-3">
                  <legend className="sr-only">Video quality</legend>
                  {IMAGE_QUALITY_OPTIONS.map((option) => {
                    const selected = imageQuality === option.id;
                    return (
                      <label
                        key={option.id}
                        className={cn(
                          "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition sm:p-4",
                          selected
                            ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                            : "border-cv-border bg-cv-bg-elevated/40 hover:border-cv-border-strong hover:bg-cv-bg-elevated/70",
                        )}
                      >
                        <input
                          type="radio"
                          name="image-quality"
                          value={option.id}
                          checked={selected}
                          onChange={() => setImageQuality(option.id)}
                          className="sr-only"
                        />
                        <span
                          className={cn(
                            "pointer-events-none mt-0.5 flex h-[1.125rem] w-[1.125rem] shrink-0 items-center justify-center rounded border-2 transition sm:mt-1",
                            selected
                              ? "border-cv-gold-bright bg-cv-gold shadow-[0_0_14px_var(--cv-gold-glow)]"
                              : "border-cv-border-strong bg-cv-bg-deep",
                          )}
                          aria-hidden
                        >
                          <Check
                            strokeWidth={3.5}
                            className={cn(
                              "h-2.5 w-2.5 text-cv-bg-deep transition",
                              selected ? "opacity-100" : "opacity-0",
                            )}
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-cv-text-primary">
                            {option.label}
                          </span>
                          <span className="mt-1 block text-[11px] font-medium uppercase tracking-wide text-cv-text-tertiary">
                            {option.modelLabel}
                          </span>
                          <span className="mt-1.5 block text-xs leading-relaxed text-cv-text-tertiary">
                            {option.description}
                          </span>
                          {option.credits > 0 ? (
                            <span className="mt-2 inline-flex rounded-md border border-cv-border bg-cv-bg-deep/60 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-cv-text-secondary">
                              +{option.credits}
                            </span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              </FormSection>
            ) : null}

            <FormSection
              title="Aspect ratio"
            description="Framing for export. Preview on the right updates to match."
          >
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {ASPECT_RATIOS.map((r) => {
                const Icon = aspectIcons[r.id];
                const selected = aspect === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setAspect(r.id)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-xl border px-2 py-3 text-center transition sm:px-3 sm:py-4",
                      selected
                        ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                        : "border-cv-border bg-cv-bg-elevated/40 hover:border-cv-border-strong",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-5 w-5 sm:h-6 sm:w-6",
                        selected ? "text-cv-gold-bright" : "text-cv-text-tertiary",
                      )}
                      aria-hidden
                    />
                    <span className="text-xs font-semibold text-cv-text-primary sm:text-sm">
                      {r.label}
                    </span>
                    <span className="hidden text-[10px] text-cv-text-tertiary sm:block">{r.hint}</span>
                  </button>
                );
              })}
            </div>
            </FormSection>

            <FormSection
              title="Duration"
              description="Target runtime for export. Credit estimate scales with length."
            >
              <fieldset className="grid grid-cols-3 gap-2 sm:gap-3">
                <legend className="sr-only">Target duration</legend>
                {DURATION_OPTIONS.map((d) => {
                  const selected = durationSeconds === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDurationSeconds(d.id)}
                      className={cn(
                        "flex flex-col items-center gap-2 rounded-xl border px-2 py-3 text-center transition sm:px-3 sm:py-4",
                        selected
                          ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                          : "border-cv-border bg-cv-bg-elevated/40 hover:border-cv-border-strong",
                      )}
                    >
                      <Clock
                        className={cn(
                          "h-5 w-5 sm:h-6 sm:w-6",
                          selected ? "text-cv-gold-bright" : "text-cv-text-tertiary",
                        )}
                        aria-hidden
                      />
                      <span className="text-xs font-semibold text-cv-text-primary sm:text-sm">
                        {d.label}
                      </span>
                      <span className="hidden text-[10px] leading-snug text-cv-text-tertiary sm:block">
                        {d.hint}
                      </span>
                    </button>
                  );
                })}
              </fieldset>
            </FormSection>

            {videoType !== "stock" ? (
              <FormSection
                title="Video style"
              description="Pick one look. You can refine later in the editor."
            >
              <div className="cv-scrollbar-dashboard max-h-[min(280px,38vh)] overflow-y-auto rounded-xl border border-cv-border bg-cv-bg-deep/40 p-2 sm:p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {VIDEO_STYLES.map((name) => {
                    const selected = styleId === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setStyleId(name)}
                        className={cn(
                          "rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition sm:text-[13px]",
                          selected
                            ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-cv-gold-muted"
                            : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
                        )}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              </div>
              </FormSection>
            ) : null}

            <FormSection
              title="Audio & captions"
            description="Open a picker for each. Estimates include your current picks."
          >
            <div className="flex flex-col gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setPicker("voice")}
                className="flex w-full items-center justify-between gap-4 rounded-xl border border-cv-border bg-cv-bg-elevated/50 px-4 py-3.5 text-left transition hover:border-cv-border-strong hover:bg-cv-bg-elevated"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep">
                    <Mic className="h-4 w-4 text-cv-gold-bright" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-medium uppercase tracking-wide text-cv-text-tertiary">
                      Voice
                    </span>
                    <span className="mt-0.5 block truncate text-sm font-medium text-cv-text-primary">
                      {voice?.name ?? selectedVoiceName}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium text-cv-text-tertiary">Change</span>
              </button>

              <button
                type="button"
                onClick={() => setPicker("music")}
                className="flex w-full items-center justify-between gap-4 rounded-xl border border-cv-border bg-cv-bg-elevated/50 px-4 py-3.5 text-left transition hover:border-cv-border-strong hover:bg-cv-bg-elevated"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep">
                    <Music className="h-4 w-4 text-cv-gold-bright" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-medium uppercase tracking-wide text-cv-text-tertiary">
                      Background music
                    </span>
                    <span className="mt-0.5 block truncate text-sm font-medium text-cv-text-primary">
                      {selectedMusicTrack ? selectedMusicTrack.title : "None"}
                      {selectedMusicTrack ? (
                        <span className="text-cv-text-tertiary">
                          {" "}
                          · {selectedMusicTrack.mood} · {selectedMusicTrack.bpm} BPM
                        </span>
                      ) : null}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium text-cv-text-tertiary">Change</span>
              </button>

              <button
                type="button"
                onClick={() => setPicker("caption")}
                className="flex w-full items-center justify-between gap-4 rounded-xl border border-cv-border bg-cv-bg-elevated/50 px-4 py-3.5 text-left transition hover:border-cv-border-strong hover:bg-cv-bg-elevated"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep">
                    <Captions className="h-4 w-4 text-cv-gold-bright" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-medium uppercase tracking-wide text-cv-text-tertiary">
                      Captions
                    </span>
                    <span className="mt-0.5 block truncate text-sm font-medium text-cv-text-primary">
                      {caption?.label}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium text-cv-text-tertiary">Change</span>
              </button>
            </div>
            </FormSection>
          </div>

          <div className="shrink-0 border-t border-cv-border bg-cv-bg-deep pt-3 pb-[max(0.35rem,env(safe-area-inset-bottom))] max-lg:pt-2.5 sm:pt-5 sm:pb-1">
            <div className="w-full max-w-full rounded-lg border border-cv-border bg-cv-bg-surface/90 p-3 shadow-sm max-lg:mx-auto max-lg:max-w-[min(100%,26rem)] sm:rounded-xl sm:p-5 lg:mx-0">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-cv-text-tertiary sm:text-xs">
                    Estimated credits
                  </p>
                  <p className="mt-0.5 text-xl font-bold tabular-nums text-cv-gold-bright sm:mt-1 sm:text-2xl">
                    {total}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canSubmit || isGeneratePending}
                  onClick={onGenerateVideoClick}
                  className="inline-flex h-10 w-full shrink-0 touch-manipulation items-center justify-center rounded-lg bg-cv-gold px-5 text-[13px] font-semibold text-cv-bg-deep shadow-[0_0_20px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40 sm:h-11 sm:w-auto sm:min-w-[200px] sm:rounded-xl sm:px-8 sm:text-sm"
                >
                  {isGeneratePending ? "Starting…" : "Generate video"}
                </button>
              </div>
              {!canSubmit ? (
                <p className="mt-2 text-[11px] leading-snug text-cv-text-tertiary sm:mt-3 sm:text-xs">
                  Add at least 8 characters in your {scriptMode ? "script" : "brief"} to continue.
                </p>
              ) : null}
              {generateMessage ? (
                <p
                  className="mt-2 text-[11px] leading-snug text-cv-text-secondary sm:mt-3 sm:text-xs"
                  role="status"
                >
                  {generateMessage}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <aside className="hidden min-h-0 min-w-0 flex-col overflow-hidden lg:flex lg:h-full lg:max-w-[300px] xl:max-w-[320px]">
          <div className="cv-scrollbar-dashboard flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
            <VideoPreviewPanel
              aspect={aspect}
              durationSeconds={durationSeconds}
              totalCredits={total}
              creditLines={lines}
            />
          </div>
        </aside>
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
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-cv-gold px-4 text-sm font-semibold text-cv-bg-deep shadow-[0_0_16px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover"
            >
              Use this voice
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
        description="Tracks tuned for short-form. Preview adapts to each track's BPM and intensity."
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
                        className="inline-flex h-10 w-10 touch-manipulation items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep/70 text-cv-gold-bright transition hover:border-cv-border-strong hover:bg-cv-bg-elevated"
                      >
                        {isPlaying ? (
                          <Pause className="h-4 w-4" aria-hidden />
                        ) : (
                          <Play className="h-4 w-4 translate-x-px" aria-hidden fill="currentColor" />
                        )}
                      </button>
                      <span className="shrink-0 tabular-nums text-[11px] font-semibold text-cv-text-secondary">
                        +{track.creditCost}
                      </span>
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
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-cv-gold px-4 text-sm font-semibold text-cv-bg-deep shadow-[0_0_16px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover"
            >
              Use this track
            </button>
          </div>
        </div>
      </PickerModal>

      <PickerModal
        open={picker === "caption"}
        onClose={() => setPicker(null)}
        title="Captions"
        description="Choose how text appears on export."
      >
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {CAPTION_OPTIONS.map((c) => {
            const selected = captionId === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    setCaptionId(c.id);
                    setPicker(null);
                  }}
                  className={cn(
                    "flex w-full flex-col gap-2.5 overflow-hidden rounded-xl border bg-cv-bg-elevated/40 p-2.5 text-left transition",
                    selected
                      ? "border-cv-border-strong ring-1 ring-cv-gold-bright/50"
                      : "border-cv-border hover:border-cv-border-strong",
                  )}
                >
                  <CaptionPreview style={c} />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-cv-text-primary">
                        {c.label}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-cv-text-tertiary">
                        {c.description}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold tabular-nums",
                        selected
                          ? "border-cv-gold-bright/50 bg-cv-gold-subtle text-cv-gold-bright"
                          : "border-cv-border bg-cv-bg-deep/40 text-cv-text-secondary",
                      )}
                    >
                      +{c.credits}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </PickerModal>
    </>
  );
}

/**
 * Renders a tiny preview of the caption style using the same CSS bag that
 * the Remotion <Caption /> reads. Gives the picker an accurate "this is what
 * you'll get" feel.
 */
function CaptionPreview({ style }: { style: import("@/lib/captions/styles").CaptionStyle }): React.ReactElement {
  const r = style.render;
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
