"use client";

import { CopyButton } from "../../niche/CopyButton";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { trackGoal } from "@/lib/analytics/track";
import {
  RATIO_PRESETS,
  cropPlan,
  decimalRatio,
  even,
  ffmpegCommands,
  fitPlan,
  fmt,
  nearestNamed,
  orientation,
  pct,
  presetById,
  simplify,
  solveHeight,
  solveWidth,
  type Size,
} from "@/lib/content/aspect-ratios";
import { cn } from "@/lib/utils";
import { ImageUp, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Method = "crop" | "bars" | "blur";
type Media = { url: string; kind: "image" | "video"; name: string };

const METHODS: { value: Method; label: string }[] = [
  { value: "crop", label: "Crop" },
  { value: "blur", label: "Fit, blurred" },
  { value: "bars", label: "Fit, bars" },
];

const MAX = 20000;
const digits = (s: string): number => Math.min(MAX, Number(s.replace(/[^\d]/g, "")) || 0);

function NumberInput({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }): React.ReactElement {
  return (
    <Field id={id} label={label}>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={value ? String(value) : ""}
        onChange={(e) => onChange(digits(e.target.value))}
        className="font-mono tabular-nums"
      />
    </Field>
  );
}

/** A simple scene (sky, ground, a person in the middle) so a crop is visible before anything is uploaded. */
function Scene(): React.ReactElement {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-cv-bg-elevated to-cv-bg-deep" aria-hidden>
      <div className="absolute inset-x-0 top-[66%] h-px bg-cv-border-strong" />
      <div className="absolute left-[18%] top-[16%] h-[14%] w-[8%] rounded-full bg-cv-accent/30" />
      <div className="absolute left-1/2 top-[28%] h-[16%] w-[9%] -translate-x-1/2 rounded-full bg-cv-accent" />
      <div className="absolute left-1/2 top-[46%] h-[34%] w-[16%] -translate-x-1/2 rounded-t-full bg-cv-accent/80" />
      <div className="absolute bottom-[12%] right-[8%] h-[34%] w-[12%] rounded-t-md bg-cv-border-strong" />
    </div>
  );
}

function MediaLayer({ media, className }: { media: Media | null; className?: string }): React.ReactElement {
  if (!media) return <Scene />;
  return media.kind === "image" ? (
    // eslint-disable-next-line @next/next/no-img-element -- local object URL, never optimized
    <img src={media.url} alt="" className={cn("absolute inset-0 size-full object-cover", className)} draggable={false} />
  ) : (
    <video src={media.url} className={cn("absolute inset-0 size-full object-cover", className)} muted loop autoPlay playsInline aria-hidden />
  );
}

