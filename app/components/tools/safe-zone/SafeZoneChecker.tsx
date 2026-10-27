"use client";

import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { SafeZoneFrame, rectStyle } from "./SafeZoneFrame";
import { trackGoal } from "@/lib/analytics/track";
import {
  ELEMENT_PRESETS,
  FRAME,
  SAFE_PLATFORMS,
  hitsFor,
  safeRectForView,
  shapeName,
  snapInto,
  zonesFor,
  zonesForView,
  type ElementPresetId,
  type Rect,
  type SafeViewId,
} from "@/lib/content/video-specs";
import { downloadSafeZoneTemplate } from "@/lib/tools/safe-zone-template";
import { cn } from "@/lib/utils";
import { Check, Download, ImageUp, Magnet, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Media = { url: string; kind: "image" | "video"; name: string; width: number; height: number };
type Drag = { mode: "move" | "resize"; startX: number; startY: number; start: Rect; scale: number };

const VIEWS: { value: SafeViewId; label: string }[] = [
  { value: "all", label: "All three" },
  { value: "tiktok", label: "TikTok" },
  { value: "instagram", label: "Reels" },
  { value: "youtube", label: "Shorts" },
];
const TEMPLATE_NAMES: Record<SafeViewId, string> = { all: "combined", tiktok: "TikTok", instagram: "Reels", youtube: "Shorts" };
const MIN_SIZE = 40;
const STEP = 10;

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const round = (r: Rect): Rect => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) });
const presetRect = (id: ElementPresetId): Rect => ({ ...ELEMENT_PRESETS.find((p) => p.id === id)!.rect });

