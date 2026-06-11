"use client";

import { requestAvatarVideoGeneration } from "@/app/dashboard/create/avatar/actions";
import { VideoPreviewPanel } from "@/app/dashboard/components/faceless/VideoPreviewPanel";
import { cn } from "@/lib/utils";
import {
  ASPECT_RATIOS,
  CAPTION_OPTIONS,
  DEFAULT_CAPTION_SETTINGS,
  DEFAULT_MUSIC_SETTINGS,
  DURATION_OPTIONS,
  getMusicTrackById,
  MUSIC_LIBRARY,
  MUSIC_NONE_ID,
  type AspectRatioId,
  type CaptionSettings,
  type DurationSecondsId,
  type MusicSettings,
} from "../faceless/constants";
import {
  AVATAR_QUALITY_OPTIONS,
  AVATAR_STYLE_OPTIONS,
  UGC_AVATAR_VOICES,
  type AvatarPresetId,
  type AvatarQualityId,
} from "./constants";
import {
  Captions,
  Check,
  Loader2,
  Mic,
  Music,
  RectangleHorizontal,
  Smartphone,
  Square,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";

const aspectIcons = {
  "9:16": Smartphone,
  "16:9": RectangleHorizontal,
  "1:1": Square,
} as const;

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface/70 p-5 sm:p-6">
      <div className="mb-4">
        <h2 className="text-sm font-semibold tracking-tight text-cv-text-primary">{title}</h2>
        {description ? (
          <p className="mt-1 text-xs leading-relaxed text-cv-text-tertiary">
            {description}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function AvatarVideoForm(): React.ReactElement {
  const briefFieldId = useId();
  const scriptToggleId = useId();
  const router = useRouter();
  const [scriptMode, setScriptMode] = useState(false);
  const [brief, setBrief] = useState("");
  const [avatarPresetId, setAvatarPresetId] = useState<AvatarPresetId>(
    AVATAR_STYLE_OPTIONS[0]?.id ?? "ugc-founder",
  );
  const [avatarQuality, setAvatarQuality] = useState<AvatarQualityId>("high");
  const [aspect, setAspect] = useState<AspectRatioId>("9:16");
  const [durationSeconds, setDurationSeconds] = useState<DurationSecondsId>(60);
  const [voiceId, setVoiceId] = useState(UGC_AVATAR_VOICES[0]?.voiceId ?? "");
  const [musicId, setMusicId] = useState<string | null>(null);
  const [musicSettings, setMusicSettings] = useState<MusicSettings>(
    DEFAULT_MUSIC_SETTINGS,
  );
  const [captionId, setCaptionId] = useState<string>("off");
  const [captionSettings] = useState<CaptionSettings>(DEFAULT_CAPTION_SETTINGS);
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);
  const [isGeneratePending, startGenerateTransition] = useTransition();

  const selectedAvatar = useMemo(
    () => AVATAR_STYLE_OPTIONS.find((avatar) => avatar.id === avatarPresetId),
    [avatarPresetId],
  );
  const selectedMusic = getMusicTrackById(musicId);
  const selectedCaption = CAPTION_OPTIONS.find((caption) => caption.id === captionId);

  function handleGenerate(): void {
    setGenerateMessage(null);
    const trimmed = brief.trim();
    if (trimmed.length < 8) {
      setGenerateMessage("Add a stronger avatar video brief before generating.");
      return;
    }
    if (!voiceId) {
      setGenerateMessage("Pick a UGC voice for the avatar.");
      return;
    }

    startGenerateTransition(() => {
      void (async () => {
        const result = await requestAvatarVideoGeneration({
          prompt: trimmed,
          avatarPresetId,
          avatarQuality,
          durationSeconds,
          aspect,
          scriptMode,
          elevenLabsVoiceId: voiceId,
          musicTrackId: musicId ?? MUSIC_NONE_ID,
          musicSettings,
          captionStyleId: captionId,
          captionSettings,
        });
        if (!result.ok) {
          setGenerateMessage(result.error);
          return;
        }
        router.push(`/dashboard/history?highlight=${result.generationId}`);
      })();
    });
  }

  return (
    <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-5">
          <FormSection
            title="Describe your avatar video"
            description="Write a UGC-style brief or paste an exact script. We generate the voice, lip-synced avatar video, optional music, and final Remotion render."
          >
            <label htmlFor={briefFieldId} className="sr-only">
              Avatar video brief
            </label>
            <textarea
              id={briefFieldId}
              rows={7}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="e.g. 60-second UGC ad for an AI note-taking app, friendly female creator, casual selfie style, strong hook, 3 benefits, soft CTA..."
              className="w-full resize-y rounded-xl border border-cv-border bg-cv-bg-elevated px-4 py-3 text-sm text-cv-text-primary placeholder:text-cv-text-tertiary transition focus:border-cv-border-strong focus:outline-none focus:ring-2 focus:ring-cv-gold/25"
            />
            <button
              type="button"
              id={scriptToggleId}
              onClick={() => setScriptMode((prev) => !prev)}
              className={cn(
                "mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                scriptMode
                  ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                  : "border-cv-border bg-cv-bg-elevated/60 text-cv-text-secondary hover:border-cv-border-strong",
              )}
            >
              {scriptMode ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
              Treat this as my exact script
            </button>
          </FormSection>

          <FormSection
            title="Avatar style"
            description="Preset photos should live in your R2 bucket under avatars/. The selected image becomes the first frame for Pruna p-video-avatar."
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {AVATAR_STYLE_OPTIONS.map((avatar) => {
                const selected = avatarPresetId === avatar.id;
                return (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() => setAvatarPresetId(avatar.id)}
                    className={cn(
                      "overflow-hidden rounded-2xl border bg-cv-bg-elevated/50 text-left transition",
                      selected
                        ? "border-cv-border-strong ring-1 ring-cv-gold-bright/60"
                        : "border-cv-border hover:border-cv-border-strong",
                    )}
                  >
                    <div className="aspect-[4/5] bg-cv-bg-deep">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={avatar.previewUrl}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-cv-text-primary">
                          {avatar.label}
                        </p>
                        {selected ? (
                          <span className="rounded-full bg-cv-gold-subtle px-2 py-0.5 text-[10px] font-semibold text-cv-gold-bright">
                            Selected
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-cv-gold-muted">
                        {avatar.tag}
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-cv-text-tertiary">
                        {avatar.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </FormSection>

          <FormSection title="Avatar video quality">
            <div className="grid gap-3 sm:grid-cols-2">
              {AVATAR_QUALITY_OPTIONS.map((option) => {
                const selected = avatarQuality === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setAvatarQuality(option.id)}
                    className={cn(
                      "rounded-xl border p-4 text-left transition",
                      selected
                        ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                        : "border-cv-border bg-cv-bg-elevated/50 hover:border-cv-border-strong",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-cv-text-primary">
                          {option.label}
                        </p>
                        <p className="mt-1 text-xs text-cv-text-tertiary">
                          {option.description}
                        </p>
                      </div>
                      <span className="rounded-full border border-cv-border bg-cv-bg-deep px-2 py-1 text-[11px] text-cv-text-secondary">
                        {option.resolutionLabel}
                      </span>
                    </div>
                    <p className="mt-3 text-[11px] text-cv-gold-muted">
                      {option.modelLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </FormSection>

          <FormSection title="Format">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="grid grid-cols-3 gap-2">
                {ASPECT_RATIOS.map((option) => {
                  const Icon = aspectIcons[option.id];
                  const selected = aspect === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setAspect(option.id)}
                      className={cn(
                        "rounded-xl border p-3 text-left transition",
                        selected
                          ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                          : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                      )}
                    >
                      <Icon className="mb-2 h-4 w-4" aria-hidden />
                      <span className="block text-xs font-semibold">{option.label}</span>
                      <span className="mt-1 block text-[10px] text-cv-text-tertiary">
                        {option.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {DURATION_OPTIONS.map((option) => {
                  const selected = durationSeconds === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setDurationSeconds(option.id)}
                      className={cn(
                        "rounded-xl border p-3 text-left transition",
                        selected
                          ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright"
                          : "border-cv-border bg-cv-bg-elevated/50 text-cv-text-secondary hover:border-cv-border-strong",
                      )}
                    >
                      <span className="block text-xs font-semibold">{option.label}</span>
                      <span className="mt-1 block text-[10px] text-cv-text-tertiary">
                        {option.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </FormSection>

          <FormSection
            title="Voiceover"
            description="UGC-friendly ElevenLabs voices. Avatar video requires a voice so the model can lip-sync from the generated audio."
          >
            <div className="grid gap-2 sm:grid-cols-2">
              {UGC_AVATAR_VOICES.map((voice) => {
                const selected = voiceId === voice.voiceId;
                return (
                  <button
                    key={voice.id}
                    type="button"
                    onClick={() => setVoiceId(voice.voiceId)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition",
                      selected
                        ? "border-cv-border-strong bg-cv-gold-subtle ring-1 ring-cv-gold-muted"
                        : "border-cv-border bg-cv-bg-elevated/50 hover:border-cv-border-strong",
                    )}
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold text-cv-text-primary">
                      <Mic className="h-4 w-4 text-cv-gold-bright" aria-hidden />
                      {voice.label}
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-cv-gold-muted">
                      {voice.tag}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-cv-text-tertiary">
                      {voice.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </FormSection>

          <FormSection title="Music & captions">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block rounded-xl border border-cv-border bg-cv-bg-elevated/50 p-3">
                <span className="flex items-center gap-2 text-xs font-semibold text-cv-text-primary">
                  <Music className="h-4 w-4 text-cv-gold-bright" aria-hidden />
                  Background music
                </span>
                <select
                  value={musicId ?? MUSIC_NONE_ID}
                  onChange={(e) =>
                    setMusicId(e.target.value === MUSIC_NONE_ID ? null : e.target.value)
                  }
                  className="mt-2 w-full rounded-lg border border-cv-border bg-cv-bg-deep px-3 py-2 text-sm text-cv-text-primary focus:border-cv-border-strong focus:outline-none"
                >
                  <option value={MUSIC_NONE_ID}>No background music</option>
                  {MUSIC_LIBRARY.map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.title} - {track.mood}
                    </option>
                  ))}
                </select>
                {musicId ? (
                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-cv-text-tertiary">
                      <span>Volume</span>
                      <span>{Math.round(musicSettings.volume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={5}
                      value={Math.round(musicSettings.volume * 100)}
                      onChange={(e) =>
                        setMusicSettings({ volume: Number(e.target.value) / 100 })
                      }
                      className="mt-2 w-full accent-cv-gold"
                    />
                  </div>
                ) : null}
              </label>

              <label className="block rounded-xl border border-cv-border bg-cv-bg-elevated/50 p-3">
                <span className="flex items-center gap-2 text-xs font-semibold text-cv-text-primary">
                  <Captions className="h-4 w-4 text-cv-gold-bright" aria-hidden />
                  Captions
                </span>
                <select
                  value={captionId}
                  onChange={(e) => setCaptionId(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-cv-border bg-cv-bg-deep px-3 py-2 text-sm text-cv-text-primary focus:border-cv-border-strong focus:outline-none"
                >
                  {CAPTION_OPTIONS.map((caption) => (
                    <option key={caption.id} value={caption.id}>
                      {caption.label}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-cv-text-tertiary">
                  Defaults to no captions for avatar videos. You can still enable any existing preset.
                </p>
              </label>
            </div>
          </FormSection>
        </div>

        <aside className="xl:sticky xl:top-4 xl:self-start">
          <VideoPreviewPanel aspect={aspect} durationSeconds={durationSeconds} />
          <div className="mt-5 rounded-2xl border border-cv-border bg-cv-bg-surface/90 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-cv-text-primary">
              <Sparkles className="h-4 w-4 text-cv-gold-bright" aria-hidden />
              Avatar setup
            </div>
            <dl className="mt-4 space-y-2 text-xs text-cv-text-secondary">
              <div className="flex justify-between gap-3">
                <dt>Avatar</dt>
                <dd className="text-right text-cv-text-primary">
                  {selectedAvatar?.label ?? "Avatar"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Quality</dt>
                <dd className="text-right text-cv-text-primary">
                  {avatarQuality === "ultra_high" ? "1080p" : "720p"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Music</dt>
                <dd className="text-right text-cv-text-primary">
                  {selectedMusic?.title ?? "None"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Captions</dt>
                <dd className="text-right text-cv-text-primary">
                  {selectedCaption?.label ?? "Off"}
                </dd>
              </div>
            </dl>
            {generateMessage ? (
              <p className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-100">
                {generateMessage}
              </p>
            ) : null}
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGeneratePending}
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-cv-gold px-5 text-sm font-semibold text-cv-bg-deep shadow-[0_0_24px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover disabled:pointer-events-none disabled:opacity-60"
            >
              {isGeneratePending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden />
              )}
              Generate avatar video
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
