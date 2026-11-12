"use client";

import { requestAiClipGeneration } from "@/app/dashboard/create/ai-clip/actions";
import { FrameSlot, ReferenceSlots, RIGHTS_NOTE, type ReferenceImage, type UploadedImage } from "@/app/dashboard/components/create/ReferenceSlots";
import { Composer, ComposerCounter, ComposerIdeas, PrefillNotice } from "@/app/dashboard/components/create/Composer";
import { AspectLabel, FormSection, GenerateBar, SegmentedControl } from "@/app/dashboard/components/create/ui";
import { useCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import { ASPECT_RATIOS, type AspectRatioId } from "@/app/dashboard/components/faceless/constants";
import { openSamplePreview, SamplePreviewDrawer, SampleRail } from "@/app/dashboard/components/create/SamplePreview";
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
import { AlertTriangle, Film, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";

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

/**
 * `initialPrompt`: the free AI video prompt generator hands off with
 * ?prompt=..., read by the page. A retry or next-episode prefill wins over it.
 */
export function AiClipForm({ prefill, initialPrompt }: { prefill: AiClipPrefill | null; initialPrompt?: string }): React.ReactElement {
  const router = useRouter();
  const promptId = useId();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const promptHintId = useId();
  const lengthId = useId();
  const creditBalance = useCreditBalance();
  const [prompt, setPrompt] = useState(prefill?.prompt ?? initialPrompt?.slice(0, AI_CLIP_PROMPT_MAX) ?? "");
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
  const [pending, startTransition] = useTransition();

  const uploading = busy.start || busy.end || busy.refs;
  const effectiveResolution = model.resolutions.includes(resolution) ? resolution : defaultAiClipResolution(model);
  const generatedSeconds = aiClipGeneratedSeconds(model, seconds);
  const trimmed = generatedSeconds > seconds;
  const aspectFromImage = Boolean(startFrame) && model.aspectFollowsStartImage;
  const imageProblem = aiClipImageProblem(model, { start: Boolean(startFrame), end: Boolean(endFrame), references: references.length });
  // Cheap and pure; the React Compiler memoizes it.
  const estimate = estimateAiClipCredits({
    modelId: model.id, modelLabel: model.label, resolution: effectiveResolution, billedSeconds: generatedSeconds, pickedSeconds: seconds,
  });
  const supportsImages = model.images.start || model.images.references > 0;
  const hasImages = Boolean(startFrame || endFrame || references.length);

  const blocker = prompt.trim().length < 3
    ? "Describe your clip to continue."
    : uploading
      ? "Waiting for your images to finish uploading…"
      : imageProblem;
  // Only status and errors show in the Generate bar (no "why it's disabled" hints, like Faceless);
  // image problems are explained in the Images section.
  const hint = message?.text ?? null;
  const hintTone = message?.tone ?? "muted";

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

  const framesBlockedByRefs = model.images.referencesExclusive && references.length > 0;
  const refsBlockedByFrames = model.images.referencesExclusive && Boolean(startFrame || endFrame);

  return (
    <>
      {/* One scroll for the whole page (scrollbar on the stage edge), like Faceless; the preview rail stays put. */}
      <div className="cv-scrollbar-dashboard relative -mx-[var(--cv-gutter)] min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-[var(--cv-gutter)]">
        <div className="mx-auto grid w-full max-w-workspace grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-10">
          <div className="min-w-0 px-1">
              {prefill ? (
                <PrefillNotice
                  icon={prefill.mode === "retry" ? <RotateCcw /> : <Film />}
                  title={prefill.mode === "retry" ? "Trying again with the same settings" : "Another clip from the same setup"}
                  description="Model, prompt and images are filled in. Change anything before you generate."
                  onStartFresh={() => router.replace("/dashboard/create/ai-clip")}
                />
              ) : null}

              <section aria-label="Clip prompt" className="pb-6">
                <Composer
                  ref={promptRef}
                  id={promptId}
                  value={prompt}
                  onChange={(next) => {
                    setPrompt(next);
                    if (message?.tone === "error") setMessage(null);
                  }}
                  maxLength={AI_CLIP_PROMPT_MAX}
                  rows={4}
                  required
                  ariaLabel="Clip prompt"
                  ariaDescribedBy={promptHintId}
                  placeholder="Describe the shot: who or what, the action, the setting and the camera. Put dialogue in quotes."
                  textareaClassName="min-h-32"
                  toolbar={
                    <>
                      <SegmentedControl
                        size="sm"
                        ariaLabel="Aspect ratio"
                        options={ASPECT_RATIOS.map((ratio) => ({ id: ratio.id, label: <AspectLabel id={ratio.id} label={ratio.label} />, disabled: aspectFromImage }))}
                        value={aspect}
                        onChange={setAspect}
                      />
                      <SegmentedControl
                        size="sm"
                        ariaLabel="Resolution"
                        options={model.resolutions.map((res) => ({ id: res, label: res }))}
                        value={effectiveResolution}
                        onChange={setResolution}
                      />
                      {aspectFromImage ? (
                        <span className="px-1 text-caption text-cv-text-tertiary">Aspect follows your start frame</span>
                      ) : null}
                    </>
                  }
                  trailing={<ComposerCounter length={prompt.length} max={AI_CLIP_PROMPT_MAX} />}
                />
                <p id={promptHintId} className="mt-2 text-caption text-cv-text-tertiary">
                  Put dialogue in quotes, and start a line with AUDIO: to direct the sound.
                </p>
                <div className="mt-3">
                  <ComposerIdeas
                    ideas={IDEAS}
                    onPick={(next) => {
                      setPrompt(next);
                      promptRef.current?.focus();
                    }}
                  />
                </div>
              </section>

              <FormSection title="Model" hint="Every model makes its own sound">
                <ModelPicker models={AI_CLIP_MODELS} value={model} onChange={chooseModel} seconds={seconds} resolution={effectiveResolution} />
              </FormSection>

              {/* Length: one row (label, slider, value) instead of a full section. */}
              <section className="border-t border-cv-border py-6">
                <div className="flex items-center gap-4">
                  <h2 className="shrink-0 font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
                    <label htmlFor={lengthId}>Length</label>
                  </h2>
                  <div className="min-w-0 flex-1 pt-1">
                    <input
                      id={lengthId}
                      type="range"
                      min={1}
                      max={15}
                      step={1}
                      value={seconds}
                      onChange={(event) => setSeconds(Number(event.target.value))}
                      aria-valuetext={`${seconds} seconds`}
                      className="cv-range block"
                      style={{ "--cv-range-fill": `${((seconds - 1) / 14) * 100}%` } as React.CSSProperties}
                    />
                    {/* Ticks sit under the thumb's real position (the thumb travels 9px in from each end). */}
                    <div className="relative h-4 font-mono text-caption tabular-nums text-cv-text-tertiary" aria-hidden>
                      {[1, 5, 10, 15].map((tick) => (
                        <span key={tick} className="absolute top-0 -translate-x-1/2" style={{ left: `calc(9px + (100% - 18px) * ${(tick - 1) / 14})` }}>
                          {tick}s
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="w-11 shrink-0 text-right font-mono text-section font-semibold tabular-nums text-cv-text-primary" aria-hidden>
                    {seconds}s
                  </span>
                </div>
                {trimmed ? (
                  <p className="mt-3 text-pretty text-caption text-cv-text-secondary">
                    {model.label} makes clips of at least {model.minSeconds}s. It&apos;s made at {generatedSeconds}s and trimmed to {seconds}s (priced at {generatedSeconds}s, plus a small trim charge).
                  </p>
                ) : null}
              </section>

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
                    <div role="alert" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-cv-danger/30 bg-cv-danger/8 p-3">
                      <AlertTriangle className="size-4 shrink-0 text-cv-danger" aria-hidden />
                      <p className="min-w-[12rem] flex-1 text-pretty text-caption text-cv-danger">{imageProblem}</p>
                      <button
                        type="button"
                        onClick={removeUnsupportedImages}
                        className="cv-hit relative inline-flex h-8 items-center rounded-md border border-cv-border-strong px-2.5 text-label font-medium text-cv-text-primary transition-colors duration-fast ease-cv hover:bg-cv-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent max-sm:ml-7 pointer-coarse:h-9"
                      >
                        Remove what {model.label} can&apos;t use
                      </button>
                    </div>
                  ) : null}
                  {/* One row of same-size squares: start frame, end frame, then references. Wraps on phones. */}
                  <div className="flex flex-wrap items-start gap-3">
                    {model.images.start || startFrame || endFrame ? (
                      <>
                        <FrameSlot
                          label="Start frame"
                          hint="Clip opens on it"
                          value={startFrame}
                          onChange={onStartFrame}
                          disabled={!model.images.start || framesBlockedByRefs}
                          disabledReason={framesBlockedByRefs ? "Remove references first" : `${model.label} doesn't take frames`}
                          onBusyChange={(start) => setBusy((b) => (b.start === start ? b : { ...b, start }))}
                        />
                        {model.images.end || endFrame ? (
                          <FrameSlot
                            label="End frame"
                            hint="Clip lands on it"
                            value={endFrame}
                            onChange={setEndFrame}
                            disabled={!model.images.end || !startFrame || framesBlockedByRefs}
                            disabledReason={framesBlockedByRefs ? "Remove references first" : !startFrame ? "Add a start frame first" : `${model.label} doesn't take one`}
                            onBusyChange={(end) => setBusy((b) => (b.end === end ? b : { ...b, end }))}
                          />
                        ) : null}
                      </>
                    ) : null}
                    {model.images.references || references.length ? (
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <span className="text-caption font-medium text-cv-text-secondary">
                          References <span className="font-normal text-cv-text-tertiary">· up to {Math.max(model.images.references, references.length)}</span>
                        </span>
                        <ReferenceSlots
                          value={references}
                          onChange={setReferences}
                          max={Math.max(model.images.references, references.length)}
                          withDetails={false}
                          layout="tiles"
                          rightsNote={false}
                          disabled={refsBlockedByFrames || !model.images.references}
                          onBusyChange={(refs) => setBusy((b) => (b.refs === refs ? b : { ...b, refs }))}
                        />
                      </div>
                    ) : null}
                  </div>
                  {refsBlockedByFrames ? (
                    <p className="mt-3 text-caption text-cv-text-tertiary">{model.label} uses either frames or references. Remove the frames to add references.</p>
                  ) : null}
                  {model.images.references || references.length ? (
                    <p className="mt-3 text-caption text-cv-text-tertiary">{RIGHTS_NOTE}</p>
                  ) : null}
                </FormSection>
              ) : null}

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
              onPreview={openSamplePreview}
            />
          </div>

          <SampleRail aspect={aspect} exampleKey="ai-clip" label="AI Clip" />
        </div>
      </div>

      <SamplePreviewDrawer aspect={aspect} exampleKey="ai-clip" />
    </>
  );
}
