"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";
import {
  ASPECT_RATIOS,
  CAPTION_OPTIONS,
  DEFAULT_CAPTION_SETTINGS,
  DEFAULT_MUSIC_SETTINGS,
  DEFAULT_VISUAL_TRANSFORM_PRESET,
  FULL_AI_QUALITY_OPTIONS,
  DURATION_OPTIONS,
  getMusicTrackById,
  IMAGE_QUALITY_OPTIONS,
  type FullAiQualityId,
  type ImageQualityId,
  MUSIC_LIBRARY,
  MUSIC_MOODS,
  MUSIC_NONE_ID,
  musicPreviewUrl,
  MUSIC_PREVIEW_SECONDS,
  type AspectRatioId,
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
} from "./constants";
import { requestFacelessVideoGeneration } from "@/app/dashboard/create/faceless/actions";
import { requestGameplayVideoGeneration } from "@/app/dashboard/create/gameplay/actions";
import {
  buildGameplayPreviewPath,
  DEFAULT_GAMEPLAY_CLIP_ID,
  DEFAULT_GAMEPLAY_GAME_ID,
  GAMEPLAY_GAMES,
  gameplayPreviewName,
  getGameplayClipById,
  getGameplayGameById,
  type GameplayGameId,
} from "@/lib/gameplay/catalog";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import {
  NarrationLanguageBar,
  NarrationLanguagePickerContent,
} from "@/app/dashboard/components/create/NarrationLanguage";
import { VoiceDeliveryField } from "./VoiceDeliveryField";
import { VOICE_DELIVERY_STYLES, type VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import { MusicDirectionFields } from "./MusicDirectionFields";
import { availableVoiceChoice } from "@/lib/elevenlabs/voice-catalog-choice";
import { CaptionPickerContent } from "@/app/dashboard/components/create/CaptionPickerContent";
import { captionSettingsSummaryV2 } from "@/app/dashboard/components/create/caption-summary-v2";
import { CaptionPickerV2Lazy, usePreloadCaptionPickerV2 } from "@/app/dashboard/components/create/CaptionPickerV2Lazy";
import { DEFAULT_CAPTION_SETTINGS_V2, DEFAULT_CAPTION_STYLE_V2 } from "@/lib/captions/styles";
import { PICKER_FOOTER_CLASS, PickerModal } from "./PickerModal";
import { Composer, ComposerCounter, ComposerToolButton } from "@/app/dashboard/components/create/Composer";
import { LanguageFlag } from "@/app/dashboard/components/create/NarrationLanguage";
import { languageChoiceFor } from "@/lib/video-script/language-display";
import { useToast } from "@/app/components/ui/Toast";
import { Alert } from "@/app/components/ui/Alert";
import { Select } from "@/app/components/ui/Input";
import { ChipTrack, ChoiceChip } from "@/app/components/ui/ChoiceChip";
import { VideoPreviewPanel } from "./VideoPreviewPanel";
import {
  AspectLabel,
  FormSection,
  GenerateBar,
  MediaThumb,
  OptionCard,
  SegmentedControl,
  SelectedCheck,
  SettingCard,
  selectableClasses,
  WaveGlyph,
} from "@/app/dashboard/components/create/ui";
import { useCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import { usePipelineVersion } from "@/app/dashboard/components/create/usePipelineVersion";
import { MusicSourceField } from "@/app/dashboard/components/create/MusicSourceField";
import {
  ToggleRow,
  TransitionPresetGrid,
  transitionChoiceLabel,
} from "@/app/dashboard/components/create/TransitionPicker";
import type { TransitionSelectionId } from "@/lib/remotion/transitions";
import { getCaptionStyleById } from "@/lib/captions/styles";
import {
  AutoDurationConfirm,
  durationChoiceLabel,
  durationChoiceOptions,
  type DurationChoiceId,
} from "@/app/dashboard/components/create/AutoDuration";
import { estimateAutoDuration } from "@/app/dashboard/create/shared/estimate-duration";
import { GENRE_CHOICE_COUNT, GenrePicker } from "@/app/dashboard/components/create/GenrePicker";
import {
  motionPreviewIdFor,
  trackArtClass,
  transformPreviewMedia,
  transitionPreviewMedia,
  transitionPreviewSrc,
} from "@/app/dashboard/components/create/setting-previews";
import { TileRailArrows, tileRailClasses, useTileRail } from "@/app/dashboard/components/create/TileRail";
import { genreSuggestsTrack, getVideoGenre, type VideoGenreChoice } from "@/lib/video-genres/catalog";
import { captureEvent } from "@/lib/analytics/track";
import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import {
  ChevronDown,
  Loader2,
  Pause,
  Play,
  Search,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useTransition } from "react";

/**
 * Catalog media conventions - static dashboard previews live in R2 under
 * the shared assets folder.
 */
/**
 * Cache-buster for the video type previews (scripts/generate-video-type-previews.mjs).
 * Bump it after uploading new files: browsers and the CDN edge can keep an old
 * copy, or an old 404, under the same URL.
 */
const VIDEO_TYPE_MEDIA_VERSION = 3;
/** Types that have a preview clip; the rest (Stock) show their still only, so no 404 video flashes black. */
const VIDEO_TYPES_WITH_CLIP: ReadonlySet<VideoTypeId> = new Set<VideoTypeId>(["moving", "full_ai"]);
const videoTypeMedia = (id: VideoTypeId): { video: string | null; image: string } => ({
  video: VIDEO_TYPES_WITH_CLIP.has(id)
    ? `${dashboardAssetUrl(`video-types/${id}.mp4`)}?v=${VIDEO_TYPE_MEDIA_VERSION}`
    : null,
  image: `${dashboardAssetUrl(`video-types/${id}.webp`)}?v=${VIDEO_TYPE_MEDIA_VERSION}`,
});
const styleThumbSrc = (id: string): string => dashboardAssetUrl(`video-style/${id}.webp`);

type PickerKind = "voice" | "music" | "caption" | "advanced" | "language";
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
  verifiedLanguages?: { language: string; modelId: string; locale?: string; previewUrl?: string }[];
  recommended?: boolean;
};
const MUSIC_PREVIEW_UNAVAILABLE = "No preview is available for this track yet.";
const RECENT_VOICES_STORAGE_KEY = "cv.recentVoiceIds.v1";
const MAX_RECENT_VOICES = 5;
const NO_CREDITS_BILLING_PATH = "/dashboard/billing?notice=no-credits";

function isZeroCreditError(message: string): boolean {
  return message.includes("you have 0");
}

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

const INTENSITY_LABEL: Record<MusicIntensity, string> = {
  low: "Soft",
  mid: "Steady",
  high: "Driving",
};


/** Option row inside pickers: quiet at rest, gold ring + check (RowCheck) when chosen. */
function voiceRowClass(selected: boolean): string {
  return cn(
    "flex w-full items-center gap-3 rounded-md p-3 text-left sm:gap-4 sm:p-4",
    selectableClasses(selected),
  );
}

/** Trailing check for a picker row; reserves its space so rows never shift. */
function RowCheck({ selected }: { selected: boolean }): React.ReactElement {
  return selected ? <SelectedCheck className="shrink-0" /> : <span aria-hidden className="size-5 shrink-0" />;
}

/** Text tone inside a picker row (the key-light row keeps the same tones). */
function rowText(_selected: boolean, tone: "primary" | "secondary" | "tertiary"): string {
  return tone === "primary"
    ? "text-cv-text-primary"
    : tone === "secondary"
      ? "text-cv-text-secondary"
      : "text-cv-text-tertiary";
}

/** Search field at the top of pickers: deep well, gold border on focus. */
const MODAL_SEARCH_CLASS =
  "flex h-10 items-center gap-2.5 rounded-md border border-cv-border bg-cv-bg-deep px-3 transition-[border-color,box-shadow] duration-fast hover:border-cv-border-strong focus-within:border-cv-border-strong focus-within:ring-3 focus-within:ring-cv-accent/35";

/** Brief example per output format, so the hint matches what each mode renders. */
const BRIEF_PLACEHOLDER: Record<VideoTypeId, string> = {
  moving:
    "Tell the story of the lost city of Petra - sweeping desert vistas and ancient stone carvings brought to life, ending on an unsolved mystery.",
  full_ai:
    "Create a cinematic video explaining why octopuses are so intelligent, using realistic underwater scenes with a surprising ending.",
  stock:
    "5 morning habits of highly productive people - real-life city, office and workout footage, upbeat pace, end with a quick challenge.",
};
const GAMEPLAY_BRIEF_PLACEHOLDER =
  "A wild Reddit-style story: my roommate secretly ran a business from our apartment - fast storytelling with a twist ending, narrated over the gameplay.";

/** Small group labels inside pickers ("Recently used", "Selected voice", …). */
const MONO_KICKER_CLASS = "text-caption font-medium text-cv-text-tertiary";

const MODAL_FOOTER_BUTTON_CLASS = buttonClasses({ variant: "primary", size: "md", className: "min-h-11 sm:min-h-10" });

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

function VoicePreviewButton({
  isPlaying,
  loading,
  disabled,
  ariaLabel,
  onClick,
  onSelectedRow = false,
}: {
  isPlaying: boolean;
  loading: boolean;
  disabled: boolean;
  ariaLabel: string;
  onClick: () => void;
  /** The row is the gold key: invert the button so it stays visible. */
  onSelectedRow?: boolean;
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        "inline-flex size-10 shrink-0 touch-manipulation items-center justify-center rounded-full transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:pointer-events-none disabled:opacity-45 pointer-coarse:size-11",
        onSelectedRow
          ? "bg-cv-accent text-cv-accent-ink hover:bg-cv-accent-hover"
          : isPlaying
            ? "bg-cv-accent text-cv-accent-ink hover:bg-cv-accent-hover"
            : "bg-cv-bg-elevated text-cv-text-primary ring-1 ring-cv-border-strong hover:bg-cv-bg-deep",
      )}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : isPlaying ? (
        <Pause className="h-4 w-4" aria-hidden />
      ) : (
        <Play className="h-4 w-4 translate-x-px" aria-hidden fill="currentColor" />
      )}
    </button>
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
  const previewTitleId = useId();
  const briefRef = useRef<HTMLTextAreaElement>(null);
  const [brief, setBrief] = useState("");
  const [gameplayGameId, setGameplayGameId] =
    useState<GameplayGameId>(DEFAULT_GAMEPLAY_GAME_ID);
  const [gameplayClipId, setGameplayClipId] = useState(DEFAULT_GAMEPLAY_CLIP_ID);
  const [videoType, setVideoType] = useState<VideoTypeId>("moving");
  const [imageQuality, setImageQuality] = useState<ImageQualityId>("low");
  const [fullAiQuality, setFullAiQuality] = useState<FullAiQualityId>("high");
  const [styleId, setStyleId] = useState<string | null>(VIDEO_STYLES[0]?.id ?? null);
  const pipelineVersion = usePipelineVersion();
  const isPipelineV2 = pipelineVersion === 2;
  usePreloadCaptionPickerV2(isPipelineV2);
  const [transitionPreset, setTransitionPreset] =
    useState<TransitionSelectionId>(() => (isPipelineV2 ? "auto" : "whip_slide"));
  const [transitionSound, setTransitionSound] = useState(true);
  const [sceneSound, setSceneSound] = useState(true);
  const [genre, setGenre] = useState<VideoGenreChoice>("auto");
  const suggestedStyles = new Set(getVideoGenre(genre)?.suggestedStyles ?? []);
  const [transformPreset, setTransformPreset] = useState<TransformPresetId>(
    DEFAULT_VISUAL_TRANSFORM_PRESET,
  );
  const [aspect, setAspect] = useState<AspectRatioId>("9:16");
  const [durationSeconds, setDurationSeconds] = useState<DurationSecondsId>(30);
  // v2: "auto" lets the brief decide the target; confirmed before charging.
  const [durationChoice, setDurationChoice] = useState<DurationChoiceId>(() => (isPipelineV2 ? "auto" : 30));
  const [autoDurationConfirm, setAutoDurationConfirm] = useState<DurationSecondsId | null>(null);
  const [isEstimatingDuration, setIsEstimatingDuration] = useState(false);
  const [narrationLocale, setNarrationLocale] = useState("en-US");
  const [voiceDeliveryStyle, setVoiceDeliveryStyle] = useState<VoiceDeliveryStyle>("auto");
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null);
  const [selectedVoiceName, setSelectedVoiceName] = useState("Choose a voice");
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
  // v2: the Spotlight style, small text and the spoken word in colour.
  const [captionId, setCaptionId] = useState<string>(() => isPipelineV2
    ? DEFAULT_CAPTION_STYLE_V2
    : CAPTION_OPTIONS.find((c) => c.id === "tiktok")?.id ?? CAPTION_OPTIONS[0].id);
  const [captionSettings, setCaptionSettings] = useState<CaptionSettings>(
    () => (isPipelineV2 ? DEFAULT_CAPTION_SETTINGS_V2 : DEFAULT_CAPTION_SETTINGS),
  );
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const genreRail = useTileRail();
  const gameRail = useTileRail();
  const styleRail = useTileRail();
  const toast = useToast();
  /** Picker to reopen when the language picker was opened from inside another one. */
  const [languageReturnTo, setLanguageReturnTo] = useState<PickerKind | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const previewReturnFocusRef = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);
  const [isGeneratePending, startGenerateTransition] = useTransition();
  const [activeVoiceId, setActiveVoiceId] = useState<string | null>(null);
  const [voicePreviewError, setVoicePreviewError] = useState<string | null>(null);
  const [voiceSearch, setVoiceSearch] = useState("");
  const [voiceTypeFilter, setVoiceTypeFilter] = useState<VoiceTypeFilter>("all");
  const [voiceCategoryFilter, setVoiceCategoryFilter] = useState("all");
  const [voiceGenderFilter, setVoiceGenderFilter] = useState("all");
  const [voiceAccentFilter, setVoiceAccentFilter] = useState("all");
  const [voiceAgeFilter, setVoiceAgeFilter] = useState("all");
  const [voiceOptions, setVoiceOptions] = useState<FacelessVoiceOption[]>([]);
  const [isVoiceOptionsLoading, setIsVoiceOptionsLoading] = useState(false);
  const [voiceCatalogError, setVoiceCatalogError] = useState<string | null>(null);
  const [voiceRefreshKey, setVoiceRefreshKey] = useState(0);
  const [recentVoiceIds, setRecentVoiceIds] = useState<string[]>([]);
  const [musicMoodFilter, setMusicMoodFilter] = useState<"all" | MusicMood>("all");
  const [musicSearch, setMusicSearch] = useState("");
  const [activeMusicId, setActiveMusicId] = useState<string | null>(null);
  const [musicPreviewLoadingId, setMusicPreviewLoadingId] = useState<string | null>(null);
  const [musicPreviewError, setMusicPreviewError] = useState<string | null>(null);
  const voicePreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const musicPreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceFetchAbortRef = useRef<AbortController | null>(null);
  const selectedVoiceIdRef = useRef(selectedVoiceId);

  useEffect(() => {
    selectedVoiceIdRef.current = selectedVoiceId;
  }, [selectedVoiceId]);

  useEffect(() => {
    setRecentVoiceIds(loadRecentVoiceIds());
  }, []);

  // Free tools and blog posts hand off with ?brief=... (e.g. the Reddit post
  // generator). Read it once on mount; the field stays editable as usual.
  useEffect(() => {
    const incoming = new URLSearchParams(window.location.search).get("brief")?.trim();
    if (incoming) setBrief(incoming.slice(0, MAX_VIDEO_PROMPT_LENGTH));
  }, []);

  // Land with the cursor in the brief, ready to type (after any ?brief= hand-off).
  // Skipped on touch screens so the phone keyboard doesn't pop up uninvited.
  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const t = window.setTimeout(() => {
      const field = briefRef.current;
      if (!field) return;
      field.focus({ preventScroll: true });
      const end = field.value.length;
      field.setSelectionRange(end, end);
    }, 0);
    return () => window.clearTimeout(t);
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
    const previewAudio = voicePreviewAudioRef.current;
    const musicPreviewAudio = musicPreviewAudioRef.current;

    return () => {
      voiceFetchAbortRef.current?.abort();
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
    // Previews are a short taste of the track; rewind so the next Play restarts it.
    const onTimeUpdate = () => {
      if (audio.currentTime >= MUSIC_PREVIEW_SECONDS) {
        audio.pause();
        audio.currentTime = 0;
      }
    };
    const onError = () => {
      setActiveMusicId(null);
      setMusicPreviewError(MUSIC_PREVIEW_UNAVAILABLE);
    };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("timeupdate", onTimeUpdate);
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
    setVoiceCatalogError(null);
    void (async () => {
      try {
        const language = new Intl.Locale(narrationLocale).language;
        const query = new URLSearchParams({ family: isGameplay ? "gameplay" : "faceless" });
        query.set("language", language);
        const res = await fetch(`/api/faceless/voices?${query}`, {
          method: "GET",
          credentials: "include",
          signal: controller.signal,
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(err?.error || "Could not fetch voices.");
        }
        const data = (await res.json()) as { voices?: FacelessVoiceOption[] };
        const nextVoices = Array.isArray(data.voices) ? data.voices : [];
        if (controller.signal.aborted) return;
        setVoiceOptions(nextVoices);
        const chosenId = availableVoiceChoice(nextVoices, selectedVoiceIdRef.current);
        const selected = nextVoices.find((voice) => voice.voiceId === chosenId);
        selectedVoiceIdRef.current = selected?.voiceId ?? null;
        setSelectedVoiceId(selected?.voiceId ?? null);
        setSelectedVoiceName(selected?.name ?? "Choose a voice");
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        setVoiceOptions([]);
        setVoiceCatalogError(error instanceof Error ? error.message : "Could not load voices.");
        selectedVoiceIdRef.current = null;
        setSelectedVoiceId(null);
        setSelectedVoiceName("Choose a voice");
      } finally {
        if (!controller.signal.aborted) {
          setIsVoiceOptionsLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [narrationLocale, voiceRefreshKey, isGameplay]);

  function onNarrationLocaleChange(locale: string): void {
    if (locale === narrationLocale) return;
    voicePreviewAudioRef.current?.pause();
    setActiveVoiceId(null);
    setVoicePreviewError(null);
    setVoiceCatalogError(null);
    setVoiceSearch("");
    setVoiceTypeFilter("all");
    setVoiceCategoryFilter("all");
    setVoiceGenderFilter("all");
    setVoiceAccentFilter("all");
    setVoiceAgeFilter("all");
    setVoiceOptions([]);
    selectedVoiceIdRef.current = null;
    setSelectedVoiceId(null);
    setSelectedVoiceName("Choose a voice");
    setNarrationLocale(locale);
  }

  function openLanguageFromVoicePicker(): void {
    voicePreviewAudioRef.current?.pause();
    setVoicePreviewError(null);
    setLanguageReturnTo("voice");
    setPicker("language");
  }

  function closeLanguagePicker(): void {
    setPicker(languageReturnTo);
    setLanguageReturnTo(null);
  }

  function onVoiceDeliveryChange(style: VoiceDeliveryStyle): void {
    voicePreviewAudioRef.current?.pause();
    setActiveVoiceId(null);
    setVoicePreviewError(null);
    setVoiceDeliveryStyle(style);
  }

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
   * Plays the library MP3 straight from R2 (like voice previews): no API
   * route, no blob download through our server, never an ElevenLabs call.
   * Loading/decode failures surface through the audio element's error event.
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
    const src = musicPreviewUrl(track);
    if (audio.src !== src) {
      audio.src = src;
    }

    setMusicPreviewLoadingId(track.id);
    setActiveMusicId(track.id);
    try {
      await audio.play();
    } catch (err) {
      setActiveMusicId(null);
      setMusicPreviewError(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Tap Play again - your browser needs a direct tap to start audio."
          : MUSIC_PREVIEW_UNAVAILABLE,
      );
    } finally {
      setMusicPreviewLoadingId(null);
    }
  }

  /**
   * Previews are pre-generated English clips served from R2 (or ElevenLabs'
   * hosted sample): playing one never calls the TTS API, so browsing voices
   * cannot use the generation pipeline's ElevenLabs concurrency.
   */
  function toggleVoicePreview(v: FacelessVoiceOption): void {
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

    const url = v.previewUrl?.trim();
    if (!url) {
      audio.pause();
      setActiveVoiceId(null);
      setVoicePreviewError("No preview is available for this voice yet.");
      return;
    }
    audio.pause();
    audio.src = url;
    setActiveVoiceId(v.voiceId);
    void audio.play().catch(() => {
      setActiveVoiceId(null);
      setVoicePreviewError("Tap Play again - your browser needs a direct tap to start audio.");
    });
  }
  const voice = voiceOptions.find((v) => v.voiceId === selectedVoiceId) ?? null;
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
  // v2 genre hint: tracks that fit the picked genre are marked and listed first.
  const musicGenre = isPipelineV2 && !isGameplay && (videoType === "moving" || videoType === "full_ai") ? genre : null;
  const orderedMusicTracks = useMemo(() => {
    if (!musicGenre || musicGenre === "auto") return filteredMusicTracks;
    return [...filteredMusicTracks].sort((a, b) =>
      Number(genreSuggestsTrack(musicGenre, b)) - Number(genreSuggestsTrack(musicGenre, a)));
  }, [filteredMusicTracks, musicGenre]);
  const selectedMusicTrack = getMusicTrackById(musicId) ?? null;
  const caption = CAPTION_OPTIONS.find((c) => c.id === captionId) ?? CAPTION_OPTIONS[0];
  const voiceMeta =
    voice === null
      ? isVoiceOptionsLoading ? "Finding voices for this language…" : "Choose a narrator for this language"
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
    ? `${musicSettings.palette?.genre ?? selectedMusicTrack.mood} · ${selectedMusicTrack.bpm} BPM · ${
        INTENSITY_LABEL[selectedMusicTrack.intensity]
      }`
    : "No background music";
  const captionMeta =
    captionId === "off"
      ? "Captions disabled"
      : isPipelineV2
        ? captionSettingsSummaryV2(captionSettings)
        : `${captionSettings.placement[0].toUpperCase()}${captionSettings.placement.slice(1)} · ${captionSettings.size} size`;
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
            pipelineVersion: isPipelineV2 ? 2 : 1,
            ...(isPipelineV2 ? { musicSource: musicSettings.source ?? "ai" } : {}),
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
            pipelineVersion: isPipelineV2 ? 2 : 1,
            ...(isPipelineV2 ? { musicSource: musicSettings.source ?? "ai" } : {}),
          }),
    [
      isPipelineV2,
      musicSettings.source,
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
      // v2 keeps the user's choice ("Auto" adapts per mode); v1 stock had none.
      if (!isPipelineV2) setTransitionPreset("off");
      setTransformPreset(DEFAULT_VISUAL_TRANSFORM_PRESET);
    } else if (!styleId) {
      setStyleId(VIDEO_STYLES[0]?.id ?? null);
    }
    if (isPipelineV2) return;
    if (next === "moving") {
      setTransitionPreset("whip_slide");
    }
    if (next === "full_ai") {
      setTransitionPreset("dreamy_zoom");
    }
  }

  const transitionMode = isGameplay
    ? "gameplay"
    : videoType === "moving"
      ? "moving_ai"
      : videoType;
  const showMotionRow = isPipelineV2 || (!isGameplay && (videoType === "moving" || videoType === "full_ai"));
  // Previews for the media cards (display only).
  const motionPreviewId = motionPreviewIdFor(transitionPreset, transitionMode);
  const captionPreviewBackground = getCaptionStyleById(captionId)?.preview.background ?? null;

  const canSubmit =
    brief.trim().length >= 8 &&
    Boolean(selectedVoiceId) && !isVoiceOptionsLoading &&
    (!isGameplay || Boolean(selectedGameplayClip));


  // Style row: the genre's suggested styles first (v2), then the rest in catalog order.
  // The order only changes with the genre, so picking a style never moves the row.
  const orderedStyles = useMemo(() => {
    const suggestedIds = isPipelineV2 ? getVideoGenre(genre)?.suggestedStyles ?? [] : [];
    const suggestedFirst = suggestedIds.flatMap((id) => VIDEO_STYLES.filter((style) => style.id === id));
    return [...suggestedFirst, ...VIDEO_STYLES.filter((style) => !suggestedIds.includes(style.id))];
  }, [genre, isPipelineV2]);

  function onGenerateVideoClick(): void {
    if (!canSubmit || isGeneratePending) {
      return;
    }
    if (isGameplay && !selectedGameplayClip) {
      setGenerateMessage("Pick a gameplay video to continue.");
      return;
    }
    if (
      creditEstimate.total > 0 &&
      creditBalance !== null &&
      creditBalance <= 0
    ) {
      router.push(NO_CREDITS_BILLING_PATH);
      return;
    }
    if (isPipelineV2 && durationChoice === "auto") {
      void requestAutoDuration();
      return;
    }
    submitGeneration(durationSeconds, "fixed");
  }

  async function requestAutoDuration(): Promise<void> {
    if (isEstimatingDuration) return;
    setIsEstimatingDuration(true);
    setGenerateMessage("Picking the best length for your idea…");
    try {
      const estimate = await estimateAutoDuration({
        prompt: brief,
        mode: isGameplay ? "gameplay" : videoType,
      });
      if (!estimate.ok) {
        setGenerateMessage(estimate.error);
        toast({ tone: "danger", message: estimate.error });
        return;
      }
      setGenerateMessage(null);
      // Credits on the confirm dialog follow the estimated tier.
      setDurationSeconds(estimate.durationSeconds);
      setAutoDurationConfirm(estimate.durationSeconds);
    } finally {
      setIsEstimatingDuration(false);
    }
  }

  function submitGeneration(duration: DurationSecondsId, durationMode: "fixed" | "auto"): void {
    setGenerateMessage("Preparing your render…");
    startGenerateTransition(() => {
      void (async () => {
        const result = isGameplay
          ? await requestGameplayVideoGeneration({
              prompt: brief,
              gameId: gameplayGameId,
              clipId: selectedGameplayClip!.id,
              durationSeconds: duration,
              aspect: "9:16",
              scriptMode: false,
              elevenLabsVoiceId: selectedVoiceId,
              narrationLocale,
              voiceDeliveryStyle,
              musicTrackId: musicId ?? MUSIC_NONE_ID,
              musicSettings,
              captionStyleId: captionId,
              captionSettings,
              ...(isPipelineV2 ? { transitionPreset, transitionSound, durationMode } : {}),
            })
          : await requestFacelessVideoGeneration({
              prompt: brief,
              narrationLocale,
              voiceDeliveryStyle,
              videoType,
              durationSeconds: duration,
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
              transitionPreset: isPipelineV2
                ? transitionPreset
                : videoType === "moving" || videoType === "full_ai"
                  ? (transitionPreset as TransitionPresetId)
                  : null,
              ...(isPipelineV2 ? { transitionSound, durationMode, sceneSound, genre } : {}),
              transformPreset: videoType === "moving" ? transformPreset : null,
            });
        if (result.ok) {
          captureEvent("video_generation_requested", {
            generation_mode: isGameplay ? "gameplay" : "faceless",
            video_type: isGameplay ? "gameplay" : videoType,
            duration_seconds: duration,
            duration_mode: durationMode,
            aspect_ratio: isGameplay ? "9:16" : aspect,
            captions_enabled: captionId !== "off",
            music_enabled: Boolean(musicId && musicId !== MUSIC_NONE_ID),
          });
          window.dispatchEvent(new Event("cv:credits-refresh"));
          toast({ tone: "success", message: "Video queued. Follow its progress in Projects." });
          // Land the user on the History page so they can watch the new card
          // tick through scripting → voicing → captions → images.
          router.push(`/dashboard/history?new=${encodeURIComponent(result.generationId)}`);
        } else {
          if (isZeroCreditError(result.error)) {
            router.push(NO_CREDITS_BILLING_PATH);
            return;
          }
          setGenerateMessage(result.error);
          toast({ tone: "danger", message: result.error });
        }
      })();
    });
  }

  // Volume, source and direction: a side column in the music picker (a disclosure on phones).
  const musicMixSettings = (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-label font-medium text-cv-text-primary">Volume</span>
          <span className="font-mono text-label font-semibold tabular-nums text-cv-text-primary">
            {Math.round(musicSettings.volume * 100)}%
          </span>
        </div>
        <input
          aria-label="Music volume"
          type="range"
          min={0}
          max={60}
          step={5}
          value={Math.round(musicSettings.volume * 100)}
          onChange={(e) =>
            setMusicSettings((current) => ({
              ...current,
              volume: Number(e.target.value) / 100,
            }))
          }
          className="mt-3 w-full accent-cv-accent"
        />
        <p className="mt-1 text-caption text-cv-text-tertiary">Mixed under the voice for the whole video.</p>
      </div>
      {isPipelineV2 ? (
        <MusicSourceField
          value={musicSettings.source ?? "ai"}
          disabled={!musicId}
          onChange={(source) => setMusicSettings((current) => ({ ...current, source }))}
        />
      ) : null}
      <MusicDirectionFields
        value={musicSettings.palette ?? {}}
        disabled={!musicId || (isPipelineV2 && musicSettings.source === "library")}
        onChange={(palette) => setMusicSettings((current) => ({ ...current, palette }))}
      />
    </div>
  );

  return (
    <>
      <audio ref={voicePreviewAudioRef} className="hidden" playsInline preload="none" />
      <audio ref={musicPreviewAudioRef} className="hidden" playsInline preload="none" />
      {/* One scroll for the whole page (scrollbar on the stage edge); the example rail stays put. */}
      <div className="cv-scrollbar-dashboard relative -mx-[var(--cv-gutter)] min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-[var(--cv-gutter)]">
        <div className="mx-auto grid w-full max-w-workspace grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-10">
        <div className="min-w-0 px-1">
          <div className="w-full">
            <div>
            <section aria-label="Brief" className="pb-6">
              <Composer
                ref={briefRef}
                id={briefFieldId}
                value={brief}
                onChange={setBrief}
                maxLength={MAX_VIDEO_PROMPT_LENGTH}
                rows={4}
                required
                ariaLabel="Video brief"
                ariaDescribedBy={briefHintId}
                placeholder={isGameplay ? GAMEPLAY_BRIEF_PLACEHOLDER : BRIEF_PLACEHOLDER[videoType]}
                textareaClassName="min-h-32"
                toolbar={
                  <>
                    {isGameplay ? (
                      <span
                        title="Gameplay videos are portrait"
                        className="inline-flex h-8 items-center rounded-md border border-cv-border px-2.5 text-label font-medium text-cv-text-secondary"
                      >
                        <AspectLabel id="9:16" label="Portrait (9:16)" />
                      </span>
                    ) : (
                      <SegmentedControl
                        size="sm"
                        ariaLabel="Aspect ratio"
                        options={ASPECT_RATIOS.map((r) => ({
                          id: r.id,
                          label: <AspectLabel id={r.id} label={r.label} />,
                        }))}
                        value={aspect}
                        onChange={setAspect}
                      />
                    )}
                    <SegmentedControl
                      size="sm"
                      ariaLabel="Target duration"
                      options={isPipelineV2
                        ? durationChoiceOptions(true)
                        : DURATION_OPTIONS.map((d) => ({
                            id: d.id,
                            label: d.label,
                          }))}
                      value={isPipelineV2 ? durationChoice : durationSeconds}
                      onChange={(next: DurationChoiceId) => {
                        setDurationChoice(next);
                        if (next !== "auto") setDurationSeconds(next);
                      }}
                    />
                    <ComposerToolButton
                      onClick={() => setPicker("language")}
                      ariaLabel={`Narration language: ${languageChoiceFor(narrationLocale).label}. Change language`}
                    >
                      <LanguageFlag locale={narrationLocale} className="text-body" />
                      <span className="max-w-32 truncate">{languageChoiceFor(narrationLocale).label}</span>
                    </ComposerToolButton>
                  </>
                }
                trailing={<ComposerCounter length={brief.length} max={MAX_VIDEO_PROMPT_LENGTH} />}
              />
              <span id={briefHintId} className="sr-only">
                Describe the video in at least 8 characters. We write a scene-by-scene script from it.
              </span>
            </section>

            {isGameplay ? (
              <FormSection
                title="Gameplay"
                action={<TileRailArrows rail={gameRail} label="games" count={`${GAMEPLAY_GAMES.length} games`} />}
              >
                {/* Game: one row of looping tiles; five equal columns (aligned with the clips) when there's room. */}
                <div className="@container">
                <div
                  ref={gameRail.attach}
                  className={cn(tileRailClasses, "@xl:grid @xl:grid-cols-5 @xl:overflow-visible")}
                  role="radiogroup"
                  aria-label="Gameplay game"
                >
                  {GAMEPLAY_GAMES.map((game) => (
                    <OptionCard
                      key={game.id}
                      selected={gameplayGameId === game.id}
                      onSelect={() => onGameplayGameChange(game.id)}
                      labelPlacement="overlay"
                      className="w-30 shrink-0 snap-start sm:w-33 @xl:w-auto"
                      media={
                        <GameplayClipPreview
                          clipId={game.clips[0]?.id ?? DEFAULT_GAMEPLAY_CLIP_ID}
                          previewClassName="aspect-[3/4] rounded-none border-0"
                        />
                      }
                      title={game.label}
                    />
                  ))}
                </div>
                </div>
                {selectedGameplayGame ? (
                  <p className="mt-3 text-caption text-cv-text-tertiary">
                    <span className="font-medium text-cv-text-secondary">{selectedGameplayGame.label}:</span>{" "}
                    {selectedGameplayGame.description}
                  </p>
                ) : null}

                {/* Clip: five equal tiles that fill the row (they swipe when the form is narrow). */}
                <div className="@container mt-5">
                  <div className="mb-2 flex items-baseline justify-between gap-3">
                    <span className="text-label font-medium text-cv-text-primary">Clip</span>
                    <span className="truncate text-caption text-cv-text-tertiary">
                      {(selectedGameplayGame?.clips ?? []).length} clips from {selectedGameplayGame?.label ?? "this game"}
                    </span>
                  </div>
                  <div
                    className={cn(tileRailClasses, "@xl:grid @xl:grid-cols-5 @xl:overflow-visible")}
                    role="radiogroup"
                    aria-label="Gameplay video"
                  >
                    {(selectedGameplayGame?.clips ?? []).map((clip) => (
                      <OptionCard
                        key={clip.id}
                        selected={gameplayClipId === clip.id}
                        onSelect={() => setGameplayClipId(clip.id)}
                        labelPlacement="overlay"
                        className="w-28 shrink-0 snap-start @xl:w-auto"
                        media={<GameplayClipPreview clipId={clip.id} previewClassName="aspect-[4/5] rounded-none border-0" />}
                        title={clip.label}
                        meta={`0:${String(clip.durationSeconds).padStart(2, "0")}`}
                      />
                    ))}
                  </div>
                </div>
              </FormSection>
            ) : null}

            {!isGameplay ? (
            <FormSection
              title="Video type"
            >
              {/* Three wide 16:9 tiles: one row filling the width when there is room, a swipeable rail when not. */}
              <div className="@container">
                <div
                  className={cn(tileRailClasses, "@xl:grid @xl:grid-cols-3 @xl:overflow-visible")}
                  role="radiogroup"
                  aria-label="Video type"
                >
                  {VIDEO_TYPES.map((opt) => (
                    <OptionCard
                      key={opt.id}
                      selected={videoType === opt.id}
                      onSelect={() => onVideoTypeChange(opt.id)}
                      labelPlacement="overlay"
                      className="w-60 shrink-0 snap-start sm:w-64 @xl:w-auto"
                      media={
                        <MediaThumb
                          video={videoTypeMedia(opt.id).video}
                          image={videoTypeMedia(opt.id).image}
                          alt={`${opt.label} example`}
                          aspectClass="aspect-video"
                          kind="video"
                        />
                      }
                      title={opt.label}
                    />
                  ))}
                </div>
              </div>
              <p aria-live="polite" className="mt-3 text-caption text-cv-text-tertiary">
                <span className="font-medium text-cv-text-secondary">
                  {VIDEO_TYPES.find((opt) => opt.id === videoType)?.label}:
                </span>{" "}
                {VIDEO_TYPES.find((opt) => opt.id === videoType)?.description}
              </p>

              {videoType === "moving" ? (
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="text-label font-medium text-cv-text-primary">Image quality</span>
                  <SegmentedControl
                    size="sm"
                    ariaLabel="Image quality"
                    options={IMAGE_QUALITY_OPTIONS.map((option) => ({ id: option.id, label: option.label }))}
                    value={imageQuality}
                    onChange={setImageQuality}
                  />
                  <span className="text-caption text-cv-text-tertiary">
                    {IMAGE_QUALITY_OPTIONS.find((option) => option.id === imageQuality)?.description}
                  </span>
                </div>
              ) : null}

              {videoType === "full_ai" ? (
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="text-label font-medium text-cv-text-primary">Scene quality</span>
                  <SegmentedControl
                    size="sm"
                    ariaLabel="Animated AI Scenes quality"
                    options={FULL_AI_QUALITY_OPTIONS.map((option) => ({
                      id: option.id,
                      label: option.label,
                      sublabel: isPipelineV2 ? option.v2.resolutionLabel : option.resolutionLabel,
                    }))}
                    value={fullAiQuality}
                    onChange={setFullAiQuality}
                  />
                  <span className="text-caption text-cv-text-tertiary">
                    {(() => {
                      const option = FULL_AI_QUALITY_OPTIONS.find((o) => o.id === fullAiQuality);
                      return option ? (isPipelineV2 ? option.v2.description : option.description) : null;
                    })()}
                  </span>
                </div>
              ) : null}
            </FormSection>
            ) : null}

            {isPipelineV2 && !isGameplay && (videoType === "moving" || videoType === "full_ai") ? (
              <FormSection
                title="Genre"
                action={<TileRailArrows rail={genreRail} label="genres" count={`${GENRE_CHOICE_COUNT} genres`} />}
              >
                <GenrePicker value={genre} onChange={setGenre} rowRef={genreRail.attach} />
              </FormSection>
            ) : null}

            {!isGameplay && videoType !== "stock" ? (
              <FormSection
                title="Style"
                action={<TileRailArrows rail={styleRail} label="styles" count={`${VIDEO_STYLES.length} styles`} />}
              >
                <div ref={styleRail.attach} className={tileRailClasses} role="radiogroup" aria-label="Video style">
                  {orderedStyles.map((style) => (
                    <OptionCard
                      key={style.id}
                      selected={styleId === style.id}
                      onSelect={() => setStyleId(style.id)}
                      className="w-30 shrink-0 snap-start sm:w-33"
                      labelPlacement="overlay"
                      media={
                        <MediaThumb
                          image={styleThumbSrc(style.id)}
                          alt={`${style.label} style example`}
                          aspectClass="aspect-[3/4]"
                        />
                      }
                      title={style.label}
                      meta={isPipelineV2 && suggestedStyles.has(style.id) ? "Suggested" : undefined}
                    />
                  ))}
                </div>
              </FormSection>
            ) : null}

            <FormSection
              title="Voice, music & captions"
            >
              <div className={cn("grid grid-cols-2 gap-1", showMotionRow ? "sm:grid-cols-4" : "sm:grid-cols-3")}>
                <SettingCard
                  label="Voice"
                  value={voice?.name ?? (selectedVoiceId ? selectedVoiceName : "Choose a voice")}
                  detail={voiceDeliveryStyle === "auto"
                    ? voiceMeta
                    : `${VOICE_DELIVERY_STYLES.find((style) => style.id === voiceDeliveryStyle)?.label ?? ""} delivery · ${voiceMeta}`}
                  actionLabel="Change voice"
                  onClick={() => setPicker("voice")}
                  preview={
                    <span className="absolute inset-0 flex items-center justify-center bg-cv-bg-card">
                      <WaveGlyph active={Boolean(voice && activeVoiceId === voice.voiceId)} className="h-7 opacity-70" />
                    </span>
                  }
                  onPlay={voice ? () => toggleVoicePreview(voice) : undefined}
                  playing={Boolean(voice && activeVoiceId === voice.voiceId)}
                  playLabel={voice ? `${activeVoiceId === voice.voiceId ? "Pause" : "Play"} ${voice.name}` : undefined}
                />
                <SettingCard
                  label="Music"
                  value={selectedMusicTrack ? selectedMusicTrack.title : "None"}
                  detail={musicMeta}
                  actionLabel="Change music"
                  onClick={() => setPicker("music")}
                  preview={
                    selectedMusicTrack ? (
                      <span className={cn("absolute inset-0 opacity-90", trackArtClass(selectedMusicTrack.id))} />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-caption text-cv-text-tertiary">
                        No music
                      </span>
                    )
                  }
                  onPlay={selectedMusicTrack ? () => void toggleMusicPreview(selectedMusicTrack) : undefined}
                  playing={Boolean(selectedMusicTrack && activeMusicId === selectedMusicTrack.id)}
                  playLabel={selectedMusicTrack ? `${activeMusicId === selectedMusicTrack.id ? "Pause" : "Play"} ${selectedMusicTrack.title}` : undefined}
                />
                <SettingCard
                  label="Captions"
                  value={caption?.label ?? "Off"}
                  detail={captionMeta}
                  actionLabel="Change captions"
                  onClick={() => setPicker("caption")}
                  preview={
                    captionId === "off" ? (
                      <span className="absolute inset-0 flex items-center justify-center text-caption text-cv-text-tertiary">
                        No captions
                      </span>
                    ) : (
                      <span
                        className="absolute inset-0 flex items-end justify-center bg-cv-mode-faceless pb-3"
                        style={captionPreviewBackground ? { background: captionPreviewBackground } : undefined}
                      >
                        <span className="text-caption font-extrabold uppercase tracking-wide text-cv-text-primary">
                          This is <span className="text-cv-accent">why</span>
                        </span>
                      </span>
                    )
                  }
                />
                {showMotionRow ? (
                  <SettingCard
                    label="Motion"
                    value={isPipelineV2
                      ? transitionChoiceLabel(transitionPreset, transitionMode)
                      : selectedTransition?.label ?? "Default"}
                    detail={
                      videoType === "moving" && !isGameplay
                        ? selectedTransform?.label
                        : isPipelineV2
                          ? transitionSound ? "Sound on" : "Sound off"
                          : "Transition preset"
                    }
                    actionLabel="Change motion"
                    onClick={() => setPicker("advanced")}
                    preview={
                      motionPreviewId ? (
                        // eslint-disable-next-line @next/next/no-img-element -- small animated catalog GIF
                        <img
                          src={transitionPreviewSrc(motionPreviewId)}
                          alt=""
                          loading="lazy"
                          className="absolute inset-0 size-full object-cover"
                        />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center text-caption text-cv-text-tertiary">
                          Clean cuts
                        </span>
                      )
                    }
                  />
                ) : null}
              </div>
            </FormSection>
              </div>

            <GenerateBar
              estimateCredits={creditEstimate.total}
              balance={creditBalance}
              meta={`${isPipelineV2 ? durationChoiceLabel(durationChoice, true) : `${durationSeconds}s`} · ${isGameplay ? "9:16" : aspect}`}
              hint={generateMessage}
              hintTone={
                generateMessage && !generateMessage.startsWith("Preparing") && !generateMessage.startsWith("Picking")
                  ? "error" : "muted"
              }
              pending={isGeneratePending || isEstimatingDuration}
              disabled={!canSubmit}
              onGenerate={onGenerateVideoClick}
              onPreview={() => window.dispatchEvent(new Event("cv:open-preview"))}
            />
            </div>
          </div>

        <aside className="sticky top-0 hidden self-start pb-6 xl:block" aria-labelledby={previewTitleId}>
          <h2 id={previewTitleId} className="mb-3 flex items-baseline justify-between gap-3">
            <span className="text-title font-semibold text-cv-text-primary">Preview</span>
            <span className="truncate text-caption text-cv-text-tertiary">
              {isGameplay
                ? "Gameplay"
                : videoType === "full_ai"
                  ? "Animated AI scenes"
                  : videoType === "stock"
                    ? "Stock footage"
                    : "Moving AI images"}
            </span>
          </h2>
          <VideoPreviewPanel
            variant="rail"
            aspect="9:16"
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
        description="Play a sample, then pick the voice that tells your story."
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="space-y-4 border-b border-cv-border pb-4">
            <NarrationLanguageBar value={narrationLocale} onChange={openLanguageFromVoicePicker} />
            <VoiceDeliveryField value={voiceDeliveryStyle} onChange={onVoiceDeliveryChange} />
            <label className={MODAL_SEARCH_CLASS}>
              <Search className="h-4 w-4 shrink-0 text-cv-text-tertiary" aria-hidden />
              <input
                value={voiceSearch}
                onChange={(e) => setVoiceSearch(e.target.value)}
                placeholder="Search by name, accent, or vibe"
                aria-label="Search voices"
                className="w-full bg-transparent text-body text-cv-text-primary outline-none pointer-coarse:text-base placeholder:text-cv-text-tertiary"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <ChipTrack aria-label="Voice source">
                {(["all", "mine", "premade"] as const).map((option) => (
                  <ChoiceChip
                    key={option}
                    size="sm"
                    selected={voiceTypeFilter === option}
                    onClick={() => setVoiceTypeFilter(option)}
                  >
                    {option === "all" ? "All voices" : option === "mine" ? "My voices" : "Premade"}
                  </ChoiceChip>
                ))}
              </ChipTrack>
              {([
                ["Gender", availableGenders, voiceGenderFilter, setVoiceGenderFilter],
                ["Accent", availableAccents, voiceAccentFilter, setVoiceAccentFilter],
                ["Age", availableAges, voiceAgeFilter, setVoiceAgeFilter],
                ["Category", availableCategories, voiceCategoryFilter, setVoiceCategoryFilter],
              ] as const).map(([label, values, current, setCurrent]) =>
                values.length > 0 ? (
                  <Select
                    key={label}
                    size="sm"
                    aria-label={label}
                    value={current}
                    onChange={(event) => setCurrent(event.target.value)}
                    className="w-auto min-w-32 capitalize pointer-coarse:text-base"
                  >
                    <option value="all">{`Any ${label.toLowerCase()}`}</option>
                    {values.map((value) => (
                      <option key={`${label}-${value}`} value={value}>
                        {value}
                      </option>
                    ))}
                  </Select>
                ) : null,
              )}
            </div>
          </div>

          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto pr-1 pt-4">
            {voiceCatalogError ? (
              <Alert
                tone="danger"
                className="mb-3 p-3"
                title="Couldn't load voices"
                action={
                  <button
                    type="button"
                    onClick={() => setVoiceRefreshKey((key) => key + 1)}
                    className={buttonClasses({ variant: "secondary", size: "sm" })}
                  >
                    Try again
                  </button>
                }
              >
                {voiceCatalogError}
              </Alert>
            ) : null}
            {recentVoices.length > 0 ? (
              <div className="mb-5">
                <p className={cn(MONO_KICKER_CLASS, "mb-2")}>Recently used</p>
                <ul className="space-y-1.5">
                  {recentVoices.map((v) => {
                    const selected = selectedVoiceId === v.voiceId;
                    const isPlaying = activeVoiceId === v.voiceId;
                    return (
                      <li key={`recent-${v.voiceId}`} className={voiceRowClass(selected)}>
                        <VoicePreviewButton
                          isPlaying={isPlaying}
                          loading={false}
                          disabled={false}
                          onSelectedRow={selected}
                          ariaLabel={`${isPlaying ? "Pause" : "Play"} preview: ${v.name}`}
                          onClick={() => {
                            toggleVoicePreview(v);
                          }}
                        />
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setSelectedVoiceId(v.voiceId);
                            setSelectedVoiceName(v.name);
                            rememberVoiceId(v.voiceId);
                            setVoicePreviewError(null);
                            setPicker(null);
                          }}
                          className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                        >
                          <span className={cn("text-body font-semibold", rowText(selected, "primary"))}>{v.name}</span>
                          <span className={cn("text-caption capitalize", rowText(selected, "tertiary"))}>
                            {(v.labels.gender ?? "voice").trim() || "voice"}
                            {v.labels.accent ? ` · ${v.labels.accent}` : ""}
                          </span>
                        </button>
                        <RowCheck selected={selected} />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <p className={cn(MONO_KICKER_CLASS, "mb-2")}>
              All voices{" "}
              <span className="font-mono tabular-nums">{filteredVoiceOptions.length}</span>
            </p>
            <ul className="space-y-1.5">
              {isVoiceOptionsLoading && filteredVoiceOptions.length === 0 ? (
                Array.from({ length: 4 }, (_, i) => (
                  <li key={`voice-skeleton-${i}`} aria-hidden className="cv-skeleton h-18 rounded-lg" />
                ))
              ) : null}
              {!isVoiceOptionsLoading && filteredVoiceOptions.length === 0 ? (
                <li className="rounded-lg bg-cv-bg-card/50 px-4 py-6 text-center text-body text-cv-text-secondary">
                  {voiceCatalogError ? "Could not load voices right now." : "No voices match these filters."}
                </li>
              ) : null}
              {filteredVoiceOptions.map((v) => {
                const selected = selectedVoiceId === v.voiceId;
                const isPlaying = activeVoiceId === v.voiceId;
                const gender = v.labels.gender ?? "Unknown";
                const accent = v.labels.accent ?? "";
                return (
                  <li key={v.voiceId} className={voiceRowClass(selected)}>
                    <VoicePreviewButton
                      isPlaying={isPlaying}
                      loading={false}
                      disabled={false}
                      onSelectedRow={selected}
                      ariaLabel={`${isPlaying ? "Pause" : "Play"} preview: ${v.name}`}
                      onClick={() => {
                        toggleVoicePreview(v);
                      }}
                    />
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedVoiceId(v.voiceId);
                        setSelectedVoiceName(v.name);
                        rememberVoiceId(v.voiceId);
                        setVoicePreviewError(null);
                      }}
                      className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                    >
                      <span className={cn("flex items-center gap-2 text-body font-semibold", rowText(selected, "primary"))}>
                        {v.name}
                        {isPlaying ? (
                          <PlayingBars label="Playing preview" />
                        ) : null}
                      </span>
                      <span className={cn("text-caption capitalize", rowText(selected, "tertiary"))}>
                        {[gender, accent, v.category ?? null].filter(Boolean).join(" · ")}
                      </span>
                      {v.description ? (
                        <span className={cn("text-pretty text-caption", rowText(selected, "secondary"))}>
                          {v.description}
                        </span>
                      ) : null}
                    </button>
                    <RowCheck selected={selected} />
                  </li>
                );
              })}
            </ul>
          </div>

          {voicePreviewError ? (
            <p className="mt-2 text-caption text-cv-danger" role="alert">
              {voicePreviewError}
            </p>
          ) : null}

          <div className={PICKER_FOOTER_CLASS}>
            <div className="min-w-0">
              <p className={MONO_KICKER_CLASS}>Selected voice</p>
              <p className="mt-0.5 truncate text-body font-semibold text-cv-text-primary">
                {voice?.name ?? (selectedVoiceId ? selectedVoiceName : "No voice selected")}
              </p>
            </div>
            <button
              type="button"
              disabled={!selectedVoiceId}
              onClick={() => {
                if (selectedVoiceId) {
                  rememberVoiceId(selectedVoiceId);
                }
                setPicker(null);
              }}
              className={MODAL_FOOTER_BUTTON_CLASS}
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
        description="Pick a track, then set how it sits under the voice."
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="space-y-3 border-b border-cv-border pb-4">
            <label className={MODAL_SEARCH_CLASS}>
              <Search className="h-4 w-4 shrink-0 text-cv-text-tertiary" aria-hidden />
              <input
                value={musicSearch}
                onChange={(e) => setMusicSearch(e.target.value)}
                placeholder="Search by title, mood, BPM, or vibe"
                aria-label="Search music"
                className="w-full bg-transparent text-body text-cv-text-primary outline-none pointer-coarse:text-base placeholder:text-cv-text-tertiary"
              />
            </label>
            <ChipTrack aria-label="Mood">
              <ChoiceChip size="sm" selected={musicMoodFilter === "all"} onClick={() => setMusicMoodFilter("all")}>
                All moods
              </ChoiceChip>
              {availableMusicMoods.map((mood) => (
                <ChoiceChip
                  key={mood}
                  size="sm"
                  selected={musicMoodFilter === mood}
                  onClick={() => setMusicMoodFilter(mood)}
                  className="capitalize"
                >
                  {mood}
                </ChoiceChip>
              ))}
            </ChipTrack>
            <details className="cv-details group sm:hidden">
              <summary className="flex h-10 cursor-pointer list-none items-center justify-between rounded-md px-1 text-label font-medium text-cv-text-primary">
                Mix settings
                <ChevronDown className="size-4 text-cv-text-tertiary transition-transform duration-fast group-open:rotate-180" aria-hidden />
              </summary>
              <div className="pt-2">{musicMixSettings}</div>
            </details>
            {musicPreviewError ? (
              <p role="alert" className="text-caption text-cv-danger">
                {musicPreviewError}
              </p>
            ) : null}
          </div>

          <div className="flex min-h-0 flex-1 gap-6 pt-4">
            <div className="cv-scrollbar-dashboard min-h-0 min-w-0 flex-1 overflow-y-auto pr-1">
              <ul className="space-y-1.5">
                <li>
                  <button
                    type="button"
                    aria-pressed={musicId === null}
                    onClick={() => {
                      setMusicId(null);
                      stopMusicPreview();
                    }}
                    className={voiceRowClass(musicId === null)}
                  >
                    <span className="min-w-0">
                      <span className={cn("block text-body font-semibold", rowText(musicId === null, "primary"))}>
                        No background music
                      </span>
                      <span className={cn("text-caption", rowText(musicId === null, "tertiary"))}>
                        Voice only
                      </span>
                    </span>
                    <span className="ml-auto"><RowCheck selected={musicId === null} /></span>
                  </button>
                </li>

                {filteredMusicTracks.length === 0 ? (
                  <li className="rounded-lg bg-cv-bg-card/50 px-4 py-6 text-center text-body text-cv-text-secondary">
                    No tracks match these filters.
                  </li>
                ) : null}

                {orderedMusicTracks.map((track) => {
                  const selected = musicId === track.id;
                  const suggested = Boolean(musicGenre && genreSuggestsTrack(musicGenre, track));
                  const isPlaying = activeMusicId === track.id;
                  const isLoading = musicPreviewLoadingId === track.id;
                  return (
                    <li
                      key={track.id}
                      className={voiceRowClass(selected)}
                    >
                      <VoicePreviewButton
                        isPlaying={isPlaying}
                        loading={isLoading}
                        disabled={Boolean(musicPreviewLoadingId && !isLoading)}
                        onSelectedRow={selected}
                        ariaLabel={`${isPlaying ? "Pause" : "Play"} preview: ${track.title}`}
                        onClick={() => {
                          void toggleMusicPreview(track);
                        }}
                      />
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setMusicId(track.id)}
                        className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                      >
                        <span className="flex flex-wrap items-center gap-2">
                          <span className={cn("text-body font-semibold", rowText(selected, "primary"))}>
                            {track.title}
                          </span>
                          {suggested ? (
                            <span className={cn("text-caption font-medium", selected ? "text-cv-text-primary" : "text-cv-accent")}>
                              Suggested
                            </span>
                          ) : null}
                          {isPlaying ? <PlayingBars label="Playing music preview" /> : null}
                        </span>
                        <span className={cn("text-caption capitalize", rowText(selected, "tertiary"))}>
                          {track.mood} · <span className="font-mono tabular-nums">{track.bpm} BPM</span> ·{" "}
                          {INTENSITY_LABEL[track.intensity]} · <span className="font-mono tabular-nums">{track.durationSeconds}s</span>
                        </span>
                        <span className={cn("line-clamp-1 text-caption", rowText(selected, "secondary"))}>
                          {track.description}
                        </span>
                      </button>
                      <RowCheck selected={selected} />
                    </li>
                  );
                })}
              </ul>
            </div>
            <aside
              aria-label="Mix settings"
              className="cv-scrollbar-dashboard hidden min-h-0 w-64 shrink-0 overflow-y-auto border-l border-cv-border pl-6 sm:block lg:w-72"
            >
              <p className="mb-4 text-label font-semibold text-cv-text-primary">Mix</p>
              {musicMixSettings}
            </aside>
          </div>

          <div className={PICKER_FOOTER_CLASS}>
            <div className="min-w-0">
              <p className={MONO_KICKER_CLASS}>Selected</p>
              <p className="mt-0.5 truncate text-body font-semibold text-cv-text-primary">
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
              className={MODAL_FOOTER_BUTTON_CLASS}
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
      >
        {isPipelineV2 ? (
          <CaptionPickerV2Lazy
            styleId={captionId}
            onStyleChange={setCaptionId}
            settings={captionSettings}
            onSettingsChange={setCaptionSettings}
            aspect={isGameplay ? "9:16" : aspect}
            locale={narrationLocale}
            onDone={() => setPicker(null)}
          />
        ) : (
          <CaptionPickerContent
            styleId={captionId}
            onStyleChange={setCaptionId}
            settings={captionSettings}
            onSettingsChange={setCaptionSettings}
            aspect={isGameplay ? "9:16" : aspect}
            locale={narrationLocale}
            onDone={() => setPicker(null)}
          />
        )}
      </PickerModal>

      <PickerModal
        open={picker === "language"}
        onClose={closeLanguagePicker}
        size="wide"
        title="Narration language"
        description="Script, voice and captions use this language."
      >
        <NarrationLanguagePickerContent
          value={narrationLocale}
          onChange={onNarrationLocaleChange}
          family={isGameplay ? "gameplay" : "faceless"}
          onDone={closeLanguagePicker}
        />
      </PickerModal>

      <AutoDurationConfirm
        durationSeconds={autoDurationConfirm}
        credits={creditEstimate.total}
        onClose={() => {
          // Back to manual choice, keeping the suggested length selected.
          if (autoDurationConfirm) setDurationChoice(autoDurationConfirm);
          setAutoDurationConfirm(null);
        }}
        onConfirm={() => {
          const tier = autoDurationConfirm;
          setAutoDurationConfirm(null);
          if (tier) submitGeneration(tier, "auto");
        }}
      />

      <PickerModal
        open={picker === "advanced"}
        onClose={() => setPicker(null)}
        size="wide"
        title="Motion"
      >
        <div className="flex h-full min-h-0 flex-col gap-6">
          <div>
            <p className="mb-3 text-label font-medium text-cv-text-primary">
              Scene transition
            </p>
            {isPipelineV2 ? (
              <TransitionPresetGrid
                value={transitionPreset}
                onChange={setTransitionPreset}
                mode={transitionMode}
              />
            ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {TRANSITION_PRESETS.filter((preset) => preset.id !== "off").map((preset) => (
                <OptionCard
                  key={preset.id}
                  selected={transitionPreset === preset.id}
                  onSelect={() => setTransitionPreset(preset.id)}
                  media={
                    <MediaThumb
                      {...transitionPreviewMedia(preset.id)}
                      alt={`${preset.label} transition example`}
                      kind="video"
                    />
                  }
                  title={preset.label}
                  description={preset.description}
                />
              ))}
            </div>
            )}
          </div>

          {isPipelineV2 ? (
            <div className="grid gap-2 border-t border-cv-border pt-6 sm:grid-cols-2">
              <ToggleRow
                label="Transition sound"
                description="A soft whoosh on each cut"
                checked={transitionSound}
                onChange={setTransitionSound}
              />
              {videoType === "full_ai" && !isGameplay ? (
                <ToggleRow
                  label="AI scene sound"
                  description="Natural sound from each clip, under the voice"
                  checked={sceneSound}
                  onChange={setSceneSound}
                />
              ) : null}
            </div>
          ) : null}

          {videoType === "moving" && !isGameplay ? (
            <div className="border-t border-cv-border pt-6">
              <p className="mb-3 text-label font-medium text-cv-text-primary">
                Image movement
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {TRANSFORM_PRESETS.map((preset) => (
                  <OptionCard
                    key={preset.id}
                    selected={transformPreset === preset.id}
                    onSelect={() => setTransformPreset(preset.id)}
                    media={
                      <MediaThumb
                        {...transformPreviewMedia(preset.id)}
                        alt={`${preset.label} motion example`}
                        kind="video"
                      />
                    }
                    title={preset.label}
                    description={preset.description}
                  />
                ))}
              </div>
            </div>
          ) : null}

          <div className={cn(PICKER_FOOTER_CLASS, "mt-auto")}>
            <div className="min-w-0">
              <p className={MONO_KICKER_CLASS}>Selected motion</p>
              <p className="mt-0.5 truncate text-body font-semibold text-cv-text-primary">
                {isPipelineV2
                  ? transitionChoiceLabel(transitionPreset, transitionMode)
                  : TRANSITION_PRESETS.find((preset) => preset.id === transitionPreset)?.label}
                {videoType === "moving" && !isGameplay ? (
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
              className={MODAL_FOOTER_BUTTON_CLASS}
            >
              Use motion
            </button>
          </div>
        </div>
      </PickerModal>

      {/* Preview slide-over ("slider") - the preview is a low-priority sample, so it lives here on every breakpoint rather than taking a persistent rail. Opened from the "Preview" button in the Create tabs row. */}
      {previewOpen ? (
      <div className="fixed inset-0 z-modal">
        <div
          className="cv-animate-overlay-in absolute inset-0 bg-cv-backdrop backdrop-blur-[4px]"
          onClick={closePreview}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Video preview"
          className="cv-animate-drawer-in-right absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col border-l border-cv-border-strong bg-cv-bg-elevated shadow-modal"
        >
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-cv-border px-4 sm:px-5">
            <h2 className="text-title font-semibold text-cv-text-primary">Preview</h2>
            <button
              ref={previewCloseButtonRef}
              type="button"
              onClick={closePreview}
              aria-label="Close preview"
              className="inline-flex size-10 items-center justify-center rounded-md text-cv-text-secondary transition-colors duration-fast hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </header>
          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto">
            <VideoPreviewPanel
              aspect="9:16"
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

/** Bump after re-uploading gameplay-preview files so browsers refetch them. */
const GAMEPLAY_PREVIEW_VERSION = 1;

function GameplayClipPreview({
  clipId,
  previewClassName = "aspect-[9/16]",
}: {
  clipId: string;
  previewClassName?: string;
}): React.ReactElement {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // Tiles play a small 5s preview loop (gameplay-preview/*, ~0.3-1MB) instead
  // of the 50-70MB render clip. If the preview can't load, this tile falls back
  // to the full clip through the API redirect, as before.
  const [failedClipId, setFailedClipId] = useState<string | null>(null);
  const clip = getGameplayClipById(clipId);
  const previewName = clip ? gameplayPreviewName(clip) : null;
  const usePreview = previewName !== null && failedClipId !== clipId;
  const src = usePreview
    ? `${dashboardAssetUrl(`gameplay-preview/${previewName}.mp4`)}?v=${GAMEPLAY_PREVIEW_VERSION}`
    : buildGameplayPreviewPath(clipId);
  const poster = usePreview
    ? `${dashboardAssetUrl(`gameplay-preview/${previewName}.webp`)}?v=${GAMEPLAY_PREVIEW_VERSION}`
    : undefined;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.currentTime = 0;
    video.muted = true;
    const play = (): void => {
      void video.play().catch(() => undefined);
    };

    const onTimeUpdate = () => {
      if (video.currentTime >= 5) {
        video.currentTime = 0;
        play();
      }
    };
    video.addEventListener("timeupdate", onTimeUpdate);

    // Only tiles on screen play (the rails scroll sideways on narrow screens).
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver === "function") {
      observer = new IntersectionObserver(([entry]) => {
        if (entry?.isIntersecting) play();
        else video.pause();
      });
      observer.observe(video);
    } else {
      play();
    }

    return () => {
      observer?.disconnect();
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.pause();
    };
  }, [src]);

  return (
    <span
      className={cn(
        "relative block w-full overflow-hidden rounded-lg border border-cv-border bg-black",
        previewClassName,
      )}
    >
      <video
        key={src}
        ref={videoRef}
        src={src}
        poster={poster}
        className="h-full w-full object-cover"
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden
        onError={() => {
          if (usePreview) setFailedClipId(clipId);
        }}
      />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />
    </span>
  );
}
