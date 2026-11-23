"use client";

import { requestAiFilmGeneration } from "@/app/dashboard/create/ai-film/actions";
import { estimateAutoDuration } from "@/app/dashboard/create/shared/estimate-duration";
import {
  AutoDurationConfirm,
  durationChoiceLabel,
  durationChoiceOptions,
  type DurationChoiceId,
  type DurationTierId,
} from "@/app/dashboard/components/create/AutoDuration";
import { captionSettingsSummaryV2 } from "@/app/dashboard/components/create/caption-summary-v2";
import { CaptionPickerV2Lazy, usePreloadCaptionPickerV2 } from "@/app/dashboard/components/create/CaptionPickerV2Lazy";
import { Composer, ComposerCounter, ComposerIdeas, PrefillNotice } from "@/app/dashboard/components/create/Composer";
import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { NarrationLanguagePickerContent, NarrationLanguageRow, type LanguagePickerCopy } from "@/app/dashboard/components/create/NarrationLanguage";
import { ReferenceSlots, type ReferenceImage } from "@/app/dashboard/components/create/ReferenceSlots";
import { openSamplePreview, SamplePreviewDrawer, SampleRail } from "@/app/dashboard/components/create/SamplePreview";
import { TileRailArrows, tileRailClasses, useTileRail } from "@/app/dashboard/components/create/TileRail";
import {
  AspectLabel,
  FormSection,
  GenerateBar,
  MediaThumb,
  OptionCard,
  SegmentedControl,
  SettingRow,
} from "@/app/dashboard/components/create/ui";
import { useCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import { ASPECT_RATIOS, CAPTION_OPTIONS, VIDEO_STYLES, type AspectRatioId } from "@/app/dashboard/components/faceless/constants";
import { PickerModal } from "@/app/dashboard/components/faceless/PickerModal";
import { AI_FILM_DEFAULT_LANGUAGE, AI_FILM_LANGUAGES } from "@/lib/ai-film/language";
import type { AiFilmPrefill } from "@/lib/ai-film/prefill";
import { estimateDialogueSeconds, shortScriptHint } from "@/lib/ai-film/script-estimate";
import { aiFilmExplicitDurationTier } from "@/lib/ai-film/duration-text";
import { LongScriptConfirm } from "@/app/dashboard/components/ai-film/LongScriptConfirm";
import { captureEvent } from "@/lib/analytics/track";
import { cn } from "@/lib/utils";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { DEFAULT_CAPTION_SETTINGS_V2, getCaptionStyleById, type CaptionSettings } from "@/lib/captions/styles";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import { Captions, Clapperboard, Languages, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";

const NO_CREDITS_BILLING_PATH = "/dashboard/billing?notice=no-credits";
const MIN_PROMPT = 8;
const styleThumbSrc = (id: string): string => dashboardAssetUrl(`video-style/${id}.webp`);

/** One-click starting points; every one is a format people post as a series. */
const IDEAS: { label: string; prompt: string }[] = [
  {
    label: "Skeleton explainer",
    prompt: "A cartoon skeleton named Bones explains to the camera what happens inside your body when you drink coffee every day, pointing at glowing organs in his ribcage. He ends with: \"Maybe switch to decaf.\"",
  },
  {
    label: "Stickman chase",
    prompt: "A stickman hero sprints across city rooftops at sunset, leaps a huge gap and shouts \"Not today!\" as a giant paper dragon swoops after him.",
  },
  {
    label: "Fruit drama",
    prompt: "Inside a fridge at night, a dramatic strawberry confronts a nervous banana: \"You told the grapes my secret?\" The banana gasps and the yogurt cups whisper to each other.",
  },
  {
    label: "Skeleton horde",
    prompt: "10 skeletons walk toward the camera through a foggy graveyard at midnight, stop together, and scream.",
  },
];

const QUALITY: { id: "high" | "ultra_high"; label: string; meta: string; description: string }[] = [
  { id: "high", label: "High", meta: "768p HD", description: "Sharp HD shots with their own dialogue and sound." },
  { id: "ultra_high", label: "Ultra", meta: "1080p", description: "Richer first frames and every shot upscaled to full HD." },
];

const LANGUAGE_PICKER_COPY: LanguagePickerCopy = {
  testedTitle: "Popular",
  testedHint: "Spoken by the video model · English is the most reliable",
  moreTitle: "More languages",
  moreHint: "Pronunciation and lip sync can vary",
  footer: "Characters speak their lines in this language, and captions follow it.",
};

function isZeroCreditError(message: string): boolean {
  return message.includes("you have 0");
}

export function AiFilmForm({ prefill, storyEngine = false }: {
  prefill: AiFilmPrefill | null;
  /** AI Film quality v3 (C1): films fill the picked length, so the length hint and long-script confirm show. */
  storyEngine?: boolean;
}): React.ReactElement {
  const router = useRouter();
  const promptId = useId();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const styleRail = useTileRail();
  const promptHintId = useId();
  const creditBalance = useCreditBalance();
  usePreloadCaptionPickerV2(true);
  const [prompt, setPrompt] = useState(prefill?.prompt ?? "");
  // Free tools (e.g. /tools/short-film-script-generator) hand off with
  // ?prompt=... Read it once on mount, only for a fresh film; the field stays
  // editable as usual.
  useEffect(() => {
    if (prefill) return;
    const incoming = new URLSearchParams(window.location.search).get("prompt")?.trim();
    if (incoming) setPrompt(incoming.slice(0, MAX_VIDEO_PROMPT_LENGTH));
  }, [prefill]);
  const [references, setReferences] = useState<ReferenceImage[]>(() =>
    (prefill?.references ?? []).map((ref) => ({ objectKey: ref.objectKey, url: ref.url, width: 0, height: 0, role: ref.role, name: ref.name })));
  const [uploading, setUploading] = useState(false);
  const [sound, setSound] = useState<"dialogue" | "ambient">(prefill?.sound ?? "dialogue");
  const [voiceStyle, setVoiceStyle] = useState<"natural" | "expressive">(prefill?.voiceStyle ?? "natural");
  // Background score: on by default (owner decision 2026-11-15).
  const [music, setMusic] = useState<boolean>(prefill?.music ?? true);
  // An episode keeps the series' language.
  const [language, setLanguage] = useState<string>(prefill?.language ?? AI_FILM_DEFAULT_LANGUAGE);
  const [styleId, setStyleId] = useState<string | null>(prefill?.videoStyle ?? null);
  // Auto length (the brief decides) leads, like the other create forms; a
  // prefilled film (next episode / try again) keeps its length.
  const [duration, setDuration] = useState<DurationTierId>(prefill?.durationSeconds ?? 30);
  const [durationChoice, setDurationChoice] = useState<DurationChoiceId>(() => prefill?.durationSeconds ?? "auto");
  const [autoDurationConfirm, setAutoDurationConfirm] = useState<DurationTierId | null>(null);
  const [estimatingDuration, setEstimatingDuration] = useState(false);
  const [aspect, setAspect] = useState<AspectRatioId>(prefill?.aspect ?? "9:16");
  const [quality, setQuality] = useState<"high" | "ultra_high">(prefill?.quality ?? "high");
  const [captionId, setCaptionId] = useState<string>(prefill?.captionStyleId ?? "off");
  const [captionSettings, setCaptionSettings] = useState<CaptionSettings>(prefill?.captionSettings ?? DEFAULT_CAPTION_SETTINGS_V2);
  const [picker, setPicker] = useState<"caption" | "language" | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: "muted" | "error" } | null>(null);
  const [pending, startTransition] = useTransition();

  const trimmed = prompt.trim();
  // Films follow their script: warn when the quoted dialogue fills much less than a fixed length.
  const dialogueSeconds = useMemo(() => estimateDialogueSeconds(trimmed, language), [trimmed, language]);
  // v2 films follow the script's own length; v3 films are developed to fill the picked length, so no warning there.
  const showShortScriptHint = !storyEngine && durationChoice !== "auto" && sound === "dialogue" && shortScriptHint(dialogueSeconds, duration);
  // v3: the prompt names a length that differs from the picked one; one tap switches.
  const promptDuration = useMemo(() => (storyEngine ? aiFilmExplicitDurationTier(trimmed) : null), [storyEngine, trimmed]);
  const showPromptLengthHint = durationChoice !== "auto" && promptDuration !== null && promptDuration !== duration;
  const [longScript, setLongScript] = useState<number | null>(null);
  const caption = CAPTION_OPTIONS.find((option) => option.id === captionId) ?? CAPTION_OPTIONS[0];
  const captionsOn = captionId !== "off";
  const captionPreviewBackground = getCaptionStyleById(captionId)?.preview.background ?? null;
  const qualityOption = QUALITY.find((option) => option.id === quality) ?? QUALITY[0];
  const estimate = useMemo(
    () => estimateVideoCredits({ family: "ai_film", durationSeconds: duration, aspect, aiFilmQuality: quality, hasCaptions: captionsOn }),
    [duration, aspect, quality, captionsOn],
  );

  const blocker = trimmed.length < MIN_PROMPT
    ? "Describe your film to continue."
    : uploading
      ? "Waiting for your images to finish uploading…"
      : null;
  // Only status and errors show in the Generate bar (no "why it's disabled" hints, like Faceless).
  const hint = message?.text ?? null;
  const hintTone = message?.tone ?? "muted";

  function generate(): void {
    if (blocker || pending || estimatingDuration) return;
    if (creditBalance !== null && creditBalance <= 0) {
      router.push(NO_CREDITS_BILLING_PATH);
      return;
    }
    if (durationChoice === "auto") {
      void requestAutoDuration();
      return;
    }
    // v3: dialogue clearly longer than the picked length: ask before fitting it in.
    if (storyEngine && sound === "dialogue" && dialogueSeconds !== null && dialogueSeconds > duration * 1.1) {
      setLongScript(dialogueSeconds);
      return;
    }
    submit(duration, "fixed");
  }

  async function requestAutoDuration(): Promise<void> {
    setEstimatingDuration(true);
    setMessage({ text: "Picking the best length for your film…", tone: "muted" });
    try {
      const result = await estimateAutoDuration({ prompt: trimmed, mode: "ai_film" });
      if (!result.ok) {
        setMessage({ text: result.error, tone: "error" });
        return;
      }
      setMessage(null);
      setDuration(result.durationSeconds);
      setAutoDurationConfirm(result.durationSeconds);
    } catch {
      setMessage({ text: "Couldn't pick a length right now. Choose 30, 60 or 90 seconds.", tone: "error" });
    } finally {
      setEstimatingDuration(false);
    }
  }

  function submit(seconds: DurationTierId, durationMode: "fixed" | "auto"): void {
    setMessage({ text: "Starting your film…", tone: "muted" });
    startTransition(async () => {
      const result = await requestAiFilmGeneration({
        prompt: trimmed,
        durationSeconds: seconds,
        durationMode,
        aspect,
        quality,
        sound,
        voiceStyle,
        language,
        music,
        references: references.map(({ objectKey, url, role, name }) => ({ objectKey, url, role, name })),
        videoStyle: styleId,
        captionStyleId: captionId,
        captionSettings,
        seriesFromId: prefill?.mode === "episode" ? prefill.sourceId : null,
      });
      if (result.ok) {
        captureEvent("video_generation_requested", {
          generation_mode: "ai_film",
          duration_seconds: seconds,
          duration_mode: durationMode,
          aspect_ratio: aspect,
          quality,
          sound,
          voice_style: voiceStyle,
          language,
          music,
          story_engine: storyEngine,
          references: references.length,
          next_episode: prefill?.mode === "episode",
          captions_enabled: captionsOn,
        });
        window.dispatchEvent(new Event("cv:credits-refresh"));
        router.push(`/dashboard/history?highlight=${result.generationId}`);
        return;
      }
      if (isZeroCreditError(result.error)) {
        router.push(NO_CREDITS_BILLING_PATH);
        return;
      }
      setMessage({ text: result.error, tone: "error" });
    });
  }

  return (
    <>
      {/* One scroll for the whole page (scrollbar on the stage edge), like Faceless; the preview rail stays put. */}
      <div className="cv-scrollbar-dashboard relative -mx-[var(--cv-gutter)] min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-[var(--cv-gutter)]">
        <div className="mx-auto grid w-full max-w-workspace grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-10">
          <div className="min-w-0 px-1">
            {prefill ? (
              <PrefillNotice
                icon={prefill.mode === "episode" ? <Clapperboard /> : <RotateCcw />}
                title={<>{prefill.mode === "episode" ? "Next episode of " : "Trying again: "}“{prefill.sourceTitle}”</>}
                description={prefill.mode === "episode"
                  ? "Same references, look and format. Describe what happens next and the story continues from the last episode."
                  : "Every setting is filled in from that film. Change anything before you generate."}
                onStartFresh={() => router.replace("/dashboard/create/ai-film")}
              />
            ) : null}

            <section aria-label={prefill?.mode === "episode" ? "What happens next" : "Your film"} className="pb-6">
              <Composer
                ref={promptRef}
                id={promptId}
                value={prompt}
                onChange={(next) => {
                  setPrompt(next);
                  if (message?.tone === "error") setMessage(null);
                }}
                maxLength={MAX_VIDEO_PROMPT_LENGTH}
                rows={5}
                required
                ariaLabel={prefill?.mode === "episode" ? "What happens next" : "Film prompt"}
                ariaDescribedBy={promptHintId}
                placeholder={prefill?.mode === "episode"
                  ? "Example: Bones finds a map hidden in the old library and decides to follow it, but someone is watching…"
                  : "Describe the story, who's in it and what they say. Example: 10 skeletons walk toward the camera through a foggy graveyard and scream together."}
                textareaClassName="min-h-36"
                toolbar={
                  <>
                    <SegmentedControl
                      size="sm"
                      ariaLabel="Aspect ratio"
                      options={ASPECT_RATIOS.map((ratio) => ({ id: ratio.id, label: <AspectLabel id={ratio.id} label={ratio.label} /> }))}
                      value={aspect}
                      onChange={setAspect}
                    />
                    <SegmentedControl
                      size="sm"
                      ariaLabel="Film length"
                      options={durationChoiceOptions(true)}
                      value={durationChoice}
                      onChange={(next: DurationChoiceId) => {
                        setDurationChoice(next);
                        if (next !== "auto") setDuration(next);
                      }}
                    />
                  </>
                }
                trailing={<ComposerCounter length={prompt.length} max={MAX_VIDEO_PROMPT_LENGTH} />}
              />
              <p id={promptHintId} className="mt-2 text-caption text-cv-text-tertiary">
                Put dialogue in quotes. Counts like &ldquo;10 skeletons&rdquo; are kept exactly.
              </p>
              <p aria-live="polite" className="text-pretty text-caption text-cv-text-tertiary">
                {showPromptLengthHint ? (
                  <>
                    Your prompt asks for {promptDuration}s, but {duration}s is picked.{" "}
                    <button
                      type="button"
                      className="font-medium text-cv-text-primary underline underline-offset-2 transition-colors duration-fast hover:text-cv-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                      onClick={() => {
                        if (promptDuration === null) return;
                        setDurationChoice(promptDuration);
                        setDuration(promptDuration);
                      }}
                    >
                      Use {promptDuration}s
                    </button>
                  </>
                ) : showShortScriptHint
                  ? `Your dialogue runs about ${dialogueSeconds}s. Films follow the script, so this one may end before ${duration}s. Add more of the story, or pick Auto.`
                  : null}
              </p>
              {prefill?.mode !== "episode" ? (
                <div className="mt-3">
                  <ComposerIdeas
                    ideas={IDEAS}
                    onPick={(next) => {
                      setPrompt(next);
                      promptRef.current?.focus();
                    }}
                  />
                </div>
              ) : null}
            </section>

            {/* References and Sound side by side once the form is wide enough for three references a column. */}
            <section className="@container border-t border-cv-border py-6">
              <div className="grid gap-6 @2xl:grid-cols-2 @2xl:gap-0">
                <div className="min-w-0 @2xl:pr-6">
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">References</h2>
                    <span className="text-caption text-cv-text-tertiary">Optional · up to 3</span>
                  </div>
                  <p className="mb-3 text-pretty text-caption text-cv-text-tertiary">
                    Your character, product or place keeps the same look in every shot. Name it to use the name in your prompt.
                  </p>
                  <ReferenceSlots value={references} onChange={setReferences} onBusyChange={setUploading} layout="list" />
                </div>
                <div className="min-w-0 border-t border-cv-border pt-6 @2xl:border-l @2xl:border-t-0 @2xl:pl-6 @2xl:pt-0">
                  <h2 className="mb-3 font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">Sound</h2>
                  <div className="flex flex-col gap-2" role="radiogroup" aria-label="Sound">
                    <OptionCard
                      selected={sound === "dialogue"}
                      onSelect={() => setSound("dialogue")}
                      title="Dialogue + sound"
                      meta="Recommended"
                      description="Characters speak short lines in their own voices, with lip sync and sound effects."
                    />
                    <OptionCard
                      selected={sound === "ambient"}
                      onSelect={() => setSound("ambient")}
                      title="Sound effects only"
                      description="No talking: ambience, effects and action sounds. Crowd screams and cheers still play."
                    />
                  </div>
                  {sound === "dialogue" ? (
                    <div className="mt-4">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span className="text-label font-medium text-cv-text-primary">Voice style</span>
                        <SegmentedControl
                          size="sm"
                          ariaLabel="Voice style"
                          options={[{ id: "natural", label: "Natural" }, { id: "expressive", label: "Expressive" }]}
                          value={voiceStyle}
                          onChange={setVoiceStyle}
                        />
                      </div>
                      <p className="mt-2 text-pretty text-caption text-cv-text-tertiary">
                        {voiceStyle === "natural"
                          ? "Clear, steady voices and clean cuts between shots."
                          : storyEngine
                            ? "Livelier, more emotional voices."
                            : "Livelier, more emotional voices. Some shots may add background music."}
                      </p>
                    </div>
                  ) : null}
                  <div className="mt-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span className="text-label font-medium text-cv-text-primary">Background music</span>
                      <SegmentedControl
                        size="sm"
                        ariaLabel="Background music"
                        options={[{ id: "on", label: "On" }, { id: "off", label: "Off" }]}
                        value={music ? "on" : "off"}
                        onChange={(next: "on" | "off") => setMusic(next === "on")}
                      />
                    </div>
                    <p className="mt-2 text-pretty text-caption text-cv-text-tertiary">
                      {!music
                        ? "Only the film's own voices and sound effects."
                        : storyEngine
                          ? "The film's own score, matched to the mood of every scene."
                          : sound === "dialogue" && voiceStyle === "expressive"
                            ? "Expressive voices can bring their own music, so no extra score is added."
                            : "A quiet score that matches the mood, dipping whenever someone speaks."}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <FormSection
              title="Style"
              action={<TileRailArrows rail={styleRail} label="styles" count={`${VIDEO_STYLES.length} styles`} />}
            >
              <div ref={styleRail.attach} className={tileRailClasses} role="radiogroup" aria-label="Visual style">
                <OptionCard
                  selected={styleId === null}
                  onSelect={() => setStyleId(null)}
                  labelPlacement="overlay"
                  className="w-30 shrink-0 snap-start sm:w-33"
                  media={<span aria-hidden className="block aspect-[3/4] bg-cv-mode-ai-film" />}
                  title="Auto"
                />
                {VIDEO_STYLES.map((style) => (
                  <OptionCard
                    key={style.id}
                    selected={styleId === style.id}
                    onSelect={() => setStyleId(style.id)}
                    labelPlacement="overlay"
                    className="w-30 shrink-0 snap-start sm:w-33"
                    media={<MediaThumb image={styleThumbSrc(style.id)} alt={`${style.label} style example`} aspectClass="aspect-[3/4]" />}
                    title={style.label}
                  />
                ))}
              </div>
              {styleId === null ? (
                <p className="mt-3 text-caption text-cv-text-tertiary">
                  <span className="font-medium text-cv-text-secondary">Auto:</span> no preset look. Shots follow the style your story describes.
                </p>
              ) : null}
            </FormSection>

            {/* Language, quality and captions: three equal controls in one row; they wrap as the form narrows. */}
            <FormSection title="Output">
              <div className="grid grid-cols-[repeat(auto-fit,minmax(13.5rem,1fr))] items-center gap-3">
                {sound === "dialogue" ? (
                  <NarrationLanguageRow
                    value={language}
                    onClick={() => setPicker("language")}
                    label="Dialogue language"
                    detail="Spoken lines and captions"
                  />
                ) : null}
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-caption text-cv-text-tertiary">Quality</span>
                  <SegmentedControl
                    ariaLabel="Film quality"
                    options={QUALITY.map((option) => ({ id: option.id, label: option.label, sublabel: option.meta }))}
                    value={quality}
                    onChange={setQuality}
                  />
                  <span className="line-clamp-2 text-pretty text-caption text-cv-text-tertiary">
                    <span className="font-mono tabular-nums text-cv-text-secondary sm:hidden">{qualityOption.meta} · </span>
                    {qualityOption.description}
                  </span>
                </div>
                <SettingRow
                  leading={
                    <span
                      className={cn(
                        "flex size-8 items-end justify-center overflow-hidden rounded-sm pb-1",
                        captionsOn ? "bg-cv-mode-ai-film" : "bg-cv-bg-deep",
                      )}
                      style={captionsOn && captionPreviewBackground ? { background: captionPreviewBackground } : undefined}
                    >
                      {captionsOn ? (
                        <span className="text-caption font-extrabold leading-none text-cv-text-primary">Aa</span>
                      ) : (
                        <Captions className="mb-1 size-4 text-cv-text-tertiary" aria-hidden />
                      )}
                    </span>
                  }
                  label="Captions"
                  value={captionsOn ? caption.label : "Off"}
                  detail={captionsOn ? captionSettingsSummaryV2(captionSettings) : "Match the spoken lines"}
                  actionLabel="Change captions"
                  onClick={() => setPicker("caption")}
                />
              </div>
            </FormSection>

            <GenerateBar
              estimateCredits={estimate.total}
              balance={creditBalance}
              meta={`${durationChoiceLabel(durationChoice, false)} · ${aspect}`}
              hint={hint}
              hintTone={hintTone}
              pending={pending || estimatingDuration}
              disabled={Boolean(blocker)}
              onGenerate={generate}
              label="Generate film"
              shortLabel="Generate"
              pendingLabel={estimatingDuration ? "Picking length…" : "Starting…"}
              onPreview={openSamplePreview}
            />
          </div>

          <SampleRail aspect={aspect} exampleKey="ai-film" label="AI Film" />
        </div>
      </div>

      <LongScriptConfirm
        scriptSeconds={longScript}
        pickedSeconds={duration}
        onClose={() => setLongScript(null)}
        onFit={() => {
          setLongScript(null);
          submit(duration, "fixed");
        }}
        onLonger={(seconds) => {
          setLongScript(null);
          setDurationChoice(seconds);
          setDuration(seconds);
          submit(seconds, "fixed");
        }}
      />

      <AutoDurationConfirm
        durationSeconds={autoDurationConfirm}
        credits={estimate.total}
        exact
        itemLabel="film"
        onClose={() => {
          // Back to manual: keep the picked length selected so it's one tap to change.
          if (autoDurationConfirm) setDurationChoice(autoDurationConfirm);
          setAutoDurationConfirm(null);
        }}
        onConfirm={() => {
          const tier = autoDurationConfirm;
          setAutoDurationConfirm(null);
          if (tier) submit(tier, "auto");
        }}
      />

      <PickerModal
        open={picker === "caption"}
        onClose={() => setPicker(null)}
        size="wide"
        icon={Captions}
        title="Captions"
        description="Captions follow what your characters actually say in the finished shots."
      >
        <CaptionPickerV2Lazy
          styleId={captionId}
          onStyleChange={setCaptionId}
          settings={captionSettings}
          onSettingsChange={setCaptionSettings}
          aspect={aspect}
          locale={language}
          onDone={() => setPicker(null)}
        />
      </PickerModal>

      <PickerModal
        open={picker === "language"}
        onClose={() => setPicker(null)}
        size="wide"
        icon={Languages}
        title="Dialogue language"
        description="The language your characters speak. Visual direction stays in English behind the scenes."
      >
        <NarrationLanguagePickerContent
          value={language}
          onChange={setLanguage}
          languages={AI_FILM_LANGUAGES}
          copy={LANGUAGE_PICKER_COPY}
          onDone={() => setPicker(null)}
        />
      </PickerModal>

      <SamplePreviewDrawer aspect={aspect} exampleKey="ai-film" />
    </>
  );
}
