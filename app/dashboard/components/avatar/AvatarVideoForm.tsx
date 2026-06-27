"use client";

import { requestAvatarVideoGeneration } from "@/app/dashboard/create/avatar/actions";
import { requestTalkingCharacterVideoGeneration } from "@/app/dashboard/create/talking-character/actions";
import { CreditEstimateCard } from "@/app/dashboard/components/CreditEstimateCard";
import { VideoPreviewPanel } from "@/app/dashboard/components/faceless/VideoPreviewPanel";
import { PickerModal } from "@/app/dashboard/components/faceless/PickerModal";
import { estimateVideoCredits } from "@/lib/billing/credits";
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
  AudioWaveform,
  Captions,
  Check,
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
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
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

const aspectIcons = {
  "9:16": Smartphone,
  "16:9": RectangleHorizontal,
  "1:1": Square,
} as const;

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
        <h2 className="text-sm font-semibold tracking-tight text-cv-text-primary">
          {title}
        </h2>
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
  );
}

export function AvatarVideoForm({
  mode = "avatar",
}: {
  mode?: FormMode;
}): React.ReactElement {
  const isTalkingCharacter = mode === "talking-character";
  const briefFieldId = useId();
  const briefHintId = useId();
  const scriptToggleId = useId();
  const router = useRouter();

  const [scriptMode, setScriptMode] = useState(false);
  const [brief, setBrief] = useState("");
  const [avatarOptions, setAvatarOptions] = useState<AvatarStyleOption[]>([]);
  const [avatarPresetId, setAvatarPresetId] = useState("");
  const [isAvatarOptionsLoading, setIsAvatarOptionsLoading] = useState(true);
  const [avatarOptionsError, setAvatarOptionsError] = useState<string | null>(null);
  const [avatarQuality, setAvatarQuality] = useState<AvatarQualityId>("high");
  const [voiceSource, setVoiceSource] = useState<VoiceSource>("manual");
  const [aspect, setAspect] = useState<AspectRatioId>("9:16");
  const [durationSeconds, setDurationSeconds] = useState<DurationSecondsId>(60);
  const [selectedVoiceId, setSelectedVoiceId] = useState(
    UGC_AVATAR_VOICES[0]?.voiceId ?? "",
  );
  const [musicId, setMusicId] = useState<string | null>(null);
  const [musicSettings, setMusicSettings] =
    useState<MusicSettings>(DEFAULT_MUSIC_SETTINGS);
  const [captionId, setCaptionId] = useState<string>("off");
  const [captionSettings, setCaptionSettings] =
    useState<CaptionSettings>(DEFAULT_CAPTION_SETTINGS);
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);
  const [isGeneratePending, startGenerateTransition] = useTransition();

  const [voiceSearch, setVoiceSearch] = useState("");
  const [activeVoiceId, setActiveVoiceId] = useState<string | null>(null);
  const [voicePreviewLoadingId, setVoicePreviewLoadingId] = useState<string | null>(null);
  const [voicePreviewError, setVoicePreviewError] = useState<string | null>(null);
  const voicePreviewAudioRef = useRef<HTMLAudioElement | null>(null);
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
          throw new Error(err?.error || "Could not load avatar images from R2.");
        }
        const data = (await res.json()) as { avatars?: AvatarStyleOption[] };
        const avatars = Array.isArray(data.avatars) ? data.avatars : [];
        if (cancelled) return;
        setAvatarOptions(avatars);
        setAvatarPresetId((current) => current || avatars[0]?.id || "");
      } catch (error) {
        if (cancelled) return;
        setAvatarOptionsError(
          error instanceof Error ? error.message : "Could not load avatar images.",
        );
      } finally {
        if (!cancelled) setIsAvatarOptionsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isTalkingCharacter]);

  useEffect(() => {
    const voiceCache = voicePreviewCacheRef.current;
    const musicCache = musicPreviewCacheRef.current;
    const voiceAudio = voicePreviewAudioRef.current;
    const musicAudio = musicPreviewAudioRef.current;
    return () => {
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

  const selectedVoice = UGC_AVATAR_VOICES.find((voice) => voice.voiceId === selectedVoiceId);
  const selectedMusicTrack = getMusicTrackById(musicId) ?? null;
  const caption = CAPTION_OPTIONS.find((c) => c.id === captionId) ?? CAPTION_OPTIONS[0];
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
    if (!q) return UGC_AVATAR_VOICES;
    return UGC_AVATAR_VOICES.filter((voice) =>
      [voice.label, voice.tag, voice.description].join(" ").toLowerCase().includes(q),
    );
  }, [voiceSearch]);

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

  async function toggleVoicePreview(voice: (typeof UGC_AVATAR_VOICES)[number]): Promise<void> {
    setVoicePreviewError(null);
    musicPreviewAudioRef.current?.pause();
    const audio = voicePreviewAudioRef.current;
    if (!audio) return;

    if (activeVoiceId === voice.voiceId && !audio.paused) {
      audio.pause();
      return;
    }

    const cached = voicePreviewCacheRef.current.get(voice.voiceId);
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
    try {
      const res = await fetch("/api/faceless/voice-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ elevenLabsVoiceId: voice.voiceId }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(err?.error || "Could not load voice preview.");
      }
      const blob = await res.blob();
      if (blob.size === 0) throw new Error("Voice preview is empty.");
      const url = URL.createObjectURL(blob);
      voicePreviewCacheRef.current.set(voice.voiceId, url);
      audio.pause();
      audio.src = url;
      setActiveVoiceId(voice.voiceId);
      await audio.play().catch(() => {
        setActiveVoiceId(null);
        setVoicePreviewError("Tap Play again - your browser needs a direct tap.");
      });
    } catch (error) {
      setActiveVoiceId(null);
      setVoicePreviewError(
        error instanceof Error ? error.message : "Could not load voice preview.",
      );
    } finally {
      setVoicePreviewLoadingId(null);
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
    setGenerateMessage(null);
    startGenerateTransition(() => {
      void (async () => {
        const result = isTalkingCharacter
          ? await requestTalkingCharacterVideoGeneration({
              prompt: brief,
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
          setGenerateMessage(result.error);
        }
      })();
    });
  }

  return (
    <>
      <audio ref={voicePreviewAudioRef} className="hidden" playsInline preload="none" />
      <audio ref={musicPreviewAudioRef} className="hidden" playsInline preload="none" />
      <div className="flex min-h-0 flex-1 flex-col gap-5 lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(200px,280px)] lg:items-stretch lg:gap-x-8 lg:gap-y-0 xl:grid-cols-[minmax(0,1fr)_minmax(220px,300px)] xl:gap-x-10">
        <div className="flex min-h-0 min-w-0 flex-col overflow-hidden max-lg:flex-1 max-lg:min-h-0 lg:h-full lg:min-h-0">
          <div className="cv-scrollbar-dashboard min-h-0 flex-1 basis-0 space-y-6 overflow-y-auto overflow-x-hidden pr-1 sm:space-y-7">
            <FormSection
              title="Brief"
              description={
                scriptMode
                  ? isTalkingCharacter
                    ? "Paste the exact talking-character script for tighter delivery."
                    : "Paste a full avatar script for tighter timing and lip-sync."
                  : isTalkingCharacter
                    ? "Describe the 3D character, meme setup, topic, hook, voice, and CTA."
                    : "Describe the UGC video idea, product, tone, hook, and CTA."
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
                      {isTalkingCharacter
                        ? "Use this when the character should follow your exact words."
                        : "Use this when the avatar should say exactly what you paste."}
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
                        ? isTalkingCharacter
                          ? "Paste the exact talking-character script. Keep it close to the selected duration for best delivery..."
                          : "Paste the exact avatar script. Keep it close to the selected duration for best lip-sync..."
                        : isTalkingCharacter
                          ? "Example: a chaotic 3D capybara CEO explains why this app saves creators hours, with fast meme energy and a punchy CTA..."
                          : "Describe your avatar video: hook, product, audience, talking points, tone, and CTA..."
                    }
                    className="min-h-[220px] w-full resize-y rounded-xl border border-cv-border bg-cv-bg-deep/60 px-4 py-3.5 text-sm leading-relaxed text-cv-text-primary transition placeholder:text-cv-text-tertiary focus:border-cv-border-strong focus:outline-none focus:ring-2 focus:ring-cv-gold/25"
                  />
                </label>
              </div>
            </FormSection>

            {!isTalkingCharacter ? (
              <FormSection
                title="Avatar style"
                description="Loaded from your R2 avatars/ folder. Pick the presenter photo Pruna will animate."
              >
                <div className="cv-scrollbar-dashboard max-h-[380px] overflow-y-auto rounded-xl border border-cv-border bg-cv-bg-deep/40 p-2 sm:p-3">
                {isAvatarOptionsLoading ? (
                  <div className="rounded-xl border border-cv-border bg-cv-bg-elevated/50 p-4 text-sm text-cv-text-secondary">
                    Loading avatars from R2...
                  </div>
                ) : avatarOptionsError ? (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
                    {avatarOptionsError}
                  </div>
                ) : avatarOptions.length === 0 ? (
                  <div className="rounded-xl border border-cv-border bg-cv-bg-elevated/50 p-4 text-sm text-cv-text-secondary">
                    No avatar images found. Upload files like{" "}
                    <span className="font-semibold text-cv-text-primary">
                      avatars/Bea.webp
                    </span>
                    .
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {avatarOptions.map((avatar) => {
                      const selected = avatarPresetId === avatar.id;
                      return (
                        <button
                          key={avatar.id}
                          type="button"
                          onClick={() => setAvatarPresetId(avatar.id)}
                          className={cn(
                            "group overflow-hidden rounded-xl border bg-cv-bg-elevated/50 text-left transition hover:-translate-y-0.5 hover:bg-cv-bg-elevated",
                            selected
                              ? "border-cv-border-strong shadow-[0_0_18px_var(--cv-gold-glow)] ring-1 ring-cv-gold-bright/60"
                              : "border-cv-border hover:border-cv-border-strong",
                          )}
                        >
                          <div className="relative aspect-square overflow-hidden bg-[radial-gradient(circle_at_center,var(--cv-gold-subtle),transparent_62%),linear-gradient(135deg,var(--cv-bg-card),var(--cv-bg-deep))]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={avatar.imageUrl}
                              alt=""
                              className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-[1.025]"
                              loading="lazy"
                            />
                            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-cv-bg-deep/85 to-transparent" />
                            {selected ? (
                              <span className="absolute right-2 top-2 rounded-full border border-cv-gold-bright/50 bg-cv-bg-deep/80 px-2 py-1 text-[10px] font-semibold text-cv-gold-bright backdrop-blur">
                                Selected
                              </span>
                            ) : null}
                          </div>
                          <div className="p-3 pt-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-semibold text-cv-text-primary">
                                {avatar.label}
                              </p>
                            </div>
                            <p className="mt-1 truncate text-[11px] text-cv-text-tertiary">
                              {avatar.objectKey}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
                </div>
              </FormSection>
            ) : (
              <FormSection
                title="Character format"
                description="Flux 2 Max creates the original character frame, then Pruna P-Video animates it as a talking brainrot-style presenter."
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xl border border-cv-border bg-cv-bg-elevated/50 p-4">
                    <p className="text-sm font-semibold text-cv-text-primary">
                      3D talking character
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-cv-text-tertiary">
                      The prompt is shaped into a single original character with
                      readable face, mouth, and camera framing for lip-sync.
                    </p>
                  </div>
                  <div className="rounded-xl border border-cv-border bg-cv-bg-elevated/50 p-4">
                    <p className="text-sm font-semibold text-cv-text-primary">
                      Brainrot social pacing
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-cv-text-tertiary">
                      The driver prompt pushes expressive meme-ready delivery
                      while blocking captions, logos, watermarks, and random text.
                    </p>
                  </div>
                </div>
              </FormSection>
            )}

            <FormSection
              title="Video quality"
              description={
                isTalkingCharacter
                  ? "Choose Pruna P-Video output resolution. The anchor image is generated with Flux 2 Max."
                  : "Choose Pruna p-video-avatar output resolution."
              }
            >
              <fieldset className="grid gap-2 sm:grid-cols-2">
                <legend className="sr-only">
                  {isTalkingCharacter ? "Talking character video quality" : "Avatar video quality"}
                </legend>
                {AVATAR_QUALITY_OPTIONS.map((option) => {
                  const selected = avatarQuality === option.id;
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
                        name="avatar-quality"
                        value={option.id}
                        checked={selected}
                        onChange={() => setAvatarQuality(option.id)}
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
                          {isTalkingCharacter ? "Flux 2 Max + Pruna P-Video" : option.modelLabel} / {option.resolutionLabel}
                        </span>
                        <span className="mt-1.5 block text-xs leading-relaxed text-cv-text-tertiary">
                          {option.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            </FormSection>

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
                      <span className="hidden text-[10px] text-cv-text-tertiary sm:block">
                        {r.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </FormSection>

            <FormSection
              title="Duration"
              description={
                isTalkingCharacter
                  ? "Target runtime for export. Manual voice is timed by ElevenLabs; video voice is generated by Pruna."
                  : "Target runtime for export. The avatar and voice timing adapt to this length."
              }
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

            <FormSection
              title="Audio & captions"
              description={
                isTalkingCharacter
                  ? "Choose whether the character speaks with generated video audio or a manual ElevenLabs voiceover."
                  : "Use the same picker controls as faceless videos. Avatar videos require a voice for lip-sync."
              }
            >
              <div className="flex flex-col gap-2 sm:gap-3">
                {isTalkingCharacter ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[
                      {
                        id: "manual" as const,
                        label: "Manual voiceover",
                        description: "Use ElevenLabs voice preview and pass MP3 to P-Video.",
                      },
                      {
                        id: "video" as const,
                        label: "Voice from video",
                        description: "Let P-Video generate speech/audio from the script.",
                      },
                    ].map((option) => {
                      const selected = voiceSource === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => setVoiceSource(option.id)}
                          className={cn(
                            "rounded-xl border p-3.5 text-left transition",
                            selected
                              ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                              : "border-cv-border bg-cv-bg-elevated/40 hover:border-cv-border-strong",
                          )}
                        >
                          <span className="block text-sm font-semibold text-cv-text-primary">
                            {option.label}
                          </span>
                          <span className="mt-1 block text-xs leading-relaxed text-cv-text-tertiary">
                            {option.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {(!isTalkingCharacter || voiceSource === "manual") ? (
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
                          {selectedVoice?.label ?? "Pick a UGC voice"}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-medium text-cv-text-tertiary">
                      Change
                    </span>
                  </button>
                ) : null}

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
                      </span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-cv-text-tertiary">
                    Change
                  </span>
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
                  <span className="shrink-0 text-xs font-medium text-cv-text-tertiary">
                    Change
                  </span>
                </button>
              </div>
            </FormSection>
          </div>

          <div className="shrink-0 border-t border-cv-border bg-cv-bg-deep pt-3 pb-[max(0.35rem,env(safe-area-inset-bottom))] max-lg:pt-2.5 sm:pt-5 sm:pb-1">
            <div className="w-full max-w-full rounded-lg border border-cv-border bg-cv-bg-surface/90 p-3 shadow-sm max-lg:mx-auto max-lg:max-w-[min(100%,26rem)] sm:rounded-xl sm:p-5 lg:mx-0">
              <div className="mb-3 rounded-lg border border-cv-border bg-cv-bg-deep/45 px-3 py-2 text-xs text-cv-text-secondary">
                Estimated cost:{" "}
                <span className="font-semibold text-cv-gold-bright">
                  {creditEstimate.total} credits
                </span>
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-cv-text-tertiary sm:text-xs">
                    {isTalkingCharacter
                      ? "Ready when your character prompt is set"
                      : "Ready when your avatar is set"}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-cv-text-primary sm:mt-1">
                    {durationSeconds}s {aspect}{" "}
                    {isTalkingCharacter ? "talking character video" : "avatar video"} ·{" "}
                    {creditEstimate.total} credits
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!canSubmit || isGeneratePending}
                  onClick={onGenerateVideoClick}
                  className="inline-flex h-10 w-full shrink-0 touch-manipulation items-center justify-center rounded-lg bg-cv-gold px-5 text-[13px] font-semibold text-cv-bg-deep shadow-[0_0_20px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40 sm:h-11 sm:w-auto sm:min-w-[200px] sm:rounded-xl sm:px-8 sm:text-sm"
                >
                  {isGeneratePending ? "Starting..." : "Generate video"}
                </button>
              </div>
              {!canSubmit ? (
                <p className="mt-2 text-[11px] leading-snug text-cv-text-tertiary sm:mt-3 sm:text-xs">
                  {isTalkingCharacter
                    ? voiceSource === "manual"
                      ? "Add a brief and keep a manual voice selected."
                      : "Add a brief for the generated character video."
                    : "Add a brief, choose an avatar from R2, and keep a voice selected."}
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
            <VideoPreviewPanel aspect={aspect} durationSeconds={durationSeconds} />
            <div className="mt-4">
              <CreditEstimateCard estimate={creditEstimate} compact />
            </div>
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
        title={isTalkingCharacter ? "Manual voiceover" : "UGC voice"}
        description={
          isTalkingCharacter
            ? "Preview ElevenLabs voices before passing the MP3 into Pruna P-Video for lip-sync."
            : "Preview avatar-ready ElevenLabs voices before choosing the lip-sync source."
        }
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="space-y-2.5 border-b border-cv-border/70 bg-cv-bg-surface/40 pb-3">
            <label className="flex items-center gap-2 rounded-lg border border-cv-border bg-cv-bg-elevated/50 px-3 py-2">
              <Search className="h-4 w-4 text-cv-text-tertiary" aria-hidden />
              <input
                value={voiceSearch}
                onChange={(e) => setVoiceSearch(e.target.value)}
                placeholder="Search UGC voices"
                className="w-full bg-transparent text-sm text-cv-text-primary outline-none placeholder:text-cv-text-tertiary"
              />
            </label>
            {voicePreviewError ? (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-100">
                {voicePreviewError}
              </p>
            ) : null}
          </div>

          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto pr-1 pt-3">
            <ul className="space-y-2 sm:space-y-2.5">
              {filteredVoices.map((voice) => {
                const selected = selectedVoiceId === voice.voiceId;
                const isPlaying = activeVoiceId === voice.voiceId;
                const isLoading = voicePreviewLoadingId === voice.voiceId;
                return (
                  <li
                    key={voice.id}
                    className={cn(
                      "flex w-full items-stretch gap-2 rounded-xl border p-3 text-left transition sm:gap-3 sm:p-3.5",
                      selected
                        ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                        : "border-cv-border bg-cv-bg-elevated/50 hover:border-cv-border-strong hover:bg-cv-bg-elevated",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedVoiceId(voice.voiceId)}
                      className="flex min-w-0 flex-1 flex-col gap-1 rounded-lg py-0.5 text-left transition hover:opacity-95"
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-cv-text-primary">
                        {voice.label}
                        {isPlaying ? <PlayingBars label="Playing preview" /> : null}
                      </span>
                      <span className="text-[11px] font-medium uppercase tracking-wide text-cv-text-tertiary">
                        {voice.tag}
                      </span>
                      <span className="text-xs leading-relaxed text-cv-text-secondary">
                        {voice.description}
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-col items-center justify-center gap-1 border-l border-cv-border/60 pl-2 sm:pl-3">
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
                        <span className="text-[11px] font-medium text-cv-gold-bright">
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
                Selected voice
              </p>
              <p className="truncate text-sm font-semibold text-cv-text-primary">
                {selectedVoice?.label ?? "Pick a UGC voice"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicker(null)}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-cv-gold px-4 text-sm font-semibold text-cv-bg-deep shadow-[0_0_16px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover"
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
                        Voice only - clean UGC delivery.
                      </span>
                    </span>
                  </span>
                  {musicId === null ? (
                    <span className="text-[11px] font-medium text-cv-gold-bright">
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
                      </span>
                      <span className="text-xs leading-relaxed text-cv-text-secondary">
                        {track.description}
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-col items-center justify-center gap-1 border-l border-cv-border/60 pl-2 sm:pl-3">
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
                {selectedMusicTrack ? selectedMusicTrack.title : "No background music"}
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
                  className="h-8 w-10 cursor-pointer rounded border border-cv-border bg-cv-bg-deep"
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
                  className="h-8 w-10 cursor-pointer rounded border border-cv-border bg-cv-bg-deep"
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
                {caption?.label} - {captionSettings.placement}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPicker(null)}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-cv-gold px-4 text-sm font-semibold text-cv-bg-deep shadow-[0_0_16px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover"
            >
              Use captions
            </button>
          </div>
        </div>
      </PickerModal>
    </>
  );
}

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
