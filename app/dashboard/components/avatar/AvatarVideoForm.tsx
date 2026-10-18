"use client";

import { requestAvatarVideoGeneration } from "@/app/dashboard/create/avatar/actions";
import { requestTalkingCharacterVideoGeneration } from "@/app/dashboard/create/talking-character/actions";
import { VideoPreviewPanel } from "@/app/dashboard/components/faceless/VideoPreviewPanel";
import { NarrationLanguageField } from "@/app/dashboard/components/faceless/NarrationLanguageField";
import { VoiceDeliveryField } from "@/app/dashboard/components/faceless/VoiceDeliveryField";
import { MusicDirectionFields } from "@/app/dashboard/components/faceless/MusicDirectionFields";
import type { VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import { captionIsRtl, captionPreviewSample } from "@/lib/captions/locale";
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
  applyCaptionSettings,
  buildMusicPreviewPath,
  getMusicTrackById,
  type AspectRatioId,
  type CaptionPlacement,
  type CaptionSettings,
  type DurationSecondsId,
  type MusicIntensity,
  type MusicMood,
  type MusicSettings,
  type MusicTrack,
} from "../faceless/constants";
import {
  AVATAR_QUALITY_OPTIONS,
  UGC_AVATAR_VOICES,
  type AvatarQualityId,
  type AvatarStyleOption,
} from "./constants";
import {
  FormSection,
  GenerateBar,
  OptionCard,
  SegmentedControl,
  SettingGrid,
  SettingRow,
} from "@/app/dashboard/components/create/ui";
import { useCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import {
  AudioWaveform,
  Captions,
  Gauge,
  Loader2,
  Mic,
  Music,
  Pause,
  Play,
  Search,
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

type PickerKind = "voice" | "music" | "caption";
type FormMode = "avatar" | "talking-character";
type VoiceSource = "manual" | "video";
type AvatarVoiceOption = { id: string; label: string; voiceId: string; tag: string; description: string };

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

const CAPTION_TEXT_COLORS = ["#FFFFFF", "#FDE047", "#BEF264", "#DFF7FF", "#FFEDD5"]; // design-tokens-ignore: caption content colors
const CAPTION_BACKGROUND_COLORS = [
  "#7C2D12", // design-tokens-ignore
  "#1D4ED8", // design-tokens-ignore
  "transparent",
  "#000000", // design-tokens-ignore
  "#111827", // design-tokens-ignore
  "#052E16", // design-tokens-ignore
];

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
  const [selectedVoiceId, setSelectedVoiceId] = useState(
    UGC_AVATAR_VOICES[0]?.voiceId ?? "",
  );
  const [voiceOptions, setVoiceOptions] = useState<AvatarVoiceOption[]>([...UGC_AVATAR_VOICES]);
  const [isVoiceOptionsLoading, setIsVoiceOptionsLoading] = useState(false);
  const [voiceCatalogError, setVoiceCatalogError] = useState<string | null>(null);
  const [voiceRefreshKey, setVoiceRefreshKey] = useState(0);
  const [musicId, setMusicId] = useState<string | null>(null);
  const [musicSettings, setMusicSettings] =
    useState<MusicSettings>(DEFAULT_MUSIC_SETTINGS);
  const [captionId, setCaptionId] = useState<string>("off");
  const [captionSettings, setCaptionSettings] =
    useState<CaptionSettings>(DEFAULT_CAPTION_SETTINGS);
  const [picker, setPicker] = useState<PickerKind | null>(null);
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
          throw new Error(err?.error || "Could not load avatar images.");
        }
        const data = (await res.json()) as { avatars?: AvatarStyleOption[] };
        const avatars = Array.isArray(data.avatars) ? data.avatars : [];
        if (cancelled) return;
        setAvatarOptions(avatars);
        setAvatarPresetId((current) => current || avatars[0]?.id || "");
      } catch {
        if (cancelled) return;
        setAvatarOptionsError("Could not load avatar images. Try again in a moment.");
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
        const merged = new Map<string, AvatarVoiceOption>();
        for (const voice of [...voices, ...UGC_AVATAR_VOICES]) merged.set(voice.voiceId, voice);
        if (controller.signal.aborted) return;
        const next = [...merged.values()];
        setVoiceOptions(next);
        setSelectedVoiceId((current) => next.some((voice) => voice.voiceId === current) ? current : next[0]?.voiceId ?? "");
      } catch (error) {
        if (controller.signal.aborted) return;
        setVoiceOptions([...UGC_AVATAR_VOICES]);
        setSelectedVoiceId(UGC_AVATAR_VOICES[0]?.voiceId ?? "");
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
      : `${captionSettings.placement} placement · ${captionSettings.textColor}`;
  const availableMusicMoods = MUSIC_MOODS;
  const creditEstimate = useMemo(
    () =>
      isTalkingCharacter
        ? estimateVideoCredits({
            family: "talking_character",
            durationSeconds,
            aspect,
            talkingCharacterQuality: avatarQuality,
            hasVoiceover: voiceSource === "manual" && Boolean(selectedVoiceId),
            hasMusic: Boolean(musicId && musicId !== MUSIC_NONE_ID),
            hasCaptions: Boolean(captionId && captionId !== "off"),
          })
        : estimateVideoCredits({
            family: "avatar",
            durationSeconds,
            aspect,
            avatarQuality,
            hasVoiceover: Boolean(selectedVoiceId),
            hasMusic: Boolean(musicId && musicId !== MUSIC_NONE_ID),
            hasCaptions: Boolean(captionId && captionId !== "off"),
          }),
    [
      aspect,
      avatarQuality,
      captionId,
      durationSeconds,
      isTalkingCharacter,
      musicId,
      selectedVoiceId,
      voiceSource,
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

  const canSubmit =
    brief.trim().length >= 8 &&
    (isTalkingCharacter
      ? voiceSource === "video" || Boolean(selectedVoiceId)
      : Boolean(avatarPresetId) && Boolean(selectedVoiceId));
  const disabledHint = brief.trim().length < 8
    ? "Add a short brief to generate."
    : isTalkingCharacter && voiceSource === "manual" && !selectedVoiceId
      ? "Pick a manual voice."
      : !isTalkingCharacter && !avatarPresetId
        ? "Pick an avatar image."
        : !isTalkingCharacter && !selectedVoiceId
          ? "Pick an avatar voice."
          : null;
  const generateHint = generateMessage ?? disabledHint;
  const generateHintTone =
    generateMessage && !generateMessage.startsWith("Preparing") ? "error" : "muted";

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
              voiceSource,
              durationSeconds,
              aspect,
              scriptMode,
              elevenLabsVoiceId:
                voiceSource === "manual" ? selectedVoiceId : null,
              musicTrackId: musicId ?? MUSIC_NONE_ID,
              musicSettings,
              captionStyleId: captionId,
              captionSettings,
            })
          : await requestAvatarVideoGeneration({
              prompt: brief,
              narrationLocale,
              voiceDeliveryStyle,
              avatarPresetId,
              avatarQuality,
              durationSeconds,
              aspect,
              scriptMode,
              elevenLabsVoiceId: selectedVoiceId,
              musicTrackId: musicId ?? MUSIC_NONE_ID,
              musicSettings,
              captionStyleId: captionId,
              captionSettings,
            });
        if (result.ok) {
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
                        ? "Paste the exact talking-character script. Keep it close to the selected duration for best delivery..."
                        : "Paste the exact avatar script. Keep it close to the selected duration for best lip-sync..."
                      : isTalkingCharacter
                        ? "Example: a chaotic 3D capybara CEO explains why this app saves creators hours, with fast meme energy and a punchy CTA..."
                        : "Describe your avatar video: hook, product, audience, talking points, tone, and CTA..."
                  }
                  className="min-h-[140px] w-full resize-y rounded-md border border-cv-border bg-cv-bg-deep px-4 py-3 text-body-lg text-cv-text-primary transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:shadow-glow focus:outline-none"
                />
              </label>
            </FormSection>

            {!isTalkingCharacter ? (
              <FormSection
                title="Avatar"
              >
                <div className="cv-scrollbar-dashboard max-h-[min(340px,44vh)] overflow-y-auto rounded-lg border border-cv-border bg-cv-bg-deep/40 p-2">
                {isAvatarOptionsLoading ? (
                  <div className="rounded-lg border border-cv-border bg-cv-bg-card p-4 text-body text-cv-text-secondary">
                    Loading avatar images...
                  </div>
                ) : avatarOptionsError ? (
                  <div role="alert" className="rounded-lg border border-cv-danger/30 bg-cv-danger/8 p-4 text-body text-cv-danger">
                    {avatarOptionsError}
                  </div>
                ) : avatarOptions.length === 0 ? (
                  <div className="rounded-lg border border-cv-border bg-cv-bg-card p-4 text-body text-cv-text-secondary">
                    No avatar images found. Upload files like{" "}
                    <span className="font-semibold text-cv-text-primary">
                      avatars/Bea.webp
                    </span>
                    .
                  </div>
                ) : (
                  <div
                    className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
                    role="radiogroup"
                    aria-label="Avatar"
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
                            "group flex min-w-0 flex-col gap-2 rounded-lg border p-2 text-left transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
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
                    ? "Talking character video quality"
                    : "Avatar video quality"
                }
              >
                {AVATAR_QUALITY_OPTIONS.map((option) => (
                  <OptionCard
                    key={option.id}
                    selected={avatarQuality === option.id}
                    onSelect={() => setAvatarQuality(option.id)}
                    title={option.label}
                    meta={option.resolutionLabel}
                    description={option.description}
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
                      label: r.label,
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
                    options={DURATION_OPTIONS.map((d) => ({
                      id: d.id,
                      label: d.label,
                    }))}
                    value={durationSeconds}
                    onChange={setDurationSeconds}
                  />
                </div>
              </div>
              <div className="mt-4"><NarrationLanguageField value={narrationLocale} onChange={onNarrationLocaleChange} family={isTalkingCharacter ? "talking_character" : "avatar"} /></div>
            </FormSection>

            <FormSection
              title="Audio & captions"
            >
              <div className="flex flex-col gap-2">
                {isTalkingCharacter ? (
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
                {isTalkingCharacter && new Intl.Locale(narrationLocale).language !== "en" ? (
                  <p className="text-caption text-cv-text-secondary">Non-English speech uses ElevenLabs voice-driven lip-sync. Video-model speech is currently English only.</p>
                ) : null}

                <SettingGrid>
                  {(!isTalkingCharacter || voiceSource === "manual") ? (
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
                </SettingGrid>
                {(!isTalkingCharacter || voiceSource === "manual") ? <VoiceDeliveryField value={voiceDeliveryStyle} onChange={onVoiceDeliveryChange} /> : null}
              </div>
            </FormSection>
              </div>

            <GenerateBar
              estimateCredits={creditEstimate.total}
              balance={creditBalance}
              meta={`${durationSeconds}s · ${aspect}`}
              hint={generateHint}
              hintTone={generateHintTone}
              pending={isGeneratePending}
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
                          ? "Talking character"
                          : "Avatar"}{" "}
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
        title={isTalkingCharacter ? "Manual voiceover" : "UGC voice"}
        description={
          isTalkingCharacter
            ? "Preview narrator voices before choosing the audio for character animation."
            : "Preview avatar-ready voices before choosing the lip-sync source."
        }
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="space-y-3 border-b border-cv-border pb-4">
            <NarrationLanguageField value={narrationLocale} onChange={onNarrationLocaleChange} family={isTalkingCharacter ? "talking_character" : "avatar"} compact />
            <VoiceDeliveryField value={voiceDeliveryStyle} onChange={onVoiceDeliveryChange} />
            <label className="flex h-10 items-center gap-2.5 rounded-md border border-cv-border bg-cv-bg-deep px-3 transition-[border-color,box-shadow] duration-fast hover:border-cv-border-strong focus-within:border-cv-border-strong focus-within:ring-3 focus-within:ring-cv-accent/35">
              <Search className="h-4 w-4 shrink-0 text-cv-text-tertiary" aria-hidden />
              <input
                value={voiceSearch}
                onChange={(e) => setVoiceSearch(e.target.value)}
                placeholder="Search UGC voices"
                className="w-full bg-transparent text-body text-cv-text-primary outline-none placeholder:text-cv-text-tertiary"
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

          <div className="sticky bottom-0 -mx-4 mt-4 flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 pb-2 pt-3 sm:-mx-6 sm:px-6 sm:py-4">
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
                className="w-full bg-transparent text-body text-cv-text-primary outline-none placeholder:text-cv-text-tertiary"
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
            <MusicDirectionFields value={musicSettings.palette ?? {}} disabled={!musicId}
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

          <div className="sticky bottom-0 -mx-4 mt-4 flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 pb-2 pt-3 sm:-mx-6 sm:px-6 sm:py-4">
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
        title="Captions"
        description="Choose a caption preset, then tune placement and colors for the final render."
      >
        <div className="flex h-full min-h-0 flex-col gap-4">
          <div className="grid gap-4 rounded-lg border border-cv-border bg-cv-bg-deep/50 p-4 sm:grid-cols-3">
            <div>
              <p className="mb-2 text-label font-medium text-cv-text-primary">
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
                      "inline-flex h-8 items-center rounded-full border px-3 text-label font-medium transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                      captionSettings.placement === placement.id
                        ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)] text-cv-text-primary"
                        : "border-cv-border bg-cv-bg-card text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
                    )}
                  >
                    {placement.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-label font-medium text-cv-text-primary">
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
                      "size-8 rounded-full border-2 transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                      captionSettings.textColor === color
                        ? "border-cv-accent ring-2 ring-cv-accent/30"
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
                  className="size-8 cursor-pointer rounded-full border border-cv-border bg-cv-bg-deep"
                  aria-label="Pick custom caption color"
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-label font-medium text-cv-text-primary">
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
                        transparent
                          ? "Use transparent caption background"
                          : `Use ${color} background`
                      }
                      onClick={() =>
                        setCaptionSettings((prev) => ({
                          ...prev,
                          backgroundColor: color,
                        }))
                      }
                      className={cn(
                        "h-8 min-w-8 rounded-full border-2 px-2 text-caption font-medium transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                        captionSettings.backgroundColor === color
                          ? "border-cv-accent ring-2 ring-cv-accent/30"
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
                      ? "#000000" // design-tokens-ignore: color input fallback
                      : captionSettings.backgroundColor
                  }
                  onChange={(e) =>
                    setCaptionSettings((prev) => ({
                      ...prev,
                      backgroundColor: e.target.value,
                    }))
                  }
                  className="size-8 cursor-pointer rounded-full border border-cv-border bg-cv-bg-deep"
                  aria-label="Pick custom caption background"
                />
              </div>
            </div>
          </div>

          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto pr-1">
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CAPTION_OPTIONS.map((c) => {
                const selected = captionId === c.id;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setCaptionId(c.id)}
                      className={cn(
                        "flex w-full flex-col gap-3 overflow-hidden rounded-lg border p-2 text-left transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                        selected
                          ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)]"
                          : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong hover:bg-cv-bg-elevated",
                      )}
                    >
                      <CaptionPreview style={c} settings={captionSettings} locale={narrationLocale} />
                      <div className="flex items-start justify-between gap-2 px-1 pb-1">
                        <div className="min-w-0">
                          <p className="truncate text-body font-semibold text-cv-text-primary">
                            {c.label}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-caption text-cv-text-tertiary">
                            {c.description}
                          </p>
                        </div>
                        {selected ? (
                          <span className="shrink-0 rounded-full border border-cv-gold-muted bg-cv-accent-wash px-2 py-0.5 text-caption font-medium text-cv-accent">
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

          <div className="sticky bottom-0 -mx-4 mt-4 flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 pb-2 pt-3 sm:-mx-6 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <p className={MONO_KICKER_CLASS}>
                Selected captions
              </p>
              <p className="mt-0.5 truncate text-body font-semibold text-cv-text-primary">
                {caption?.label} - {captionSettings.placement}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicker(null)}
              className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 sm:min-h-10" })}
            >
              Use captions
            </button>
          </div>
        </div>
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
          className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col border-l border-cv-border-strong bg-cv-bg-elevated shadow-modal"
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

function CaptionPreview({
  style,
  settings,
  locale,
}: {
  style: import("@/lib/captions/styles").CaptionStyle;
  settings?: CaptionSettings;
  locale?: string;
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
        lang={locale}
        dir={captionIsRtl(locale) ? "rtl" : "ltr"}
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
        {locale && new Intl.Locale(locale).language !== "en" ? captionPreviewSample(locale) : style.preview.sample}
      </span>
    </div>
  );
}
