"use client";

import { requestAiClipGeneration } from "@/app/dashboard/create/ai-clip/actions";
import { FrameSlot, ReferenceSlots, type ReferenceImage, type UploadedImage } from "@/app/dashboard/components/create/ReferenceSlots";
import { AspectLabel, FormSection, GenerateBar, SegmentedControl } from "@/app/dashboard/components/create/ui";
import { useCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import { ASPECT_RATIOS, type AspectRatioId } from "@/app/dashboard/components/faceless/constants";
import { PickerModal } from "@/app/dashboard/components/faceless/PickerModal";
import { ClipSummaryCard } from "./ClipSummaryCard";
import { ModelPicker } from "./ModelPicker";
import { estimateAiClipCredits } from "@/lib/ai-clip/credits";
import {
  AI_CLIP_MODELS,
  AI_CLIP_PROMPT_MAX,
  aiClipGeneratedSeconds,
  aiClipImageProblem,
  DEFAULT_AI_CLIP_MODEL_ID,
  defaultAiClipResolution,
  getAiClipModel,
} from "@/lib/ai-clip/models";
import type { AiClipPrefill } from "@/lib/ai-clip/prefill";
import type { AiClipResolution } from "@/lib/ai-clip/settings";
import { captureEvent } from "@/lib/analytics/track";
import { AlertTriangle, Film, RotateCcw, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";

const NO_CREDITS_BILLING_PATH = "/dashboard/billing?notice=no-credits";
const IDEAS: { label: string; prompt: string }[] = [
  { label: "Cat surfer", prompt: "Slow tracking shot of an orange cat surfing a turquoise wave at golden hour, spray catching the light. AUDIO: crashing waves, a delighted meow." },
  { label: "Product spin", prompt: "Close-up of a matte black sneaker rotating on a marble pedestal, camera orbiting slowly, soft studio light sweeping across it. AUDIO: low ambient synth." },
  { label: "Skeleton scream", prompt: "Ten skeletons walk out of thick fog toward the camera, stop together, and scream. AUDIO: wind, rattling bones, ten screams at once." },
];

/** Closest supported aspect for an uploaded start frame. */
function aspectForImage(image: UploadedImage): AspectRatioId | null {
  if (!image.width || !image.height) return null;
  const ratio = image.width / image.height;
  return ratio > 1.25 ? "16:9" : ratio < 0.8 ? "9:16" : "1:1";
}

function isZeroCreditError(message: string): boolean {
  return message.includes("you have 0");
}

const toUploaded = (ref: { objectKey: string; url: string } | null): UploadedImage | null =>
  ref ? { objectKey: ref.objectKey, url: ref.url, width: 0, height: 0 } : null;

export function AiClipForm({ prefill }: { prefill: AiClipPrefill | null }): React.ReactElement {
  const router = useRouter();
  const promptId = useId();
  const promptHintId = useId();
  const lengthId = useId();
  const creditBalance = useCreditBalance();
  const [prompt, setPrompt] = useState(prefill?.prompt ?? "");
  const [modelId, setModelId] = useState(prefill?.modelId ?? DEFAULT_AI_CLIP_MODEL_ID);
  const model = getAiClipModel(modelId) ?? AI_CLIP_MODELS[0];
  const [seconds, setSeconds] = useState(prefill?.durationSeconds ?? 5);
  const [resolution, setResolution] = useState<AiClipResolution>(prefill?.resolution ?? defaultAiClipResolution(model));
  const [aspect, setAspect] = useState<AspectRatioId>(prefill?.aspect ?? "9:16");
  const [startFrame, setStartFrame] = useState<UploadedImage | null>(() => toUploaded(prefill?.startFrame ?? null));
  const [endFrame, setEndFrame] = useState<UploadedImage | null>(() => toUploaded(prefill?.endFrame ?? null));
  const [references, setReferences] = useState<ReferenceImage[]>(() =>
    (prefill?.references ?? []).map((ref) => ({ objectKey: ref.objectKey, url: ref.url, width: 0, height: 0, role: "character" as const, name: "" })));
  const [busy, setBusy] = useState({ start: false, end: false, refs: false });
  const [message, setMessage] = useState<{ text: string; tone: "muted" | "error" } | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const uploading = busy.start || busy.end || busy.refs;
  const effectiveResolution = model.resolutions.includes(resolution) ? resolution : defaultAiClipResolution(model);
  const generatedSeconds = aiClipGeneratedSeconds(model, seconds);
  const trimmed = generatedSeconds > seconds;
  const aspectFromImage = Boolean(startFrame) && model.aspectFollowsStartImage;
  const imageProblem = aiClipImageProblem(model, { start: Boolean(startFrame), end: Boolean(endFrame), references: references.length });
  const estimate = useMemo(() => estimateAiClipCredits({
    modelId: model.id, modelLabel: model.label, resolution: effectiveResolution, billedSeconds: generatedSeconds, pickedSeconds: seconds,
  }), [model, effectiveResolution, generatedSeconds, seconds]);
  const supportsImages = model.images.start || model.images.references > 0;
  const hasImages = Boolean(startFrame || endFrame || references.length);

  const blocker = prompt.trim().length < 3
    ? "Describe your clip to continue."
    : uploading
      ? "Waiting for your images to finish uploading…"
      : imageProblem;
  const hint = message?.text ?? blocker;
  const hintTone = message?.tone ?? (imageProblem && !uploading && prompt.trim().length >= 3 ? "error" : "muted");

  function chooseModel(id: typeof modelId): void {
    const next = getAiClipModel(id);
    if (!next) return;
    setModelId(next.id);
    if (!next.resolutions.includes(resolution)) setResolution(defaultAiClipResolution(next));
    setMessage(null);
  }

  /** Drop the images the chosen model can't use (after switching models). */
  function removeUnsupportedImages(): void {
    if (!model.images.start) setStartFrame(null);
    if (!model.images.end || !model.images.start) setEndFrame(null);
    if (!model.images.references) setReferences([]);
    else if (references.length > model.images.references) setReferences(references.slice(0, model.images.references));
    if (model.images.referencesExclusive && references.length && (startFrame || endFrame)) setReferences([]);
  }

  function onStartFrame(image: UploadedImage | null): void {
    setStartFrame(image);
    if (!image) setEndFrame(null);
    const fitted = image ? aspectForImage(image) : null;
    if (fitted) setAspect(fitted);
  }

  function generate(): void {
    if (blocker || pending) return;
    if (creditBalance !== null && creditBalance <= 0) {
      router.push(NO_CREDITS_BILLING_PATH);
      return;
    }
    setMessage({ text: "Starting your clip…", tone: "muted" });
    startTransition(async () => {
      const result = await requestAiClipGeneration({
        prompt: prompt.trim(),
        modelId: model.id,
        durationSeconds: seconds,
        resolution: effectiveResolution,
        aspect,
        startFrame: startFrame ? { objectKey: startFrame.objectKey, url: startFrame.url } : null,
        endFrame: endFrame ? { objectKey: endFrame.objectKey, url: endFrame.url } : null,
        references: references.map(({ objectKey, url }) => ({ objectKey, url })),
      });
      if (result.ok) {
        captureEvent("video_generation_requested", {
          generation_mode: "ai_clip",
          model: model.id,
          duration_seconds: seconds,
          generated_seconds: generatedSeconds,
          resolution: effectiveResolution,
          aspect_ratio: aspect,
          start_frame: Boolean(startFrame),
          end_frame: Boolean(endFrame),
          references: references.length,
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

  const imagesLabel = [startFrame ? "start" : null, endFrame ? "end" : null,
    references.length ? `${references.length} ref${references.length > 1 ? "s" : ""}` : null].filter(Boolean).join(" · ") || "None";
  const summary = (
    <ClipSummaryCard
      model={model}
      seconds={seconds}
      generatedSeconds={generatedSeconds}
      resolution={effectiveResolution}
      aspect={aspect}
      aspectFromImage={aspectFromImage}
      images={imagesLabel}
      credits={estimate.total}
    />
  );
  const framesBlockedByRefs = model.images.referencesExclusive && references.length > 0;
  const refsBlockedByFrames = model.images.referencesExclusive && Boolean(startFrame || endFrame);

  return (
    <>
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="mx-auto grid min-h-0 w-full max-w-workspace flex-1 grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="cv-scrollbar-dashboard min-h-0 flex-1 basis-0 overflow-y-auto overflow-x-hidden px-1">
            <div className="mx-auto w-full max-w-3xl">
              {prefill ? (
                <div className="mb-4 flex flex-wrap items-start gap-3 rounded-lg border border-cv-gold-muted bg-cv-accent-wash p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-card text-cv-accent">
                    {prefill.mode === "retry" ? <RotateCcw className="size-4" aria-hidden /> : <Film className="size-4" aria-hidden />}
                  </span>
                  <div className="min-w-[12rem] flex-1">
                    <p className="text-body font-semibold text-cv-text-primary">
                      {prefill.mode === "retry" ? "Trying again with the same settings" : "Another clip from the same setup"}
                    </p>
                    <p className="text-caption text-cv-text-secondary">Model, prompt and images are filled in. Change anything before you generate.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.replace("/dashboard/create/ai-clip")}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-label font-medium text-cv-text-secondary transition-colors duration-fast ease-cv hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent max-sm:ml-10"
                  >
                    <X className="size-3.5" aria-hidden />
                    Start fresh
                  </button>
                </div>
              ) : null}

              <FormSection title="Your clip" required hint="Dialogue in quotes · AUDIO: for sound" hintId={promptHintId}>
                <label className="block" htmlFor={promptId}>
                  <span className="sr-only">Clip prompt</span>
                  <textarea
                    id={promptId}
                    value={prompt}
                    onChange={(event) => {
                      setPrompt(event.target.value);
                      if (message?.tone === "error") setMessage(null);
                    }}
                    maxLength={AI_CLIP_PROMPT_MAX}
                    rows={4}
                    required
                    aria-describedby={promptHintId}
                    placeholder="Describe the shot: who or what, the action, the setting and the camera. Put dialogue in quotes."
                    className="min-h-[130px] w-full resize-y rounded-md border border-cv-border bg-cv-bg-deep px-4 py-3 text-body-lg text-cv-text-primary transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:shadow-glow focus:outline-none"
                  />
                </label>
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
              </FormSection>

              <FormSection title="Model" hint="Every model makes its own sound">
                <ModelPicker models={AI_CLIP_MODELS} value={model} onChange={chooseModel} seconds={seconds} resolution={effectiveResolution} />
              </FormSection>

              <FormSection title="Length & format">
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <label htmlFor={lengthId} className="text-label font-medium text-cv-text-primary">Length</label>
                    <span className="font-mono text-label font-semibold tabular-nums text-cv-text-primary">{seconds}s</span>
                  </div>
                  <input
                    id={lengthId}
                    type="range"
                    min={1}
                    max={15}
                    step={1}
                    value={seconds}
                    onChange={(event) => setSeconds(Number(event.target.value))}
                    aria-valuetext={`${seconds} seconds`}
                    className="h-2 w-full cursor-pointer accent-cv-accent"
                  />
                  <div className="flex justify-between font-mono text-caption tabular-nums text-cv-text-tertiary" aria-hidden>
                    <span>1s</span><span>5s</span><span>10s</span><span>15s</span>
                  </div>
                  {trimmed ? (
                    <p className="text-caption text-cv-text-secondary">
                      {model.label} makes clips of at least {model.minSeconds}s. It&apos;s made at {generatedSeconds}s and trimmed to {seconds}s (priced at {generatedSeconds}s, plus a small trim charge).
                    </p>
                  ) : null}
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-4">
                  <div className="min-w-0 space-y-2">
                    <span className="block text-label font-medium text-cv-text-primary">Resolution</span>
                    <SegmentedControl
                      ariaLabel="Resolution"
                      options={model.resolutions.map((res) => ({ id: res, label: res }))}
                      value={effectiveResolution}
                      onChange={setResolution}
                    />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <span className="block text-label font-medium text-cv-text-primary">Aspect ratio</span>
                    <SegmentedControl
                      ariaLabel="Aspect ratio"
                      options={ASPECT_RATIOS.map((ratio) => ({ id: ratio.id, label: <AspectLabel id={ratio.id} label={ratio.label} />, disabled: aspectFromImage }))}
                      value={aspect}
                      onChange={setAspect}
                    />
                    {aspectFromImage ? <p className="text-caption text-cv-text-tertiary">Follows your start frame.</p> : null}
                  </div>
                </div>
              </FormSection>

              {supportsImages || hasImages ? (
                <FormSection
                  title="Images"
                  hint="Optional"
                  description={model.images.references
                    ? `Start from a frame, end on one, or give up to ${model.images.references} reference images of characters, objects or places.`
                    : model.images.end
                      ? "Start from a frame of your own, and optionally end on one."
                      : "Start the clip from a frame of your own."}
                >
                  {imageProblem && !uploading ? (
                    <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-cv-danger/30 bg-cv-danger/8 p-3">
                      <AlertTriangle className="size-4 shrink-0 text-cv-danger" aria-hidden />
                      <p className="min-w-[12rem] flex-1 text-caption text-cv-danger">{imageProblem}</p>
                      <button
                        type="button"
                        onClick={removeUnsupportedImages}
                        className="rounded-md px-2 py-1 text-label font-medium text-cv-text-primary transition-colors duration-fast hover:bg-cv-bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                      >
                        Remove what {model.label} can&apos;t use
                      </button>
                    </div>
                  ) : null}
                  {model.images.start || startFrame || endFrame ? (
                    <div className="grid grid-cols-2 gap-3 sm:max-w-md">
                      <FrameSlot
                        label="Start frame"
                        hint="The clip opens on this image"
                        value={startFrame}
                        onChange={onStartFrame}
                        disabled={!model.images.start || framesBlockedByRefs}
                        disabledReason={framesBlockedByRefs ? "Remove references to use frames" : `${model.label} doesn't take frames`}
                        onBusyChange={(start) => setBusy((b) => (b.start === start ? b : { ...b, start }))}
                      />
                      {model.images.end || endFrame ? (
                        <FrameSlot
                          label="End frame"
                          hint="The clip lands on this image"
                          value={endFrame}
                          onChange={setEndFrame}
                          disabled={!model.images.end || !startFrame || framesBlockedByRefs}
                          disabledReason={framesBlockedByRefs ? "Remove references to use frames" : !startFrame ? "Add a start frame first" : `${model.label} doesn't take an end frame`}
                          onBusyChange={(end) => setBusy((b) => (b.end === end ? b : { ...b, end }))}
                        />
                      ) : null}
                    </div>
                  ) : null}
                  {model.images.references || references.length ? (
                    <div className="mt-5 space-y-2">
                      <span className="block text-label font-medium text-cv-text-primary">References</span>
                      {refsBlockedByFrames ? (
                        <p className="text-caption text-cv-text-tertiary">{model.label} uses either frames or references. Remove the frames to add references.</p>
                      ) : null}
                      <ReferenceSlots
                        value={references}
                        onChange={setReferences}
                        max={Math.max(model.images.references, references.length)}
                        withDetails={false}
                        disabled={refsBlockedByFrames || !model.images.references}
                        onBusyChange={(refs) => setBusy((b) => (b.refs === refs ? b : { ...b, refs }))}
                      />
                    </div>
                  ) : null}
                </FormSection>
              ) : null}
            </div>

            <GenerateBar
              estimateCredits={estimate.total}
              balance={creditBalance}
              meta={`${seconds}s · ${effectiveResolution}`}
              hint={hint}
              hintTone={hintTone}
              pending={pending}
              disabled={Boolean(blocker)}
              onGenerate={generate}
              label="Generate clip"
              shortLabel="Generate"
              pendingLabel="Starting…"
              onPreview={() => setSummaryOpen(true)}
            />
          </div>

          <aside className="hidden min-h-0 xl:block">
            <div className="cv-scrollbar-dashboard sticky top-0 max-h-[calc(100dvh-8.5rem)] space-y-3 overflow-y-auto pb-6 pr-0.5">
              <div className="flex items-baseline justify-between text-caption font-medium text-cv-text-tertiary">
                <span>Your clip</span>
                <span className="inline-flex items-center gap-1 text-cv-text-secondary">
                  <Film className="size-3.5" aria-hidden />
                  AI Clip
                </span>
              </div>
              {summary}
            </div>
          </aside>
        </div>
      </div>

      <PickerModal open={summaryOpen} onClose={() => setSummaryOpen(false)} icon={Film} title="Your clip" description="What will be made, and prompt tips.">
        <div className="pb-2">{summary}</div>
      </PickerModal>
    </>
  );
}
