"use client";

import { requestAvatarVideoGeneration } from "@/app/dashboard/create/ugc/actions";
import { requestTalkingCharacterVideoGeneration } from "@/app/dashboard/create/3d-character/actions";
import { VideoPreviewPanel } from "@/app/dashboard/components/faceless/VideoPreviewPanel";
import {
  NarrationLanguageBar,
  NarrationLanguagePickerContent,
  NarrationLanguageRow,
} from "@/app/dashboard/components/create/NarrationLanguage";
import { VoiceDeliveryField } from "@/app/dashboard/components/faceless/VoiceDeliveryField";
import { MusicDirectionFields } from "@/app/dashboard/components/faceless/MusicDirectionFields";
import { availableVoiceChoice } from "@/lib/elevenlabs/voice-catalog-choice";
import type { VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import { CaptionPickerContent } from "@/app/dashboard/components/create/CaptionPickerContent";
import { CaptionPickerV2, captionSettingsSummaryV2 } from "@/app/dashboard/components/create/CaptionPickerV2";
import { DEFAULT_CAPTION_SETTINGS_V2 } from "@/lib/captions/styles";
import { PickerModal } from "@/app/dashboard/components/faceless/PickerModal";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import { buttonClasses } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";
import {
  ASPECT_RATIOS,
  CAPTION_OPTIONS,
  DEFAULT_CAPTION_SETTINGS,
  DEFAULT_MUSIC_SETTINGS,
  DURATION_OPTIONS,
  MUSIC_LIBRARY,
  MUSIC_MOODS,
  MUSIC_NONE_ID,
  buildMusicPreviewPath,
  getMusicTrackById,
  type AspectRatioId,
  type CaptionSettings,
  type DurationSecondsId,
  type MusicIntensity,
  type MusicMood,
  type MusicSettings,
  type MusicTrack,
} from "../faceless/constants";
import {
  AVATAR_QUALITY_OPTIONS,
  type AvatarQualityId,
  type AvatarStyleOption,
} from "./constants";
import {
  AspectLabel,
  FormSection,
  GenerateBar,
  OptionCard,
  SegmentedControl,
  SettingGrid,
  SettingRow,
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
import {
  AutoDurationConfirm,
  durationChoiceLabel,
  durationChoiceOptions,
  type DurationChoiceId,
} from "@/app/dashboard/components/create/AutoDuration";
import { estimateAutoDuration } from "@/app/dashboard/create/shared/estimate-duration";
import { PrunaVoicePicker } from "@/app/dashboard/components/create/PrunaVoicePicker";
import { DEFAULT_STORY_FORM, StoryFields, storyFormToSettings, type StoryFormState } from "./StoryFields";
import {
  DEFAULT_PRUNA_VOICE,
  PRUNA_VOICES,
  prunaLanguageForLocale,
  prunaVoiceId,
} from "@/lib/voice/pruna-voices";
import { captureEvent } from "@/lib/analytics/track";
import {
  AudioWaveform,
  Captions,
  Gauge,
  Languages,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Search,
  Settings2,
  Sparkles,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";

type PickerKind = "voice" | "music" | "caption" | "language" | "motion" | "pruna-voice";
type FormMode = "avatar" | "talking-character";
type VoiceSource = "manual" | "video";
type AvatarVoiceOption = { id: string; label: string; voiceId: string; tag: string; description: string };

const INTENSITY_LABEL: Record<MusicIntensity, string> = {
  low: "Soft",
  mid: "Steady",
  high: "Driving",
};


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
const MONO_KICKER_CLASS = "text-caption font-medium text-cv-text-tertiary";
const NO_CREDITS_BILLING_PATH = "/dashboard/billing?notice=no-credits";

function isZeroCreditError(message: string): boolean {
  return message.includes("you have 0");
}

function PreviewButton({
  isPlaying,
  loading,
  disabled,
  ariaLabel,
  onClick,
}: {
  isPlaying: boolean;
  loading: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onClick: () => void;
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
        "inline-flex size-11 touch-manipulation items-center justify-center rounded-full border transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:pointer-events-none disabled:opacity-45",
        isPlaying
          ? "border-transparent bg-cv-accent text-cv-accent-ink hover:bg-cv-accent-hover"
          : "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary hover:bg-cv-bg-deep",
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

export function AvatarVideoForm({
  mode = "avatar",
}: {
  mode?: FormMode;
}): React.ReactElement {
  const isTalkingCharacter = mode === "talking-character";
  const creditBalance = useCreditBalance();
  const briefFieldId = useId();
  const briefHintId = useId();
  const router = useRouter();

  const [scriptMode] = useState(false);
  const [brief, setBrief] = useState("");
  const [avatarOptions, setAvatarOptions] = useState<AvatarStyleOption[]>([]);
  const [avatarPresetId, setAvatarPresetId] = useState("");
  const [isAvatarOptionsLoading, setIsAvatarOptionsLoading] = useState(true);
  const [avatarOptionsError, setAvatarOptionsError] = useState<string | null>(null);
  const [avatarQuality, setAvatarQuality] = useState<AvatarQualityId>("high");
  const [voiceSource, setVoiceSource] = useState<VoiceSource>(
    isTalkingCharacter ? "video" : "manual",
  );
  const [aspect, setAspect] = useState<AspectRatioId>("9:16");
  const [durationSeconds, setDurationSeconds] = useState<DurationSecondsId>(30);
  const [narrationLocale, setNarrationLocale] = useState("en-US");
  const [voiceDeliveryStyle, setVoiceDeliveryStyle] = useState<VoiceDeliveryStyle>("auto");
  const [selectedVoiceId, setSelectedVoiceId] = useState("");
  const [voiceOptions, setVoiceOptions] = useState<AvatarVoiceOption[]>([]);
  const [isVoiceOptionsLoading, setIsVoiceOptionsLoading] = useState(false);
  const [voiceCatalogError, setVoiceCatalogError] = useState<string | null>(null);
  const [voiceRefreshKey, setVoiceRefreshKey] = useState(0);
  const [musicId, setMusicId] = useState<string | null>(null);
  const [musicSettings, setMusicSettings] =
    useState<MusicSettings>(DEFAULT_MUSIC_SETTINGS);
  const isPipelineV2 = usePipelineVersion() === 2;
  // UGC/3D keep captions off by default; v2 turns them on with the new defaults.
  const [captionId, setCaptionId] = useState<string>("off");
  const [captionSettings, setCaptionSettings] =
    useState<CaptionSettings>(() => (isPipelineV2 ? DEFAULT_CAPTION_SETTINGS_V2 : DEFAULT_CAPTION_SETTINGS));
  const [picker, setPicker] = useState<PickerKind | null>(null);
  // v2: one take for the whole video. "pruna" = the presenter model speaks the
  // script itself (lip sync generated with the speech); else ElevenLabs audio.
  const [voiceEngine, setVoiceEngine] = useState<"pruna" | "elevenlabs">("pruna");
  // v2 3D: Story (shot-based animated story) or Talking to camera (one take).
  const [characterFormat, setCharacterFormat] = useState<"story" | "talking">("story");
  const [storyForm, setStoryForm] = useState<StoryFormState>(DEFAULT_STORY_FORM);
  const [prunaVoice, setPrunaVoice] = useState(DEFAULT_PRUNA_VOICE);
  const transitionMode = isTalkingCharacter ? "talking_character" : "avatar";
  const [transitionPreset, setTransitionPreset] = useState<TransitionSelectionId>("auto");
  const [transitionSound, setTransitionSound] = useState(true);
  // v2: "auto" lets the brief decide the target; confirmed before charging.
  const [durationChoice, setDurationChoice] = useState<DurationChoiceId>(() => (isPipelineV2 ? "auto" : 30));
  const [autoDurationConfirm, setAutoDurationConfirm] = useState<DurationSecondsId | null>(null);
  const [isEstimatingDuration, setIsEstimatingDuration] = useState(false);
  /** Picker to reopen when the language picker was opened from inside another one. */
  const [languageReturnTo, setLanguageReturnTo] = useState<PickerKind | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const previewReturnFocusRef = useRef<HTMLElement | null>(null);
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);
  const [isGeneratePending, startGenerateTransition] = useTransition();

  const [voiceSearch, setVoiceSearch] = useState("");
  const [activeVoiceId, setActiveVoiceId] = useState<string | null>(null);
  const [voicePreviewLoadingId, setVoicePreviewLoadingId] = useState<string | null>(null);
  const [voicePreviewError, setVoicePreviewError] = useState<string | null>(null);
  const voicePreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const voicePreviewAbortRef = useRef<AbortController | null>(null);
  const voicePreviewCacheRef = useRef<Map<string, string>>(new Map());

  const [musicSearch, setMusicSearch] = useState("");
  const [musicMoodFilter, setMusicMoodFilter] = useState<"all" | MusicMood>("all");
  const [activeMusicId, setActiveMusicId] = useState<string | null>(null);
  const [musicPreviewLoadingId, setMusicPreviewLoadingId] = useState<string | null>(null);
  const [musicPreviewError, setMusicPreviewError] = useState<string | null>(null);
  const musicPreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const musicPreviewCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    if (isTalkingCharacter) {
      setIsAvatarOptionsLoading(false);
      return;
    }
    let cancelled = false;
    setIsAvatarOptionsLoading(true);
    setAvatarOptionsError(null);
    void (async () => {
      try {
        const res = await fetch("/api/avatar/presets", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(err?.error || "Could not load creators.");
        }
        const data = (await res.json()) as { avatars?: AvatarStyleOption[] };
        const avatars = Array.isArray(data.avatars) ? data.avatars : [];
        if (cancelled) return;
        setAvatarOptions(avatars);
        setAvatarPresetId((current) => current || avatars[0]?.id || "");
      } catch {
        if (cancelled) return;
        setAvatarOptionsError("Could not load creators. Try again in a moment.");
      } finally {
        if (!cancelled) setIsAvatarOptionsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isTalkingCharacter]);

  useEffect(() => {
    const controller = new AbortController();
    const language = new Intl.Locale(narrationLocale).language;
    setIsVoiceOptionsLoading(true);
    setVoiceCatalogError(null);
    void (async () => {
      try {
        const query = new URLSearchParams({ language, family: isTalkingCharacter ? "talking_character" : "avatar" });
        const response = await fetch(`/api/faceless/voices?${query}`, { credentials: "include", signal: controller.signal });
        if (!response.ok) throw new Error("Could not load voices for this language.");
        const data = await response.json() as { voices?: Array<{ voiceId: string; name: string; description: string | null; labels: Record<string, string> }> };
        const voices = (data.voices ?? []).map((voice) => ({ id: voice.voiceId, voiceId: voice.voiceId,
          label: voice.name, tag: [voice.labels.gender, voice.labels.accent].filter(Boolean).join(" · ") || "Narrator",
          description: voice.description ?? "ElevenLabs voice" }));
        if (controller.signal.aborted) return;
        setVoiceOptions(voices);
        setSelectedVoiceId((current) => availableVoiceChoice(voices, current) ?? "");
      } catch (error) {
        if (controller.signal.aborted) return;
        setVoiceOptions([]);
        setSelectedVoiceId("");
        setVoiceCatalogError(error instanceof Error ? error.message : "Could not load voices.");
      } finally {
        if (!controller.signal.aborted) setIsVoiceOptionsLoading(false);
      }
    })();
    return () => controller.abort();
  }, [narrationLocale, isTalkingCharacter, voiceRefreshKey]);

  useEffect(() => {
    const voiceCache = voicePreviewCacheRef.current;
    const musicCache = musicPreviewCacheRef.current;
    const voiceAudio = voicePreviewAudioRef.current;
    const musicAudio = musicPreviewAudioRef.current;
    return () => {
      voicePreviewAbortRef.current?.abort();
      for (const url of voiceCache.values()) URL.revokeObjectURL(url);
      for (const url of musicCache.values()) URL.revokeObjectURL(url);
      voiceCache.clear();
      musicCache.clear();
      voiceAudio?.pause();
      musicAudio?.pause();
    };
  }, []);

  useEffect(() => {
    const audio = voicePreviewAudioRef.current;
    if (!audio) return;
    const onPause = () => setActiveVoiceId(null);
    const onEnded = () => setActiveVoiceId(null);
    const onError = () => {
      setActiveVoiceId(null);
      setVoicePreviewError("Preview failed to play. Try another voice.");
    };
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, []);

  useEffect(() => {
    const audio = musicPreviewAudioRef.current;
    if (!audio) return;
    const onPause = () => setActiveMusicId(null);
    const onEnded = () => setActiveMusicId(null);
    const onError = () => {
      setActiveMusicId(null);
      setMusicPreviewError("Music preview is unavailable. Try another track.");
    };
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    return () => {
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

  // The "Preview" button in the Create tabs row dispatches this event.
  const closePreview = useCallback((): void => {
    setPreviewOpen(false);
    window.setTimeout(() => {
      previewReturnFocusRef.current?.focus();
      previewReturnFocusRef.current = null;
    }, 0);
  }, []);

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

  const selectedVoice = voiceOptions.find((voice) => voice.voiceId === selectedVoiceId);
  const selectedMusicTrack = getMusicTrackById(musicId) ?? null;
  const caption = CAPTION_OPTIONS.find((c) => c.id === captionId) ?? CAPTION_OPTIONS[0];
  const voiceMeta = selectedVoice
    ? `${selectedVoice.tag.replace(" - ", " · ")} · ElevenLabs`
    : "Pick a manual voiceover";
  const musicMeta = selectedMusicTrack
    ? `${selectedMusicTrack.mood} · ${selectedMusicTrack.bpm} BPM · ${
        INTENSITY_LABEL[selectedMusicTrack.intensity]
      }`
    : "No background music";
  const captionMeta =
    captionId === "off"
      ? "Captions disabled"
      : isPipelineV2
        ? captionSettingsSummaryV2(captionSettings)
        : `${captionSettings.placement[0].toUpperCase()}${captionSettings.placement.slice(1)} · ${captionSettings.size} size`;
  const availableMusicMoods = MUSIC_MOODS;
  const prunaLanguage = prunaLanguageForLocale(narrationLocale);
  const isStory = isTalkingCharacter && isPipelineV2 && characterFormat === "story";
  // A Story shares one ElevenLabs voice track across every shot.
  const usesPrunaVoice = isPipelineV2 && !isStory && voiceEngine === "pruna" && Boolean(prunaLanguage);
  // v2 3D is always one take; ElevenLabs narration then drives it ("manual").
  const effectiveVoiceSource = isPipelineV2 ? "manual" : voiceSource;
  const selectedPrunaVoice = PRUNA_VOICES.find((voice) => prunaVoiceId(voice) === prunaVoice) ?? PRUNA_VOICES[0];
  const creditEstimate = useMemo(
    () =>
      isTalkingCharacter
        ? estimateVideoCredits({
            family: "talking_character",
            durationSeconds,
            aspect,
            talkingCharacterQuality: avatarQuality,
            hasVoiceover: !usesPrunaVoice && effectiveVoiceSource === "manual" && Boolean(selectedVoiceId),
            hasMusic: Boolean(musicId && musicId !== MUSIC_NONE_ID),
            hasCaptions: Boolean(captionId && captionId !== "off"),
            pipelineVersion: isPipelineV2 ? 2 : 1,
            ...(isPipelineV2 ? { musicSource: musicSettings.source ?? "ai" } : {}),
            ...(isStory ? { characterFormat: "story" as const } : {}),
          })
        : estimateVideoCredits({
            family: "avatar",
            durationSeconds,
            aspect,
            avatarQuality,
            hasVoiceover: !usesPrunaVoice && Boolean(selectedVoiceId),
            hasMusic: Boolean(musicId && musicId !== MUSIC_NONE_ID),
            hasCaptions: Boolean(captionId && captionId !== "off"),
            pipelineVersion: isPipelineV2 ? 2 : 1,
            ...(isPipelineV2 ? { musicSource: musicSettings.source ?? "ai" } : {}),
          }),
    [
      isPipelineV2,
      musicSettings.source,
      aspect,
      avatarQuality,
      captionId,
      durationSeconds,
      isTalkingCharacter,
      musicId,
      selectedVoiceId,
      usesPrunaVoice,
      effectiveVoiceSource,
      isStory,
    ],
  );

  const filteredVoices = useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    if (!q) return voiceOptions;
    return voiceOptions.filter((voice) =>
      [voice.label, voice.tag, voice.description].join(" ").toLowerCase().includes(q),
    );
  }, [voiceSearch, voiceOptions]);

  const filteredMusicTracks = useMemo(() => {
    const q = musicSearch.trim().toLowerCase();
    return MUSIC_LIBRARY.filter((track) => {
      if (musicMoodFilter !== "all" && track.mood !== musicMoodFilter) return false;
      if (!q) return true;
      return [
        track.title,
        track.mood,
        track.description,
        track.intensity,
        String(track.bpm),
        ...track.tags,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [musicMoodFilter, musicSearch]);

  const hasVoice = usesPrunaVoice || (Boolean(selectedVoiceId) && !isVoiceOptionsLoading);
  const canSubmit =
    brief.trim().length >= 8 &&
    (isTalkingCharacter
      ? effectiveVoiceSource === "video" || hasVoice
      : Boolean(avatarPresetId) && hasVoice);
  const disabledHint = brief.trim().length < 8
    ? "Add a short brief to generate."
    : isTalkingCharacter && effectiveVoiceSource === "manual" && !usesPrunaVoice && !selectedVoiceId
      ? isStory ? "Pick a voice for your character." : "Pick a manual voice."
      : !isTalkingCharacter && !avatarPresetId
        ? "Pick a creator."
        : !isTalkingCharacter && !usesPrunaVoice && !selectedVoiceId
          ? "Pick a voice."
          : null;
  const generateHint = generateMessage ?? disabledHint;
  const generateHintTone =
    generateMessage && !generateMessage.startsWith("Preparing") && !generateMessage.startsWith("Picking")
      ? "error" : "muted";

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

  function onNarrationLocaleChange(locale: string): void {
    if (locale === narrationLocale) return;
    voicePreviewAbortRef.current?.abort();
    voicePreviewAudioRef.current?.pause();
    setVoicePreviewLoadingId(null);
    setActiveVoiceId(null);
    setVoicePreviewError(null);
    setVoiceSearch("");
    setSelectedVoiceId("");
    setNarrationLocale(locale);
    if (isTalkingCharacter && new Intl.Locale(locale).language !== "en") setVoiceSource("manual");
  }

  function onVoiceDeliveryChange(style: VoiceDeliveryStyle): void {
    voicePreviewAbortRef.current?.abort();
    voicePreviewAudioRef.current?.pause();
    setVoicePreviewLoadingId(null);
    setActiveVoiceId(null);
    setVoicePreviewError(null);
    setVoiceDeliveryStyle(style);
  }

  async function toggleVoicePreview(voice: AvatarVoiceOption): Promise<void> {
    setVoicePreviewError(null);
    musicPreviewAudioRef.current?.pause();
    const audio = voicePreviewAudioRef.current;
    if (!audio) return;

    if (activeVoiceId === voice.voiceId && !audio.paused) {
      audio.pause();
      return;
    }

    const cacheKey = `${narrationLocale}:${voiceDeliveryStyle}:${voice.voiceId}`;
    const cached = voicePreviewCacheRef.current.get(cacheKey);
    if (cached) {
      audio.pause();
      audio.src = cached;
      setActiveVoiceId(voice.voiceId);
      await audio.play().catch(() => {
        setActiveVoiceId(null);
        setVoicePreviewError("Tap Play again - your browser needs a direct tap.");
      });
      return;
    }

    if (voicePreviewLoadingId) return;
    setVoicePreviewLoadingId(voice.voiceId);
    const controller = new AbortController();
    voicePreviewAbortRef.current = controller;
    try {
      const res = await fetch("/api/faceless/voice-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        signal: controller.signal,
        body: JSON.stringify({ elevenLabsVoiceId: voice.voiceId, locale: narrationLocale,
          family: isTalkingCharacter ? "talking_character" : "avatar", voiceDeliveryStyle }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(err?.error || "Could not load voice preview.");
      }
      const blob = await res.blob();
      if (controller.signal.aborted) return;
      if (blob.size === 0) throw new Error("Voice preview is empty.");
      const url = URL.createObjectURL(blob);
      voicePreviewCacheRef.current.set(cacheKey, url);
      audio.pause();
      audio.src = url;
      setActiveVoiceId(voice.voiceId);
      await audio.play().catch(() => {
        setActiveVoiceId(null);
        setVoicePreviewError("Tap Play again - your browser needs a direct tap.");
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      setActiveVoiceId(null);
      setVoicePreviewError(
        error instanceof Error ? error.message : "Could not load voice preview.",
      );
    } finally {
      if (voicePreviewAbortRef.current === controller) {
        voicePreviewAbortRef.current = null;
        setVoicePreviewLoadingId(null);
      }
    }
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

  async function toggleMusicPreview(track: MusicTrack | null): Promise<void> {
    setMusicPreviewError(null);
    const audio = musicPreviewAudioRef.current;
    if (!track || !audio) {
      stopMusicPreview();
      return;
    }

    if (activeMusicId === track.id && !audio.paused) {
      audio.pause();
      return;
    }

    voicePreviewAudioRef.current?.pause();
    audio.pause();
    audio.volume = Math.max(0, Math.min(1, musicSettings.volume));

    const cached = musicPreviewCacheRef.current.get(track.id);
    if (cached) {
      audio.src = cached;
      setActiveMusicId(track.id);
      await audio.play().catch(() => {
        setActiveMusicId(null);
        setMusicPreviewError("Could not start music preview.");
      });
      return;
    }

    if (musicPreviewLoadingId) return;
    setMusicPreviewLoadingId(track.id);
    try {
      const res = await fetch(buildMusicPreviewPath(track.id), {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(err?.error || "Could not load music preview.");
      }
      const blob = await res.blob();
      if (blob.size === 0) throw new Error("Music preview is empty.");
      const url = URL.createObjectURL(blob);
      musicPreviewCacheRef.current.set(track.id, url);
      audio.src = url;
      audio.load();
      setActiveMusicId(track.id);
      await audio.play().catch(() => {
        setActiveMusicId(null);
        setMusicPreviewError("Could not start music preview.");
      });
    } catch (error) {
      setActiveMusicId(null);
      setMusicPreviewError(
        error instanceof Error ? error.message : "Could not load music preview.",
      );
    } finally {
      setMusicPreviewLoadingId(null);
    }
  }

  function onGenerateVideoClick(): void {
    if (!canSubmit || isGeneratePending) return;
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
        scriptMode,
        mode: isTalkingCharacter ? "talking_character" : "avatar",
      });
      if (!estimate.ok) {
        setGenerateMessage(estimate.error);
        return;
      }
      setGenerateMessage(null);
      setDurationSeconds(estimate.durationSeconds);
      setAutoDurationConfirm(estimate.durationSeconds);
    } finally {
      setIsEstimatingDuration(false);
    }
  }

  function submitGeneration(duration: DurationSecondsId, durationMode: "fixed" | "auto"): void {
    setGenerateMessage(
      "Preparing your render. History will show voice, captions, video animation, and final render progress.",
    );
    startGenerateTransition(() => {
      void (async () => {
        const result = isTalkingCharacter
          ? await requestTalkingCharacterVideoGeneration({
              prompt: brief,
              narrationLocale,
              voiceDeliveryStyle,
              talkingCharacterQuality: avatarQuality,
              voiceSource: effectiveVoiceSource,
              durationSeconds: duration,
              aspect,
              scriptMode,
              elevenLabsVoiceId:
                effectiveVoiceSource === "manual" && !usesPrunaVoice ? selectedVoiceId : null,
              ...(isPipelineV2 ? { voiceEngine: usesPrunaVoice ? "pruna" as const : "elevenlabs" as const, prunaVoice } : {}),
              ...(isPipelineV2 ? { characterFormat: isStory ? "story" as const : "talking" as const } : {}),
              ...(isStory ? { story: storyFormToSettings(storyForm), storyVisualStyle: storyForm.visualStyle } : {}),
              musicTrackId: musicId ?? MUSIC_NONE_ID,
              musicSettings,
              captionStyleId: captionId,
              captionSettings,
              ...(isPipelineV2 ? { transitionPreset, transitionSound, durationMode } : {}),
            })
          : await requestAvatarVideoGeneration({
              prompt: brief,
              narrationLocale,
              voiceDeliveryStyle,
              avatarPresetId,
              avatarQuality,
              durationSeconds: duration,
              aspect,
              scriptMode,
              elevenLabsVoiceId: usesPrunaVoice ? null : selectedVoiceId,
              ...(isPipelineV2 ? { voiceEngine: usesPrunaVoice ? "pruna" as const : "elevenlabs" as const, prunaVoice } : {}),
              musicTrackId: musicId ?? MUSIC_NONE_ID,
              musicSettings,
              captionStyleId: captionId,
              captionSettings,
              ...(isPipelineV2 ? { transitionPreset, transitionSound, durationMode } : {}),
            });
        if (result.ok) {
          captureEvent("video_generation_requested", {
            generation_mode: isTalkingCharacter ? "talking_character" : "avatar",
            ...(isTalkingCharacter && isPipelineV2 ? { character_format: isStory ? "story" : "talking" } : {}),
            duration_seconds: duration,
            duration_mode: durationMode,
            aspect_ratio: aspect,
            quality: avatarQuality,
            voice_source: isPipelineV2 ? (usesPrunaVoice ? "pruna" : "elevenlabs") : isTalkingCharacter ? voiceSource : "manual",
            captions_enabled: captionId !== "off",
            music_enabled: Boolean(musicId && musicId !== MUSIC_NONE_ID),
          });
          window.dispatchEvent(new Event("cv:credits-refresh"));
          router.push(`/dashboard/history?highlight=${result.generationId}`);
        } else {
          if (isZeroCreditError(result.error)) {
            router.push(NO_CREDITS_BILLING_PATH);
            return;
          }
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
        <div className="mx-auto grid min-h-0 w-full max-w-workspace flex-1 grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="cv-scrollbar-dashboard min-h-0 flex-1 basis-0 overflow-y-auto overflow-x-hidden px-1">
          <div className="mx-auto w-full max-w-3xl">
            <div>
            <FormSection
              title="Brief"
              required
              hintId={briefHintId}
            >
              <label className="block" htmlFor={briefFieldId}>
                <span className="sr-only">{scriptMode ? "Script" : "Prompt"}</span>
                <textarea
                  id={briefFieldId}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  maxLength={MAX_VIDEO_PROMPT_LENGTH}
                  rows={4}
                  required
                  aria-describedby={briefHintId}
                  placeholder={
                    scriptMode
                      ? isTalkingCharacter
                        ? "Paste the exact 3D character script. Keep it close to the selected duration for best delivery..."
                        : "Paste the exact UGC script. Keep it close to the selected duration for best lip-sync..."
                      : isStory
                        ? "Example: a tiny fox explorer searches a jungle temple for a hidden door and finds an unexpected friend inside..."
                      : isTalkingCharacter
                        ? "Example: a chaotic 3D capybara CEO explains why this app saves creators hours, with fast meme energy and a punchy CTA..."
                        : "Describe your UGC video: hook, product, audience, talking points, tone, and CTA..."
                  }
                  className="min-h-[140px] w-full resize-y rounded-md border border-cv-border bg-cv-bg-deep px-4 py-3 text-body-lg text-cv-text-primary transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:shadow-glow focus:outline-none"
                />
              </label>
            </FormSection>

            {isTalkingCharacter && isPipelineV2 ? (
              <FormSection title="Video type">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="3D video type">
                  <OptionCard
                    selected={characterFormat === "story"}
                    onSelect={() => setCharacterFormat("story")}
                    title="Story"
                    meta="New"
                    description="An animated short with scenes, camera motion and a cast. Your character speaks on camera with lip sync."
                  />
                  <OptionCard
                    selected={characterFormat === "talking"}
                    onSelect={() => setCharacterFormat("talking")}
                    title="Talking to camera"
                    description="One continuous take of your character speaking straight to the viewer."
                  />
                </div>
              </FormSection>
            ) : null}

            {isStory ? (
              <FormSection title="Characters & story">
                <StoryFields value={storyForm} onChange={setStoryForm} />
              </FormSection>
            ) : null}

            {!isTalkingCharacter ? (
              <FormSection
                title="Creator"
              >
                <div className="cv-scrollbar-dashboard rounded-lg border border-cv-border bg-cv-bg-deep/40 p-2 sm:max-h-[min(340px,44vh)] sm:overflow-y-auto">
                {isAvatarOptionsLoading ? (
                  <div className="rounded-lg border border-cv-border bg-cv-bg-card p-4 text-body text-cv-text-secondary">
                    Loading creators...
                  </div>
                ) : avatarOptionsError ? (
                  <div role="alert" className="rounded-lg border border-cv-danger/30 bg-cv-danger/8 p-4 text-body text-cv-danger">
                    {avatarOptionsError}
                  </div>
                ) : avatarOptions.length === 0 ? (
                  <div className="rounded-lg border border-cv-border bg-cv-bg-card p-4 text-body text-cv-text-secondary">
                    No creators found. Upload files like{" "}
                    <span className="font-semibold text-cv-text-primary">
                      avatars/Bea.webp
                    </span>
                    .
                  </div>
                ) : (
                  <div
                    className="grid gap-2 max-sm:auto-cols-[40%] max-sm:grid-rows-2 sm:grid-cols-3 lg:grid-cols-4 max-sm:cv-scroll-fade-x max-sm:grid-flow-col max-sm:snap-x max-sm:snap-mandatory max-sm:pb-1"
                    role="radiogroup"
                    aria-label="Creator"
                  >
                    {avatarOptions.map((avatar) => {
                      const selected = avatarPresetId === avatar.id;
                      return (
                        <button
                          key={avatar.id}
                          type="button"
                          onClick={() => setAvatarPresetId(avatar.id)}
                          aria-pressed={selected}
                          className={cn(
                            "group flex min-w-0 snap-start flex-col gap-2 rounded-lg border p-2 text-left transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                            selected
                              ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)]"
                              : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong hover:bg-cv-bg-elevated",
                          )}
                        >
                          <span className="relative block aspect-square w-full overflow-hidden rounded-sm border border-cv-border bg-cv-bg-deep">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={avatar.imageUrl}
                              alt=""
                              className="absolute inset-0 h-full w-full object-contain p-1.5"
                              loading="lazy"
                            />
                          </span>
                          <span className="min-w-0 truncate px-1 pb-1 text-body font-semibold text-cv-text-primary">
                            {avatar.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                </div>
              </FormSection>
            ) : (
              <></>
            )}

            <FormSection
              title="Video quality"
            >
              <div
                className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                role="radiogroup"
                aria-label={
                  isTalkingCharacter
                    ? "3D character video quality"
                    : "UGC video quality"
                }
              >
                {AVATAR_QUALITY_OPTIONS.map((option) => (
                  <OptionCard
                    key={option.id}
                    selected={avatarQuality === option.id}
                    onSelect={() => setAvatarQuality(option.id)}
                    title={option.label}
                    meta={isPipelineV2 ? option.v2.resolutionLabel : option.resolutionLabel}
                    description={isPipelineV2 ? option.v2.description : option.description}
                  />
                ))}
              </div>
            </FormSection>

            <FormSection
              title="Format"
            >
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                <div className="min-w-0 space-y-2">
                  <span className="block text-label font-medium text-cv-text-primary">
                    Aspect ratio
                  </span>
                  <SegmentedControl
                    ariaLabel="Aspect ratio"
                    options={ASPECT_RATIOS.map((r) => ({
                      id: r.id,
                      label: <AspectLabel id={r.id} label={r.label} />,
                    }))}
                    value={aspect}
                    onChange={setAspect}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <span className="block text-label font-medium text-cv-text-primary">
                    Duration
                  </span>
                  <SegmentedControl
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
                </div>
              </div>
              <div className="mt-4"><NarrationLanguageRow value={narrationLocale} onClick={() => setPicker("language")} /></div>
            </FormSection>

            <FormSection
              title="Audio & captions"
            >
              <div className="flex flex-col gap-2">
                {isStory ? (
                  <p className="text-caption text-cv-text-secondary">Stories use one ElevenLabs voice for your character across every shot, in any language.</p>
                ) : null}
                {isPipelineV2 && !isStory ? (
                  <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Voice">
                    <OptionCard
                      selected={usesPrunaVoice}
                      onSelect={() => setVoiceEngine("pruna")}
                      title="CreatVid voice"
                      description={prunaLanguage
                        ? "Spoken by the video model itself: lip sync is generated with the speech."
                        : "Not available in this language yet."}
                      meta="Best lip sync"
                    />
                    <OptionCard
                      selected={!usesPrunaVoice}
                      onSelect={() => setVoiceEngine("elevenlabs")}
                      title="ElevenLabs voice"
                      description="Choose from the full ElevenLabs library and every language."
                    />
                  </div>
                ) : null}
                {isPipelineV2 && !isStory && voiceEngine === "pruna" && !prunaLanguage ? (
                  <p className="text-caption text-cv-text-secondary">CreatVid voices speak English, Spanish, French, German, Italian, Portuguese (Brazil), Japanese, Korean and Hindi. This language uses an ElevenLabs voice.</p>
                ) : null}
                {isTalkingCharacter && !isPipelineV2 ? (
                  <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Voice source">
                    {[
                      {
                        id: "manual" as const,
                        label: "Manual voiceover",
                        description: "Use ElevenLabs voice preview and attach it with video.",
                      },
                      {
                        id: "video" as const,
                        label: "Voice from video",
                        description: "Let Video Model generate speech/audio from the script.",
                      },
                    ].filter((option) => option.id !== "video" || new Intl.Locale(narrationLocale).language === "en").map((option) => (
                      <OptionCard
                        key={option.id}
                        selected={voiceSource === option.id}
                        onSelect={() => setVoiceSource(option.id)}
                        title={option.label}
                        description={option.description}
                      />
                    ))}
                  </div>
                ) : null}
                {isTalkingCharacter && !isPipelineV2 && new Intl.Locale(narrationLocale).language !== "en" ? (
                  <p className="text-caption text-cv-text-secondary">Non-English speech uses ElevenLabs voice-driven lip-sync. Video-model speech is currently English only.</p>
                ) : null}

                <SettingGrid>
                  {usesPrunaVoice ? (
                    <SettingRow
                      icon={Mic}
                      label="Voice"
                      value={selectedPrunaVoice.name}
                      detail={`${selectedPrunaVoice.gender} · ${selectedPrunaVoice.style} · ${prunaLanguage}`}
                      actionLabel="Change voice"
                      onClick={() => setPicker("pruna-voice")}
                    />
                  ) : (!isTalkingCharacter || effectiveVoiceSource === "manual") ? (
                    <SettingRow
                      icon={Mic}
                      label="Voice"
                      value={selectedVoice?.label ?? "Pick a UGC voice"}
                      detail={voiceMeta}
                      actionLabel="Change voice"
                      onClick={() => setPicker("voice")}
                    />
                  ) : null}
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
                  {isPipelineV2 ? (
                    <SettingRow
                      icon={Settings2}
                      label="Motion"
                      value={transitionChoiceLabel(transitionPreset, transitionMode)}
                      detail={transitionSound ? "Camera cuts · sound on" : "Camera cuts"}
                      actionLabel="Change motion"
                      onClick={() => setPicker("motion")}
                    />
                  ) : null}
                </SettingGrid>
                {(!isTalkingCharacter || effectiveVoiceSource === "manual") ? (
                  <div className="mt-3 border-t border-cv-border pt-5">
                    <VoiceDeliveryField value={voiceDeliveryStyle} onChange={onVoiceDeliveryChange} />
                  </div>
                ) : null}
              </div>
            </FormSection>
              </div>

            <GenerateBar
              estimateCredits={creditEstimate.total}
              balance={creditBalance}
              meta={`${isPipelineV2 ? durationChoiceLabel(durationChoice, false) : `${durationSeconds}s`} · ${aspect}`}
              hint={generateHint}
              hintTone={generateHintTone}
              pending={isGeneratePending || isEstimatingDuration}
              disabled={!canSubmit}
              onGenerate={onGenerateVideoClick}
              onPreview={() => window.dispatchEvent(new Event("cv:open-preview"))}
            />
          </div>
        </div>

         <aside className="hidden min-h-0 xl:block">
                  <div className="cv-scrollbar-dashboard sticky top-0 max-h-[calc(100dvh-8.5rem)] space-y-3 overflow-y-auto pb-6 pr-0.5">
                    <div className={cn(MONO_KICKER_CLASS, "flex items-baseline justify-between")}>
                      <span>Sample</span>
                      <span className="text-cv-text-secondary">
                        {isTalkingCharacter
                          ? "3D character"
                          : "UGC"}{" "}
                      </span>
                    </div>
                    <VideoPreviewPanel
                aspect={aspect}
                durationSeconds={durationSeconds}
                exampleKey={isTalkingCharacter ? "talking-character" : "avatar"}
              />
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
        icon={Mic}
        title={isTalkingCharacter ? "Manual voiceover" : "UGC voice"}
        description={
          isTalkingCharacter
            ? "Preview narrator voices before choosing the audio for character animation."
            : "Preview UGC voices before choosing the lip-sync source."
        }
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="space-y-3 border-b border-cv-border pb-4">
            <div className="space-y-4 rounded-lg border border-cv-border bg-cv-bg-deep/50 p-3 sm:p-4">
              <NarrationLanguageBar value={narrationLocale} onChange={openLanguageFromVoicePicker} />
              <div className="border-t border-cv-border pt-4">
                <VoiceDeliveryField value={voiceDeliveryStyle} onChange={onVoiceDeliveryChange} />
              </div>
            </div>
            <label className="flex h-10 items-center gap-2.5 rounded-md border border-cv-border bg-cv-bg-deep px-3 transition-[border-color,box-shadow] duration-fast hover:border-cv-border-strong focus-within:border-cv-border-strong focus-within:ring-3 focus-within:ring-cv-accent/35">
              <Search className="h-4 w-4 shrink-0 text-cv-text-tertiary" aria-hidden />
              <input
                value={voiceSearch}
                onChange={(e) => setVoiceSearch(e.target.value)}
                placeholder="Search UGC voices"
                className="w-full bg-transparent text-body text-cv-text-primary outline-none pointer-coarse:text-base placeholder:text-cv-text-tertiary"
              />
            </label>
            {voicePreviewError ? (
              <p role="alert" className="rounded-lg border border-cv-danger/30 bg-cv-danger/8 px-3 py-2 text-caption text-cv-danger">
                {voicePreviewError}
              </p>
            ) : null}
            {voiceCatalogError ? <p role="alert" className="text-caption text-cv-danger">{voiceCatalogError} <button type="button" className="underline" onClick={() => setVoiceRefreshKey((key) => key + 1)}>Retry</button></p> : null}
          </div>

          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto pr-1 pt-4">
            <ul className="space-y-2 sm:space-y-2.5">
              {isVoiceOptionsLoading ? <li className="text-body text-cv-text-secondary">Loading voices…</li> : null}
              {!isVoiceOptionsLoading && filteredVoices.length === 0 ? <li className="text-body text-cv-text-secondary">No voices match your search.</li> : null}
              {filteredVoices.map((voice) => {
                const selected = selectedVoiceId === voice.voiceId;
                const isPlaying = activeVoiceId === voice.voiceId;
                const isLoading = voicePreviewLoadingId === voice.voiceId;
                return (
                  <li
                    key={voice.id}
                    className={cn(
                      "flex w-full items-stretch gap-3 rounded-lg border p-4 text-left transition-colors duration-fast ease-cv sm:gap-4",
                      selected
                        ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)]"
                        : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong hover:bg-cv-bg-elevated",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedVoiceId(voice.voiceId)}
                      className="flex min-w-0 flex-1 flex-col gap-1 rounded-sm py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                    >
                      <span className="flex items-center gap-2 text-body font-semibold text-cv-text-primary">
                        {voice.label}
                        {isPlaying ? <PlayingBars label="Playing preview" /> : null}
                      </span>
                      <span className="text-caption capitalize text-cv-text-tertiary">
                        {voice.tag}
                      </span>
                      <span className="text-body text-cv-text-secondary">
                        {voice.description}
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-col items-center justify-center gap-1">
                      <PreviewButton
                        isPlaying={isPlaying}
                        loading={isLoading}
                        disabled={Boolean(voicePreviewLoadingId && !isLoading)}
                        ariaLabel={`${isPlaying ? "Pause" : "Play"} preview: ${voice.label}`}
                        onClick={() => {
                          void toggleVoicePreview(voice);
                        }}
                      />
                      {selected ? (
                        <span className="text-caption font-medium text-cv-accent">
                          Selected
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="sticky -bottom-4 -mx-4 -mb-4 mt-4 flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 py-3 sm:-bottom-5 sm:-mx-6 sm:-mb-5 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <p className={MONO_KICKER_CLASS}>
                Selected voice
              </p>
              <p className="mt-0.5 truncate text-body font-semibold text-cv-text-primary">
                {selectedVoice?.label ?? "Pick a UGC voice"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicker(null)}
              className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 sm:min-h-10" })}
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
        icon={Music}
        title="Background music"
        description="Preview a style example; the final instrumental is generated for your video and may sound different."
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="space-y-3 border-b border-cv-border pb-4">
            <label className="flex h-10 items-center gap-2.5 rounded-md border border-cv-border bg-cv-bg-deep px-3 transition-[border-color,box-shadow] duration-fast hover:border-cv-border-strong focus-within:border-cv-border-strong focus-within:ring-3 focus-within:ring-cv-accent/35">
              <Search className="h-4 w-4 shrink-0 text-cv-text-tertiary" aria-hidden />
              <input
                value={musicSearch}
                onChange={(e) => setMusicSearch(e.target.value)}
                placeholder="Search by title, mood, BPM, or vibe"
                className="w-full bg-transparent text-body text-cv-text-primary outline-none pointer-coarse:text-base placeholder:text-cv-text-tertiary"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setMusicMoodFilter("all")}
                className={cn(
                  "inline-flex h-8 items-center rounded-full border px-3 text-label font-medium transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                  musicMoodFilter === "all"
                    ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)] text-cv-text-primary"
                    : "border-cv-border bg-cv-bg-card text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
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
                    "inline-flex h-8 items-center rounded-full border px-3 text-label font-medium transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                    musicMoodFilter === mood
                      ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)] text-cv-text-primary"
                      : "border-cv-border bg-cv-bg-card text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
                  )}
                >
                  {mood}
                </button>
              ))}
            </div>
            <div className="rounded-lg border border-cv-border bg-cv-bg-deep/50 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-label font-medium text-cv-text-primary">
                    Music volume
                  </p>
                  <p className="mt-0.5 text-caption text-cv-text-tertiary">
                    Mixed under voiceover and looped through the full render.
                  </p>
                </div>
                <span className="font-mono text-label font-semibold tabular-nums text-cv-text-primary">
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
                  setMusicSettings((current) => ({ ...current, volume: Number(e.target.value) / 100 }))
                }
                className="mt-3 w-full accent-cv-accent"
              />
            </div>
            {isPipelineV2 ? (
              <MusicSourceField
                value={musicSettings.source ?? "ai"}
                disabled={!musicId}
                onChange={(source) => setMusicSettings((current) => ({ ...current, source }))}
              />
            ) : null}
            <MusicDirectionFields value={musicSettings.palette ?? {}} disabled={!musicId || (isPipelineV2 && musicSettings.source === "library")}
              onChange={(palette) => setMusicSettings((current) => ({ ...current, palette }))} />
            {musicPreviewError ? (
              <p role="alert" className="rounded-lg border border-cv-danger/30 bg-cv-danger/8 px-3 py-2 text-caption text-cv-danger">
                {musicPreviewError}
              </p>
            ) : null}
          </div>

          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto pr-1 pt-4">
            <ul className="space-y-2 sm:space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setMusicId(null);
                    stopMusicPreview();
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg border p-4 text-left transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                    musicId === null
                      ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)]"
                      : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong hover:bg-cv-bg-elevated",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-text-tertiary">
                      <Music className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-body font-semibold text-cv-text-primary">
                        No background music
                      </span>
                      <span className="text-caption text-cv-text-tertiary">
                        Voice only - clean UGC delivery.
                      </span>
                    </span>
                  </span>
                  {musicId === null ? (
                    <span className="text-caption font-medium text-cv-accent">
                      Selected
                    </span>
                  ) : null}
                </button>
              </li>

              {filteredMusicTracks.map((track) => {
                const selected = musicId === track.id;
                const isPlaying = activeMusicId === track.id;
                const isLoading = musicPreviewLoadingId === track.id;
                return (
                  <li
                    key={track.id}
                    className={cn(
                      "flex w-full items-stretch gap-3 rounded-lg border p-4 text-left transition-colors duration-fast ease-cv sm:gap-4",
                      selected
                        ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)]"
                        : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong hover:bg-cv-bg-elevated",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setMusicId(track.id)}
                      className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-sm py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-body font-semibold text-cv-text-primary">
                          {track.title}
                        </span>
                        {isPlaying ? <PlayingBars label="Playing music preview" /> : null}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 text-caption font-medium text-cv-text-tertiary">
                        <span className="rounded-full border border-cv-border bg-cv-bg-deep px-2 py-0.5 capitalize text-cv-text-secondary">
                          {track.mood}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-cv-border bg-cv-bg-deep px-2 py-0.5 font-mono tabular-nums">
                          <Gauge className="h-3 w-3" aria-hidden />
                          {track.bpm} BPM
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-cv-border bg-cv-bg-deep px-2 py-0.5">
                          <AudioWaveform className="h-3 w-3" aria-hidden />
                          {INTENSITY_LABEL[track.intensity]}
                        </span>
                      </span>
                      <span className="text-body text-cv-text-secondary">
                        {track.description}
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-col items-center justify-center gap-1">
                      <PreviewButton
                        isPlaying={isPlaying}
                        loading={isLoading}
                        disabled={Boolean(musicPreviewLoadingId && !isLoading)}
                        ariaLabel={`${isPlaying ? "Pause" : "Play"} preview: ${track.title}`}
                        onClick={() => {
                          void toggleMusicPreview(track);
                        }}
                      />
                      {selected ? (
                        <span className="shrink-0 text-caption font-medium text-cv-accent">
                          Selected
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="sticky -bottom-4 -mx-4 -mb-4 mt-4 flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 py-3 sm:-bottom-5 sm:-mx-6 sm:-mb-5 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <p className={MONO_KICKER_CLASS}>
                Selected
              </p>
              <p className="mt-0.5 truncate text-body font-semibold text-cv-text-primary">
                {selectedMusicTrack ? selectedMusicTrack.title : "No background music"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                stopMusicPreview();
                setPicker(null);
              }}
              className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 sm:min-h-10" })}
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
        icon={Captions}
        title="Captions"
        description="Choose a caption style, placement, size, and readable color pair."
      >
        {isPipelineV2 ? (
          <CaptionPickerV2
            styleId={captionId}
            onStyleChange={setCaptionId}
            settings={captionSettings}
            onSettingsChange={setCaptionSettings}
            aspect={aspect}
            locale={narrationLocale}
            onDone={() => setPicker(null)}
          />
        ) : (
          <CaptionPickerContent
            styleId={captionId}
            onStyleChange={setCaptionId}
            settings={captionSettings}
            onSettingsChange={setCaptionSettings}
            aspect={aspect}
            locale={narrationLocale}
            onDone={() => setPicker(null)}
          />
        )}
      </PickerModal>

      <PickerModal
        open={picker === "pruna-voice"}
        onClose={() => setPicker(null)}
        size="wide"
        icon={Mic}
        title="CreatVid voices"
        description="Spoken by the same model that animates your presenter, so the lips match the speech."
      >
        <div className="flex h-full min-h-0 flex-col gap-4">
          <PrunaVoicePicker value={prunaVoice} onChange={setPrunaVoice} />
          <div className="sticky -bottom-4 -mx-4 -mb-4 mt-auto flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 py-3 sm:-bottom-5 sm:-mx-6 sm:-mb-5 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <p className={MONO_KICKER_CLASS}>Selected voice</p>
              <p className="mt-0.5 truncate text-body font-semibold text-cv-text-primary">
                {selectedPrunaVoice.name} · {selectedPrunaVoice.style}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicker(null)}
              className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 sm:min-h-10" })}
            >
              Use this voice
            </button>
          </div>
        </div>
      </PickerModal>

      <AutoDurationConfirm
        durationSeconds={autoDurationConfirm}
        credits={creditEstimate.total}
        onClose={() => {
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
        open={picker === "motion"}
        onClose={() => setPicker(null)}
        size="wide"
        icon={Settings2}
        title="Visual motion"
        description="How the camera moves between shots of your presenter."
      >
        <div className="flex h-full min-h-0 flex-col gap-4">
          <TransitionPresetGrid
            value={transitionPreset}
            onChange={setTransitionPreset}
            mode={transitionMode}
          />
          <div className="border-t border-cv-border pt-4">
            <ToggleRow
              label="Transition sound"
              description="Soft whoosh on each camera change"
              checked={transitionSound}
              onChange={setTransitionSound}
            />
          </div>
          <div className="sticky -bottom-4 -mx-4 -mb-4 mt-auto flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 py-3 sm:-bottom-5 sm:-mx-6 sm:-mb-5 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <p className={MONO_KICKER_CLASS}>Selected motion</p>
              <p className="mt-0.5 truncate text-body font-semibold text-cv-text-primary">
                {transitionChoiceLabel(transitionPreset, transitionMode)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicker(null)}
              className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 sm:min-h-10" })}
            >
              Use motion
            </button>
          </div>
        </div>
      </PickerModal>

      <PickerModal
        open={picker === "language"}
        onClose={closeLanguagePicker}
        size="wide"
        icon={Languages}
        title="Narration language"
        description="The script, voiceover, and captions are written in this language. Voices refresh to match."
      >
        <NarrationLanguagePickerContent
          value={narrationLocale}
          onChange={onNarrationLocaleChange}
          family={isTalkingCharacter ? "talking_character" : "avatar"}
          onDone={closeLanguagePicker}
        />
      </PickerModal>

      {/* Preview slide-over - opened from the "Preview" button in the Create tabs row */}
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
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cv-text-tertiary" aria-hidden />
              <h2 className="text-title font-semibold text-cv-text-primary">Preview</h2>
            </div>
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
              aspect={aspect}
              durationSeconds={durationSeconds}
              exampleKey={isTalkingCharacter ? "talking-character" : "avatar"}
            />
          </div>
        </aside>
      </div>
      ) : null}
    </>
  );
}