export function AspectRatioCalculator(): React.ReactElement {
  const [src, setSrc] = useState<Size>({ w: 1920, h: 1080 });
  const [targetId, setTargetId] = useState<string>("9:16");
  const [target, setTarget] = useState<Size>({ w: 1080, h: 1920 });
  const [method, setMethod] = useState<Method>("crop");
  const [pos, setPos] = useState(50);
  const [media, setMedia] = useState<Media | null>(null);
  const [resizeW, setResizeW] = useState(1280);
  const [resizeH, setResizeH] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const tracked = useRef(false);

  // Shared links: /tools/aspect-ratio-calculator?w=1920&h=1080&to=9:16
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const w = digits(q.get("w") ?? "");
    const h = digits(q.get("h") ?? "");
    const p = presetById(q.get("to") ?? "");
    if (!(w && h) && !p) return;
    // Read after the first paint, so the static page renders first (same as the YouTube money calculator).
    const frame = window.requestAnimationFrame(() => {
      if (w && h) setSrc({ w, h });
      if (p) {
        setTargetId(p.id);
        setTarget({ ...p.size });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!media) return;
    return () => URL.revokeObjectURL(media.url);
  }, [media]);

  function used(what: string): void {
    if (tracked.current) return;
    tracked.current = true;
    trackGoal("tool_generate", { tool: "aspect_ratio_calculator", input: what });
  }

  function loadFile(file: File | undefined): void {
    if (!file) return;
    const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
    if (!kind) return;
    const url = URL.createObjectURL(file);
    if (kind === "image") {
      const img = new Image();
      img.onload = () => {
        setSrc({ w: img.naturalWidth, h: img.naturalHeight });
        setMedia({ url, kind, name: file.name });
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    } else {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => {
        if (v.videoWidth && v.videoHeight) setSrc({ w: v.videoWidth, h: v.videoHeight });
        setMedia({ url, kind, name: file.name });
      };
      v.onerror = () => URL.revokeObjectURL(url);
      v.src = url;
    }
    used(kind);
  }

  function pickTarget(id: string): void {
    const p = presetById(id);
    if (!p) return;
    setTargetId(id);
    setTarget({ ...p.size });
    used("preset");
  }

  const valid = src.w > 0 && src.h > 0;
  const tValid = target.w > 0 && target.h > 0;
  const ratio = valid ? simplify(src.w, src.h) : null;
  const near = valid ? nearestNamed(src.w, src.h) : null;
  const exactNamed = ratio && near && near.off < 0.0005;
  const crop = valid && tValid ? cropPlan(src, target, pos / 100) : null;
  const fit = valid && tValid ? fitPlan(src, target) : null;
  const cmds = valid && tValid ? ffmpegCommands(src, target, pos / 100) : null;
  const tRatio = tValid ? simplify(target.w, target.h) : null;
  const resizeRatio = ratio ?? { w: 16, h: 9 };
  const outH = resizeW ? solveHeight(resizeW, resizeRatio.w, resizeRatio.h) : 0;
  const outW = resizeH ? solveWidth(resizeH, resizeRatio.w, resizeRatio.h) : 0;
  const cmd = cmds ? cmds[method] : "";

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Inputs and the ratio */}
      <section aria-label="Your size" className="flex min-w-0 flex-col gap-7 p-5 sm:p-8">
        <div className="flex flex-col gap-4">
          <p className="text-label font-medium text-cv-text-primary">Your video or image</p>
          <div className="grid grid-cols-2 gap-3">
            <NumberInput id="ar-w" label="Width (px)" value={src.w} onChange={(w) => {
                setSrc((s) => ({ ...s, w }));
                used("typed");
              }} />
            <NumberInput id="ar-h" label="Height (px)" value={src.h} onChange={(h) => {
                setSrc((s) => ({ ...s, h }));
                used("typed");
              }} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" icon={<ImageUp />} onClick={() => fileRef.current?.click()}>
              {media ? "Use another file" : "Read the size from a file"}
            </Button>
            {media ? (
              <Button variant="ghost" size="sm" onClick={() => setMedia(null)}>
                Clear
              </Button>
            ) : null}
            <input ref={fileRef} type="file" accept="image/*,video/*" className="sr-only" tabIndex={-1} onChange={(e) => loadFile(e.target.files?.[0])} />
          </div>
          <p className="text-caption text-cv-text-tertiary">{media ? `${media.name} stays on your device. Nothing is uploaded.` : "Images and videos open in your browser only. Nothing is uploaded."}</p>
        </div>

        <div className="flex flex-col gap-3 border-t border-dashed border-cv-border-strong pt-5" aria-live="polite">
          <p className="text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">Aspect ratio</p>
          {ratio && near ? (
            <>
              <p className="font-display text-4xl font-bold tracking-tight text-cv-text-primary">
                {exactNamed && near.label !== `${ratio.w}:${ratio.h}` ? near.label : `${ratio.w}:${ratio.h}`}
              </p>
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-body" style={{ margin: 0 }}>
                <dt className="text-cv-text-secondary">Exact ratio</dt>
                <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                  {ratio.w}:{ratio.h}
                </dd>
                <dt className="text-cv-text-secondary">As a decimal</dt>
                <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                  {decimalRatio(src.w, src.h)}
                </dd>
                <dt className="text-cv-text-secondary">Closest common shape</dt>
                <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                  {near.label}
                  {near.off >= 0.0005 ? <span className="text-cv-text-tertiary"> ({(near.off * 100).toFixed(1)}% off)</span> : null}
                </dd>
                <dt className="text-cv-text-secondary">Orientation</dt>
                <dd className="text-cv-text-primary" style={{ margin: 0 }}>
                  {orientation(src.w, src.h)}
                </dd>
                <dt className="text-cv-text-secondary">Pixels</dt>
                <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                  {(src.w * src.h / 1_000_000).toFixed(2)} MP
                </dd>
              </dl>
              {src.w % 2 || src.h % 2 ? (
                <p className="flex gap-2 rounded-md border border-cv-warning/40 bg-cv-warning/10 p-3 text-caption leading-relaxed text-cv-text-secondary">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-cv-warning" aria-hidden />
                  <span>
                    An odd number of pixels. Most H.264 and H.265 exports need even sizes; use {fmt(even(src.w))} × {fmt(even(src.h))}.
                  </span>
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-body text-cv-text-secondary">Type a width and a height.</p>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-dashed border-cv-border-strong pt-5">
          <p className="text-label font-medium text-cv-text-primary">Resize, keeping {ratio ? `${ratio.w}:${ratio.h}` : "the ratio"}</p>
          <div className="grid grid-cols-2 gap-3">
            <NumberInput id="ar-rw" label="New width" value={resizeW} onChange={(w) => {
                setResizeW(w);
                setResizeH(0);
              }} />
            <NumberInput id="ar-rh" label="New height" value={resizeH} onChange={(h) => {
                setResizeH(h);
                setResizeW(0);
              }} />
          </div>
          <p className="font-mono text-body tabular-nums text-cv-text-primary">
            {resizeW && outH ? (
              <>
                {fmt(resizeW)} × {fmt(outH, 2)}
                {Number.isInteger(outH) && outH % 2 === 0 ? null : <span className="text-cv-text-tertiary"> → {fmt(resizeW)} × {fmt(even(outH))} for video</span>}
              </>
            ) : resizeH && outW ? (
              <>
                {fmt(outW, 2)} × {fmt(resizeH)}
                {Number.isInteger(outW) && outW % 2 === 0 ? null : <span className="text-cv-text-tertiary"> → {fmt(even(outW))} × {fmt(resizeH)} for video</span>}
              </>
            ) : (
              <span className="text-cv-text-tertiary">Type one side to get the other.</span>
            )}
          </p>
        </div>
      </section>

      {/* Converting to another shape */}
      <section aria-label="Convert to another shape" className="flex min-w-0 flex-col gap-6 border-t border-cv-border bg-cv-bg-deep p-5 sm:p-8 lg:border-l lg:border-t-0">
        <div className="flex flex-col gap-3">
          <p className="text-label font-medium text-cv-text-primary">Convert it to</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Target shape">
            {RATIO_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={targetId === p.id}
                title={`${p.size.w} × ${p.size.h} · ${p.use}`}
                onClick={() => pickTarget(p.id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 font-mono text-label font-medium tabular-nums transition-colors duration-fast ease-cv",
                  targetId === p.id ? "border-cv-accent bg-cv-accent text-cv-accent-ink" : "border-cv-border-strong text-cv-text-secondary hover:text-cv-text-primary",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="text-caption text-cv-text-tertiary">{presetById(targetId)?.use ?? "Custom size"}</p>
          <div className="grid grid-cols-2 gap-3">
            <NumberInput id="ar-tw" label="Output width" value={target.w} onChange={(w) => {
                setTarget((t) => ({ ...t, w }));
                setTargetId("custom");
              }} />
            <NumberInput id="ar-th" label="Output height" value={target.h} onChange={(h) => {
                setTarget((t) => ({ ...t, h }));
                setTargetId("custom");
              }} />
          </div>
          <SegmentedControl<Method> aria-label="Method" value={method} onChange={setMethod} options={METHODS} className="self-start" />
        </div>

        {crop && fit && tRatio ? (
          <>
            {/* Before → after */}
            <div className="flex items-end justify-center gap-4" aria-hidden>
              <div className="flex min-w-0 flex-col items-center gap-2" style={{ width: src.w >= src.h ? "56%" : "30%" }}>
                <div className="relative w-full overflow-hidden rounded-md border border-cv-border" style={{ aspectRatio: `${src.w} / ${src.h}` }}>
                  <MediaLayer media={media} />
                  {method === "crop" && crop.axis !== "none" ? (
                    <div
                      className="absolute border-2 border-cv-accent shadow-[0_0_0_9999px_rgb(0_0_0/0.55)]"
                      style={{ left: `${(crop.crop.x / src.w) * 100}%`, top: `${(crop.crop.y / src.h) * 100}%`, width: `${(crop.crop.w / src.w) * 100}%`, height: `${(crop.crop.h / src.h) * 100}%` }}
                    />
                  ) : null}
                </div>
                <span className="font-mono text-caption tabular-nums text-cv-text-tertiary">
                  {fmt(src.w)} × {fmt(src.h)}
                </span>
              </div>
              <div className="flex min-w-0 flex-col items-center gap-2" style={{ width: target.w >= target.h ? "40%" : "26%" }}>
                <div className="relative w-full overflow-hidden rounded-md border border-cv-border-strong bg-cv-bg-deep" style={{ aspectRatio: `${target.w} / ${target.h}` }}>
                  {method === "crop" ? (
                    <div
                      className="absolute"
                      style={{ width: `${(src.w / crop.crop.w) * 100}%`, height: `${(src.h / crop.crop.h) * 100}%`, left: `${(-crop.crop.x / crop.crop.w) * 100}%`, top: `${(-crop.crop.y / crop.crop.h) * 100}%` }}
                    >
                      <MediaLayer media={media} />
                    </div>
                  ) : (
                    <>
                      {method === "blur" ? (
                        <div className="absolute inset-0 scale-110 blur-md brightness-75">
                          <MediaLayer media={media} />
                        </div>
                      ) : null}
                      <div
                        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden"
                        style={{ width: `${(fit.fg.w / target.w) * 100}%`, height: `${(fit.fg.h / target.h) * 100}%` }}
                      >
                        <MediaLayer media={media} />
                      </div>
                    </>
                  )}
                </div>
                <span className="font-mono text-caption tabular-nums text-cv-text-tertiary">
                  {fmt(target.w)} × {fmt(target.h)}
                </span>
              </div>
            </div>

            {method === "crop" && crop.axis !== "none" ? (
              <label className="flex flex-col gap-2 text-label font-medium text-cv-text-primary">
                Where to cut: {pos < 34 ? (crop.axis === "x" ? "left" : "top") : pos > 66 ? (crop.axis === "x" ? "right" : "bottom") : "center"}
                <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="w-full accent-cv-accent" />
              </label>
            ) : null}

            <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 border-t border-cv-border pt-4 text-body" style={{ margin: 0 }} aria-live="polite">
              {method === "crop" ? (
                <>
                  <dt className="text-cv-text-secondary">Crop window</dt>
                  <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                    {fmt(crop.crop.w)} × {fmt(crop.crop.h)}
                  </dd>
                  <dt className="text-cv-text-secondary">Starts at (x, y)</dt>
                  <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                    {fmt(crop.crop.x)}, {fmt(crop.crop.y)}
                  </dd>
                  <dt className="text-cv-text-secondary">Picture you keep</dt>
                  <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                    {pct(crop.kept)}
                  </dd>
                  <dt className="text-cv-text-secondary">Scale to {fmt(target.w)} × {fmt(target.h)}</dt>
                  <dd className={cn("font-mono tabular-nums", crop.scale > 1.05 ? "text-cv-warning" : "text-cv-success")} style={{ margin: 0 }}>
                    {crop.scale > 1.005 ? `enlarge ${crop.scale.toFixed(2)}×` : crop.scale < 0.995 ? `shrink ${(1 / crop.scale).toFixed(2)}×` : "1:1"}
                  </dd>
                </>
              ) : (
                <>
                  <dt className="text-cv-text-secondary">Picture size in the frame</dt>
                  <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                    {fmt(fit.fg.w)} × {fmt(fit.fg.h)}
                  </dd>
                  <dt className="text-cv-text-secondary">Screen the picture fills</dt>
                  <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                    {pct(fit.screen)}
                  </dd>
                  <dt className="text-cv-text-secondary">{fit.axis === "y" ? "Bars, top and bottom" : fit.axis === "x" ? "Bars, left and right" : "Bars"}</dt>
                  <dd className="font-mono tabular-nums text-cv-text-primary" style={{ margin: 0 }}>
                    {fit.axis === "none" ? "none" : `${fmt(fit.bar, 1)} px each`}
                  </dd>
                </>
              )}
            </dl>
            {method === "crop" && crop.scale > 1.05 ? (
              <p className="text-caption leading-relaxed text-cv-text-secondary">
                The crop is smaller than {fmt(target.w)} × {fmt(target.h)}, so it gets stretched and looks softer. A source at least {fmt(Math.ceil(src.w * crop.scale))} px wide keeps it sharp.
              </p>
            ) : null}

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <p className="text-label font-medium text-cv-text-primary">The same edit in ffmpeg</p>
                <CopyButton text={cmd} label="Copy the ffmpeg command" />
              </div>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-md border border-cv-border bg-cv-bg-surface p-3 font-mono text-caption leading-relaxed text-cv-text-secondary">{cmd}</pre>
              <p className="text-caption text-cv-text-tertiary">Rename input.mp4 to your file. Re-encodes the video at high quality and keeps the audio as it is.</p>
            </div>
          </>
        ) : (
          <p className="text-body text-cv-text-secondary">Type an output width and height.</p>
        )}
      </section>

      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "aspect_ratio_calculator" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Skip the crop: make it in the right shape.</p>
          <p className="mt-1 text-body text-cv-text-secondary">
            CreatVid writes, voices and captions a video from your topic and renders it at 9:16, 16:9 or 1:1, so nothing is lost to a crop.
          </p>
        </div>
        <ModeGenerateButton href="/dashboard/create/faceless" size="md">
          Make a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}