export function SafeZoneChecker(): React.ReactElement {
  const [view, setView] = useState<SafeViewId>("all");
  const [preset, setPreset] = useState<ElementPresetId>("caption");
  const [el, setEl] = useState<Rect>(() => presetRect("caption"));
  const [media, setMedia] = useState<Media | null>(null);
  const [labels, setLabels] = useState(true);
  const [gridCrop, setGridCrop] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const drag = useRef<Drag | null>(null);

  // Object URLs live until the next file or until the page closes.
  useEffect(() => {
    if (!media) return;
    return () => URL.revokeObjectURL(media.url);
  }, [media]);

  function loadFile(file: File | undefined): void {
    if (!file) return;
    const kind = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
    if (!kind) return;
    const url = URL.createObjectURL(file);
    if (kind === "image") {
      const img = new Image();
      img.onload = () => setMedia({ url, kind, name: file.name, width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    } else {
      // The <video> reports its size once metadata loads.
      setMedia({ url, kind, name: file.name, width: 0, height: 0 });
    }
    trackGoal("tool_generate", { tool: "safe_zone_checker", media: kind });
  }

  function choosePreset(id: ElementPresetId): void {
    setPreset(id);
    setEl(presetRect(id));
  }

  function startDrag(e: React.PointerEvent<HTMLElement>, mode: Drag["mode"]): void {
    const box = frameRef.current?.getBoundingClientRect();
    if (!box) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode, startX: e.clientX, startY: e.clientY, start: el, scale: FRAME.w / box.width };
  }

  function moveDrag(e: React.PointerEvent<HTMLElement>): void {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) * d.scale;
    const dy = (e.clientY - d.startY) * d.scale;
    const s = d.start;
    setEl(
      round(
        d.mode === "move"
          ? { ...s, x: clamp(s.x + dx, 0, FRAME.w - s.w), y: clamp(s.y + dy, 0, FRAME.h - s.h) }
          : { ...s, w: clamp(s.w + dx, MIN_SIZE, FRAME.w - s.x), h: clamp(s.h + dy, MIN_SIZE, FRAME.h - s.y) },
      ),
    );
  }

  function endDrag(): void {
    drag.current = null;
  }

  function onBoxKey(e: React.KeyboardEvent<HTMLDivElement>): void {
    const step = e.shiftKey ? STEP * 5 : STEP;
    const delta: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const d = delta[e.key];
    if (!d) return;
    e.preventDefault();
    setEl((r) => ({ ...r, x: clamp(r.x + d[0], 0, FRAME.w - r.w), y: clamp(r.y + d[1], 0, FRAME.h - r.h) }));
  }

  async function download(): Promise<void> {
    await downloadSafeZoneTemplate(view);
    trackGoal("tool_export", { tool: "safe_zone_checker", view });
  }

  const results = SAFE_PLATFORMS.map((p) => ({ p, hits: hitsFor(el, zonesFor(p)) }));
  const clearCount = results.filter((r) => r.hits.length === 0).length;
  const clearHere = hitsFor(el, zonesForView(view)).length === 0;
  const safe = safeRectForView(view);
  const shape = media && media.width ? shapeName(media.width, media.height) : null;
  const presetLabel = ELEMENT_PRESETS.find((p) => p.id === preset)!.label;

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {/* Preview */}
      <section aria-label="Preview" className="flex min-w-0 flex-col items-center gap-4 bg-cv-bg-deep p-5 sm:p-8">
        <div
          className={cn("w-full max-w-[340px] rounded-lg transition-shadow duration-base ease-cv", dragOver && "ring-2 ring-cv-accent ring-offset-4 ring-offset-cv-bg-deep")}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            loadFile(e.dataTransfer.files[0]);
          }}
        >
          <div ref={frameRef} className="relative touch-none select-none">
            <SafeZoneFrame view={view} labels={labels} gridCrop={gridCrop && view === "instagram"}>
              {media?.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element -- local object URL, never optimized
                <img src={media.url} alt={`Your frame: ${media.name}`} className="absolute inset-0 size-full object-cover" draggable={false} />
              ) : media?.kind === "video" ? (
                <video
                  src={media.url}
                  className="absolute inset-0 size-full object-cover"
                  muted
                  loop
                  autoPlay
                  playsInline
                  aria-label={`Your clip: ${media.name}`}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    setMedia((m) => (m && m.url === media.url ? { ...m, width: v.videoWidth, height: v.videoHeight } : m));
                  }}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-b from-cv-bg-elevated to-cv-bg-deep px-6 text-center text-cv-text-tertiary transition-colors duration-base ease-cv hover:text-cv-text-secondary"
                >
                  <ImageUp className="size-6" aria-hidden />
                  <span className="text-label font-medium">Drop a frame or clip here</span>
                  <span className="text-caption">PNG, JPG, MP4 or MOV. It stays on your device.</span>
                </button>
              )}
            </SafeZoneFrame>

            {/* The element being checked: drag to move, corner to resize, arrow keys to nudge. */}
            <div
              role="group"
              tabIndex={0}
              aria-label={`${presetLabel}, ${el.w} by ${el.h} pixels at ${el.x}, ${el.y}. Arrow keys move it, Shift moves further.`}
              className={cn(
                "absolute cursor-move rounded-sm border-2 outline-none transition-colors duration-fast ease-cv focus-visible:ring-2 focus-visible:ring-cv-text-primary",
                clearHere ? "border-cv-success bg-cv-success/15" : "border-cv-danger bg-cv-danger/20",
              )}
              style={rectStyle(el)}
              onPointerDown={(e) => startDrag(e, "move")}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={onBoxKey}
            >
              <span
                className={cn(
                  "pointer-events-none absolute -top-px left-0 -translate-y-full whitespace-nowrap rounded-t-xs px-1.5 py-0.5 font-mono text-caption font-semibold",
                  clearHere ? "bg-cv-success text-cv-bg-deep" : "bg-cv-danger text-cv-bg-deep",
                )}
              >
                {presetLabel}
              </span>
              <span
                className="absolute -bottom-2 -right-2 size-4 cursor-nwse-resize rounded-full border-2 border-cv-bg-deep bg-cv-text-primary"
                onPointerDown={(e) => startDrag(e, "resize")}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                aria-hidden
              />
            </div>
          </div>
        </div>

        <input ref={fileRef} type="file" accept="image/*,video/*" className="sr-only" tabIndex={-1} onChange={(e) => loadFile(e.target.files?.[0])} />
        <div className="flex w-full max-w-[340px] flex-wrap items-center justify-center gap-2">
          <Button variant="secondary" size="sm" icon={<ImageUp />} onClick={() => fileRef.current?.click()}>
            {media ? "Use another file" : "Upload a frame or clip"}
          </Button>
          {media ? (
            <Button variant="ghost" size="sm" onClick={() => setMedia(null)}>
              Clear
            </Button>
          ) : null}
        </div>
        {shape && !shape.vertical916 ? (
          <p className="flex w-full max-w-[340px] gap-2 rounded-md border border-cv-warning/40 bg-cv-warning/10 p-3 text-caption leading-relaxed text-cv-text-secondary">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-cv-warning" aria-hidden />
            <span>
              This file is {media!.width} × {media!.height} ({shape.ratio}), not 9:16. It&apos;s shown cropped to fill the frame; the apps may add bars instead. Export at 1080 × 1920 for an exact check.
            </span>
          </p>
        ) : null}
        {shape?.vertical916 ? (
          <p className="text-caption text-cv-text-tertiary">
            {media!.width} × {media!.height} · 9:16
          </p>
        ) : null}
      </section>

      {/* Controls and verdict */}
      <section aria-label="Safe zone check" className="flex min-w-0 flex-col gap-7 border-t border-cv-border p-5 sm:p-8 lg:border-l lg:border-t-0">
        <div className="flex flex-col gap-3">
          <p className="text-label font-medium text-cv-text-primary">Show the zones for</p>
          <SegmentedControl<SafeViewId> aria-label="App" value={view} onChange={setView} options={VIEWS} className="self-start" />
          <p className="text-caption leading-relaxed text-cv-text-tertiary">
            {view === "all" ? (
              <>
                The area none of the three apps covers: {safe.w} × {safe.h} px from {safe.x} px across and {safe.y}{" "}
                px down, minus TikTok&apos;s button column in the bottom-right corner.
              </>
            ) : (
              <>
                Clear area: {safe.w} × {safe.h} px from {safe.x} px across and {safe.y} px down on a 1080 × 1920 frame.
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-body text-cv-text-secondary">
              <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} className="size-4 accent-cv-accent" />
              Label the bands
            </label>
            {view === "instagram" ? (
              <label className="flex cursor-pointer items-center gap-2 text-body text-cv-text-secondary">
                <input type="checkbox" checked={gridCrop} onChange={(e) => setGridCrop(e.target.checked)} className="size-4 accent-cv-accent" />
                Show the 3:4 profile grid crop
              </label>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-label font-medium text-cv-text-primary">What are you placing?</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Element">
            {ELEMENT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={preset === p.id}
                onClick={() => choosePreset(p.id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-label font-medium transition-colors duration-fast ease-cv",
                  preset === p.id ? "border-cv-accent bg-cv-accent text-cv-accent-ink" : "border-cv-border-strong text-cv-text-secondary hover:text-cv-text-primary",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="text-caption text-cv-text-tertiary">Drag the box on the preview to where it sits in your video. Pull its corner to resize.</p>
          <p className="font-mono text-caption tabular-nums text-cv-text-secondary">
            x {el.x} · y {el.y} · {el.w} × {el.h} px
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t border-dashed border-cv-border-strong pt-5" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-2xl font-bold tracking-tight text-cv-text-primary">
              {clearCount === 3 ? "Clear on all three apps" : clearCount === 0 ? "Covered on all three apps" : `Clear on ${clearCount} of 3 apps`}
            </p>
            <Button variant="secondary" size="sm" icon={<Magnet />} onClick={() => setEl(snapInto(el, view))} disabled={clearHere}>
              Move into the safe area
            </Button>
          </div>
          <ul className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {results.map(({ p, hits }) => (
              <li key={p.id} className="flex items-start gap-3 py-3">
                <span
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full",
                    hits.length ? "bg-cv-danger/15 text-cv-danger" : "bg-cv-success/15 text-cv-success",
                  )}
                >
                  {hits.length ? <X className="size-3.5" strokeWidth={3} aria-hidden /> : <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                </span>
                <div className="min-w-0">
                  <p className="text-body font-semibold text-cv-text-primary">
                    {p.name}
                    <span className="sr-only">{hits.length ? ": covered" : ": clear"}</span>
                  </p>
                  <p className="text-caption text-cv-text-secondary">
                    {hits.length ? hits.map((h) => `${h.label}, ${h.px} px in`).join(" · ") : "Nothing in the app sits on top of it."}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-auto flex flex-col gap-3 rounded-md border border-cv-border bg-cv-bg-deep p-4">
          <p className="text-body font-semibold text-cv-text-primary">Use it while you edit</p>
          <p className="text-caption leading-relaxed text-cv-text-secondary">
            A transparent 1080 × 1920 PNG of the zones shown above. Put it on the top track in CapCut, Premiere or Resolve, and hide it before you export.
          </p>
          <Button variant="secondary" size="sm" icon={<Download />} onClick={() => void download()} className="self-start">
            Download the {TEMPLATE_NAMES[view]} template
          </Button>
          <p className="text-caption text-cv-text-tertiary">Checked in your browser. Your file is never uploaded.</p>
        </div>
      </section>

      <div
        className="flex flex-col gap-4 border-t border-cv-border bg-cv-accent-wash p-5 sm:flex-row sm:items-center sm:p-6 lg:col-span-2"
        onClickCapture={() => trackGoal("tool_cta_click", { tool: "safe_zone_checker" })}
      >
        <div className="min-w-0 flex-1">
          <p className="text-title font-semibold text-cv-text-primary">Videos that come out 1080 × 1920 already.</p>
          <p className="mt-1 text-body text-cv-text-secondary">
            Give CreatVid a topic and get a scripted, voiced vertical video with word-by-word captions. Set caption placement to Center and they stay clear of the bottom band all three apps cover.
          </p>
        </div>
        <ModeGenerateButton href="/dashboard/create/faceless" size="md">
          Make a video
        </ModeGenerateButton>
      </div>
    </div>
  );
}
