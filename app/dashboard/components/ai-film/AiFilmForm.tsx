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
import { CaptionPickerV2, captionSettingsSummaryV2 } from "@/app/dashboard/components/create/CaptionPickerV2";
import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { NarrationLanguagePickerContent, NarrationLanguageRow, type LanguagePickerCopy } from "@/app/dashboard/components/create/NarrationLanguage";
import { ReferenceSlots, type ReferenceImage } from "@/app/dashboard/components/create/ReferenceSlots";
import { openSamplePreview, SamplePreviewDrawer, SampleRail } from "@/app/dashboard/components/create/SamplePreview";
import {
  AspectLabel,
  FormSection,
  GenerateBar,
  MediaThumb,
  OptionCard,
  SegmentedControl,
  SettingGrid,
  SettingRow,
} from "@/app/dashboard/components/create/ui";
import { useCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import { ASPECT_RATIOS, CAPTION_OPTIONS, VIDEO_STYLES, type AspectRatioId } from "@/app/dashboard/components/faceless/constants";
import { PickerModal } from "@/app/dashboard/components/faceless/PickerModal";
import { AI_FILM_DEFAULT_LANGUAGE, AI_FILM_LANGUAGES } from "@/lib/ai-film/language";
import type { AiFilmPrefill } from "@/lib/ai-film/prefill";
import { captureEvent } from "@/lib/analytics/track";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { DEFAULT_CAPTION_SETTINGS_V2, type CaptionSettings } from "@/lib/captions/styles";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import { Captions, Clapperboard, Languages, RotateCcw, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";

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

export function AiFilmForm({ prefill }: { prefill: AiFilmPrefill | null }): React.ReactElement {
  const router = useRouter();
  const promptId = useId();
  const promptHintId = useId();
  const creditBalance = useCreditBalance();
  const [prompt, setPrompt] = useState(prefill?.prompt ?? "");
  const [references, setReferences] = useState<ReferenceImage[]>(() =>
    (prefill?.references ?? []).map((ref) => ({ objectKey: ref.objectKey, url: ref.url, width: 0, height: 0, role: ref.role, name: ref.name })));
  const [uploading, setUploading] = useState(false);
  const [sound, setSound] = useState<"dialogue" | "ambient">(prefill?.sound ?? "dialogue");
  const [voiceStyle, setVoiceStyle] = useState<"natural" | "expressive">(prefill?.voiceStyle ?? "natural");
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
  const caption = CAPTION_OPTIONS.find((option) => option.id === captionId) ?? CAPTION_OPTIONS[0];
  const captionsOn = captionId !== "off";
  const estimate = useMemo(
    () => estimateVideoCredits({ family: "ai_film", durationSeconds: duration, aspect, aiFilmQuality: quality, hasCaptions: captionsOn }),
    [duration, aspect, quality, captionsOn],
  );

  const blocker = trimmed.length < MIN_PROMPT
    ? "Describe your film to continue."
    : uploading
      ? "Waiting for your images to finish uploading…"
      : null;
  const hint = message?.text ?? blocker;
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
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="mx-auto grid min-h-0 w-full max-w-workspace flex-1 grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="cv-scrollbar-dashboard min-h-0 flex-1 basis-0 overflow-y-auto overflow-x-hidden px-1">
            <div className="mx-auto w-full max-w-3xl">
              {prefill ? (
                <div className="mb-4 flex flex-wrap items-start gap-3 rounded-lg border border-cv-gold-muted bg-cv-accent-wash p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-card text-cv-accent">
                    {prefill.mode === "episode" ? <Clapperboard className="size-4" aria-hidden /> : <RotateCcw className="size-4" aria-hidden />}
                  </span>
                  <div className="min-w-[12rem] flex-1">
                    <p className="text-body font-semibold text-cv-text-primary">
                      {prefill.mode === "episode" ? "Next episode of " : "Trying again: "}
                      <span className="text-cv-accent">“{prefill.sourceTitle}”</span>
                    </p>
                    <p className="text-caption text-cv-text-secondary">
                      {prefill.mode === "episode"
                        ? "Same references, look and format. Describe what happens next and the story continues from the last episode."
                        : "Every setting is filled in from that film. Change anything before you generate."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.replace("/dashboard/create/ai-film")}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 max-sm:ml-10 text-label font-medium text-cv-text-secondary transition-colors duration-fast ease-cv hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                  >
                    <X className="size-3.5" aria-hidden />
                    Start fresh
                  </button>
                </div>
              ) : null}

              <FormSection
                title={prefill?.mode === "episode" ? "What happens next" : "Your film"}
                required
                hint="Dialogue in quotes · counts are kept exactly"
                hintId={promptHintId}
              >
                <label className="block" htmlFor={promptId}>
                  <span className="sr-only">Film prompt</span>
                  <textarea
                    id={promptId}
                    value={prompt}
                    onChange={(event) => {
                      setPrompt(event.target.value);
                      if (message?.tone === "error") setMessage(null);
                    }}
                    maxLength={MAX_VIDEO_PROMPT_LENGTH}
                    rows={5}
                    required
                    aria-describedby={promptHintId}
                    placeholder={prefill?.mode === "episode"
                      ? "Example: Bones finds a map hidden in the old library and decides to follow it, but someone is watching…"
                      : "Describe the story, who's in it and what they say. Example: 10 skeletons walk toward the camera through a foggy graveyard and scream together."}
                    className="min-h-[150px] w-full resize-y rounded-md border border-cv-border bg-cv-bg-deep px-4 py-3 text-body-lg text-cv-text-primary transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:shadow-glow focus:outline-none"
                  />
                </label>
                {prefill?.mode !== "episode" ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-caption text-cv-text-tertiary">Try:</span>
                    {IDEAS.map((idea) => (
                      <button
                        key={idea.label}
                        type="button"
                        onClick={() => setPrompt(idea.prompt)}
                        className="cv-hit inline-flex items-center gap-1.5 rounded-full border border-cv-border bg-cv-bg-card px-3 py-1.5 text-label font-medium text-cv-text-secondary transition-colors duration-fast ease-cv hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                      >
                        <Sparkles className="size-3.5 text-cv-accent" aria-hidden />
                        {idea.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </FormSection>

              <FormSection
                title="References"
                hint="Optional · up to 3"
                description="Add your character, product or place. They keep the same look in every shot. Name them to use the name in your prompt."
              >
                <ReferenceSlots value={references} onChange={setReferences} onBusyChange={setUploading} />
              </FormSection>

              <FormSection title="Sound">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Sound">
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
                  <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] sm:items-center sm:gap-4">
                    <SegmentedControl
                      ariaLabel="Voice style"
                      options={[{ id: "natural", label: "Natural" }, { id: "expressive", label: "Expressive" }]}
                      value={voiceStyle}
                      onChange={setVoiceStyle}
                    />
                    <p className="text-caption text-cv-text-tertiary">
                      {voiceStyle === "natural"
                        ? "Clear, steady voices and clean cuts between shots."
                        : "Livelier, more emotional voices. Some shots may add background music."}
                    </p>
                  </div>
                ) : null}
                {sound === "dialogue" ? (
                  <div className="mt-4">
                    <NarrationLanguageRow
                      value={language}
                      onClick={() => setPicker("language")}
                      label="Dialogue language"
                      detail="Spoken lines and captions"
                    />
                  </div>
                ) : null}
              </FormSection>

              <FormSection title="Look">
                <div className="cv-scrollbar-dashboard rounded-lg border border-cv-border bg-cv-bg-deep/40 p-2 sm:max-h-[min(340px,44vh)] sm:overflow-y-auto">
                  <div
                    className="grid gap-2 max-sm:auto-cols-[40%] max-sm:grid-rows-2 sm:grid-cols-3 lg:grid-cols-4 max-sm:cv-scroll-fade-x max-sm:grid-flow-col max-sm:snap-x max-sm:snap-mandatory max-sm:pb-1"
                    role="radiogroup"
                    aria-label="Visual style"
                  >
                    <OptionCard
                      selected={styleId === null}
                      onSelect={() => setStyleId(null)}
                      className="snap-start"
                      media={
                        <span className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-sm border border-cv-border bg-cv-bg-elevated">
                          <Sparkles className="size-6 text-cv-accent" aria-hidden />
                        </span>
                      }
                      title="Auto"
                    />
                    {VIDEO_STYLES.map((style) => (
                      <OptionCard
                        key={style.id}
                        selected={styleId === style.id}
                        onSelect={() => setStyleId(style.id)}
                        className="snap-start"
                        media={<MediaThumb image={styleThumbSrc(style.id)} alt={`${style.label} style example`} aspectClass="aspect-square" />}
                        title={style.label}
                      />
                    ))}
                  </div>
                </div>
              </FormSection>

              <FormSection title="Format">
                <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                  <div className="min-w-0 space-y-2">
                    <span className="block text-label font-medium text-cv-text-primary">Length</span>
                    <SegmentedControl
                      ariaLabel="Film length"
                      options={durationChoiceOptions(true)}
                      value={durationChoice}
                      onChange={(next: DurationChoiceId) => {
                        setDurationChoice(next);
                        if (next !== "auto") setDuration(next);
                      }}
                    />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <span className="block text-label font-medium text-cv-text-primary">Aspect ratio</span>
                    <SegmentedControl
                      ariaLabel="Aspect ratio"
                      options={ASPECT_RATIOS.map((ratio) => ({ id: ratio.id, label: <AspectLabel id={ratio.id} label={ratio.label} /> }))}
                      value={aspect}
                      onChange={setAspect}
                    />
                  </div>
                </div>
              </FormSection>

              <FormSection title="Quality">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Film quality">
                  {QUALITY.map((option) => (
                    <OptionCard
                      key={option.id}
                      selected={quality === option.id}
                      onSelect={() => setQuality(option.id)}
                      title={option.label}
                      meta={option.meta}
                      description={option.description}
                    />
                  ))}
                </div>
              </FormSection>

              <FormSection title="Captions">
                <SettingGrid>
                  <SettingRow
                    icon={Captions}
                    label="Captions"
                    value={captionsOn ? caption.label : "Off"}
                    detail={captionsOn ? captionSettingsSummaryV2(captionSettings) : "Match the spoken lines"}
                    actionLabel="Change captions"
                    onClick={() => setPicker("caption")}
                  />
                </SettingGrid>
              </FormSection>
            </div>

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
        <CaptionPickerV2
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
