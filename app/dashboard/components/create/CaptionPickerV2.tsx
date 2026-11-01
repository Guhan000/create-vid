"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { SegmentedControl } from "@/app/dashboard/components/create/ui";
import { captionLanguage, captionPreviewSample } from "@/lib/captions/locale";
import {
  applyCaptionSettingsV2,
  CAPTION_BOX_SWATCHES_V2,
  CAPTION_HIGHLIGHT_SWATCHES_V2,
  CAPTION_STYLES,
  CAPTION_TEXT_SWATCHES_V2,
  captionLayout,
  getCaptionStyleById,
  isLightCaptionColor,
  type CaptionAspect,
  type CaptionHighlightMode,
  type CaptionPlacement,
  type CaptionRender,
  type CaptionSettings,
  type CaptionSize,
  type CaptionStyle,
} from "@/lib/captions/styles";
import { aspectToDimensions } from "@/lib/remotion/composition-config";
import type { RenderCaptionChunk } from "@/lib/remotion/types";
import { cn } from "@/lib/utils";
import { CaptionChunkV2View } from "@/remotion/CaptionV2";
import { loadCaptionFont, loadLatinCaptionFont } from "@/remotion/caption-font";
import { Ban, Check, Pipette, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

const FPS = 30;
/** Frames per sample word in the live preview (~0.43s, a natural speaking pace). */
const WORD_FRAMES = 13;
const PLACEMENTS: { id: CaptionPlacement; label: string }[] = [
  { id: "top", label: "Top" },
  { id: "center", label: "Middle" },
  { id: "bottom", label: "Bottom" },
];
const SIZES: { id: CaptionSize; label: string }[] = [
  { id: "small", label: "Small" },
  { id: "standard", label: "Medium" },
  { id: "large", label: "Large" },
];
const HIGHLIGHT_MODES: { id: CaptionHighlightMode; label: string; hint: string }[] = [
  { id: "off", label: "Off", hint: "Every word looks the same." },
  { id: "color", label: "Text", hint: "The word being spoken changes color." },
  { id: "background", label: "Box", hint: "A colored box appears behind the word being spoken." },
];
const HIGHLIGHT_COLORS = CAPTION_HIGHLIGHT_SWATCHES_V2;
const TEXT_COLORS = CAPTION_TEXT_SWATCHES_V2;
const BOX_COLORS = CAPTION_BOX_SWATCHES_V2;
/** v2 styles first (newest looks), then the classic ones; Off stays first. */
const PICKER_STYLES: CaptionStyle[] = [
  ...CAPTION_STYLES.filter((style) => style.id === "off"),
  ...CAPTION_STYLES.filter((style) => style.v2Only),
  ...CAPTION_STYLES.filter((style) => style.id !== "off" && !style.v2Only),
];

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Word-like segments with trailing punctuation folded into the previous word. */
function sampleWords(sample: string, locale: string): string[] {
  const words: string[] = [];
  for (const segment of new Intl.Segmenter(captionLanguage(locale), { granularity: "word" }).segment(sample)) {
    if (segment.isWordLike || words.length === 0) {
      if (segment.segment.trim()) words.push(segment.segment);
    } else if (segment.segment.trim()) {
      words[words.length - 1] += segment.segment;
    }
  }
  return words;
}

/** Sample words timed like real narration, grouped exactly as the render groups them. */
function sampleChunks(words: string[], perChunk: number): RenderCaptionChunk[] {
  const chunks: RenderCaptionChunk[] = [];
  for (let i = 0; i < words.length; i += perChunk) {
    const slice = words.slice(i, i + perChunk);
    const startFrame = i * WORD_FRAMES;
    chunks.push({
      text: slice.join(" "),
      startFrame,
      endFrame: startFrame + slice.length * WORD_FRAMES,
      words: slice.map((text, j) => ({ text, startFrame: startFrame + j * WORD_FRAMES, endFrame: startFrame + (j + 1) * WORD_FRAMES })),
    });
  }
  return chunks;
}

/** Loads the style's display font (and the narration script's font) like the render does. */
function useCaptionFonts(render: CaptionRender, locale: string, text: string): { ready: boolean; scriptFont: string | null } {
  const [state, setState] = useState<{ key: string; scriptFont: string | null } | null>(null);
  const key = `${render.fontFamily}|${render.fontWeight}|${locale}`;
  useEffect(() => {
    let active = true;
    Promise.all([
      captionLanguage(locale) !== "en" ? loadCaptionFont(locale, text).catch(() => null) : Promise.resolve(null),
      loadLatinCaptionFont(render.fontFamily, render.fontWeight, text).catch(() => undefined),
    ]).then(([scriptFont]) => {
      if (active) setState({ key, scriptFont });
    });
    return () => {
      active = false;
    };
  }, [key, locale, render.fontFamily, render.fontWeight, text]);
  return { ready: state?.key === key, scriptFont: state?.key === key ? state.scriptFont : null };
}

function withScriptFont(render: CaptionRender, scriptFont: string | null): CaptionRender {
  return scriptFont ? { ...render, fontFamily: scriptFont, fontWeight: 700, letterSpacing: 0, textTransform: "none" } : render;
}

/** True-to-scale frame running the real v2 caption component on a sample sentence. */
function LiveFrame({ style, settings, aspect, locale, frameWidth, playing }: {
  style: CaptionStyle;
  settings: CaptionSettings;
  aspect: CaptionAspect;
  locale: string;
  frameWidth: number;
  playing: boolean;
}) {
  const { width, height } = aspectToDimensions(aspect);
  const layout = captionLayout(aspect, settings.size);
  const render = applyCaptionSettingsV2(style.render, settings);
  const off = style.id === "off";
  const words = useMemo(() => sampleWords(captionPreviewSample(locale), locale), [locale]);
  const chunks = useMemo(() => sampleChunks(words, Math.max(1, render.maxWordsPerChunk)), [words, render.maxWordsPerChunk]);
  const total = words.length * WORD_FRAMES + FPS; // one second of rest before looping
  const [frame, setFrame] = useState(WORD_FRAMES + 4);
  const fonts = useCaptionFonts(render, locale, words.join(" "));
  useEffect(() => {
    if (!playing || off) return;
    let raf = 0;
    const started = performance.now();
    const tick = (now: number) => {
      setFrame(Math.floor(((now - started) / 1000) * FPS) % total);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, off, total]);
  const chunk = chunks.find((item) => frame >= item.startFrame && frame < item.endFrame) ?? null;
  const scale = frameWidth / width;

  return (
    <div
      className="relative overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-card"
      style={{ width: frameWidth, height: height * scale, background: off ? undefined : style.preview.background }}
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-linear-to-b from-white/8 via-transparent to-black/40" />
      {off ? (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-caption text-cv-text-tertiary">
          <Ban className="h-5 w-5" aria-hidden />
          No captions
        </span>
      ) : (
        <div className="absolute left-0 top-0 origin-top-left" style={{ width, height, transform: `scale(${scale})` }}>
          {chunk && fonts.ready ? (
            <div
              lang={locale}
              style={{
                position: "absolute",
                left: "50%",
                top: `${render.positionY * 100}%`,
                transform: "translate(-50%, -50%)",
                width: layout.laneWidthPx,
                maxWidth: "80%",
                textAlign: "center",
              }}
            >
              <CaptionChunkV2View
                chunk={chunk}
                frame={frame}
                fps={FPS}
                baseFontSize={layout.fontSizePx}
                laneWidthPx={layout.laneWidthPx}
                render={withScriptFont(render, fonts.scriptFont)}
                locale={locale}
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

/** Gallery tile: the style's own lettering, the first word highlighted. */
function StyleTile({ style, settings, locale, selected, onSelect }: {
  style: CaptionStyle;
  settings: CaptionSettings;
  locale: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const off = style.id === "off";
  const render = applyCaptionSettingsV2(style.render, { ...settings, placement: "center" });
  const english = captionLanguage(locale) === "en";
  const words = useMemo(
    () => (english ? style.preview.sample.split(" ") : sampleWords(captionPreviewSample(locale), locale).slice(0, Math.max(1, style.render.maxWordsPerChunk))),
    [english, locale, style],
  );
  const fonts = useCaptionFonts(render, english ? "en" : locale, words.join(" "));
  const chunk = sampleChunks(words, words.length)[0];
  // Output-pixel caption scaled into a 16:9 tile.
  const tileWidth = 1080;
  const scale = 0.21;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "group flex min-w-0 flex-col gap-1.5 rounded-lg border p-1.5 text-left transition-[border-color,background-color,box-shadow] duration-fast ease-cv",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-elevated",
        selected
          ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)]"
          : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong hover:bg-cv-bg-elevated",
      )}
    >
      <span
        className={cn("relative flex aspect-video items-center justify-center overflow-hidden rounded-md", off && "bg-cv-bg-deep")}
        style={off ? undefined : { background: style.preview.background }}
        aria-hidden
      >
        {off ? (
          <span className="flex flex-col items-center gap-1.5 text-caption text-cv-text-tertiary">
            <Ban className="h-5 w-5" aria-hidden />
            No captions
          </span>
        ) : chunk && fonts.ready ? (
          <span className="absolute left-1/2 top-1/2 text-center" style={{ width: tileWidth, transform: `translate(-50%, -50%) scale(${scale})` }}>
            <CaptionChunkV2View
              chunk={chunk}
              frame={chunk.words[0].startFrame + 8}
              fps={FPS}
              baseFontSize={92}
              laneWidthPx={tileWidth}
              render={{ ...withScriptFont(render, fonts.scriptFont), exit: "none" }}
              locale={english ? "en" : locale}
            />
          </span>
        ) : null}
        {selected ? (
          <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink shadow-sm">
            <Check className="size-3" strokeWidth={3} />
          </span>
        ) : null}
        {style.v2Only ? (
          <span className="absolute left-1.5 top-1.5 rounded-xs bg-cv-bg-deep/80 px-1.5 py-0.5 text-caption font-medium text-cv-accent">New</span>
        ) : null}
      </span>
      <span className="truncate px-1 pb-0.5 text-label font-semibold text-cv-text-primary">{style.label}</span>
    </button>
  );
}

const SWATCH_CLASS =
  "relative flex size-9 shrink-0 items-center justify-center rounded-full border transition-[border-color,box-shadow] duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-elevated";

function swatchState(selected: boolean): string {
  return selected ? "border-cv-accent shadow-[0_0_0_3px_var(--cv-gold-muted)]" : "border-cv-border-strong hover:border-cv-text-tertiary";
}

/** Auto (the style's own colour), presets, and a custom picker. */
function ColorRow({ label, colors, value, onPick }: {
  label: string;
  colors: string[];
  value: string;
  onPick: (color: string) => void;
}) {
  const current = value.toLowerCase();
  const isCustom = current !== "auto" && !colors.some((color) => color.toLowerCase() === current);
  return (
    <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={label}>
      <button
        type="button"
        role="radio"
        aria-checked={current === "auto"}
        onClick={() => onPick("auto")}
        title="Style default"
        className={cn(SWATCH_CLASS, swatchState(current === "auto"), "w-auto gap-1 bg-cv-bg-deep px-3 text-caption font-medium text-cv-text-secondary")}
      >
        <Sparkles className="size-3.5 text-cv-accent" aria-hidden />
        Auto
      </button>
      {colors.map((color) => {
        const selected = color.toLowerCase() === current;
        return (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${label} ${color}`}
            title={color}
            onClick={() => onPick(color)}
            className={cn(SWATCH_CLASS, swatchState(selected))}
            style={{ backgroundColor: color }}
          >
            {selected ? <Check aria-hidden strokeWidth={3} className={cn("size-4", isLightCaptionColor(color) ? "text-cv-accent-ink" : "text-cv-text-primary")} /> : null}
          </button>
        );
      })}
      <label
        title="Custom color"
        className={cn(SWATCH_CLASS, swatchState(isCustom), "cursor-pointer focus-within:ring-2 focus-within:ring-cv-accent",
          isCustom ? "" : "border-dashed bg-cv-bg-deep text-cv-text-secondary hover:text-cv-text-primary")}
        style={isCustom ? { backgroundColor: value } : undefined}
      >
        <input
          type="color"
          aria-label={`Custom ${label.toLowerCase()}`}
          value={isCustom ? value : colors[0]}
          onChange={(event) => onPick(event.target.value)}
          className="absolute inset-0 size-full cursor-pointer rounded-full opacity-0"
        />
        <Pipette aria-hidden className={cn("pointer-events-none size-4", isCustom ? (isLightCaptionColor(value) ? "text-cv-accent-ink" : "text-cv-text-primary") : "")} />
      </label>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-2">
      <div>
        <span className="block text-label font-medium text-cv-text-primary">{label}</span>
        {hint ? <span className="block text-caption text-cv-text-tertiary">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

const FOOTER_CLASS =
  "sticky -bottom-4 -mx-4 -mb-4 mt-6 flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 py-3 sm:-bottom-5 sm:-mx-6 sm:-mb-5 sm:px-6 sm:py-4";

/**
 * Pipeline v2 caption picker: one screen. Live preview on top, the style grid,
 * then position, size and how the spoken word is highlighted (colour or
 * background, with its colour). Text colour sits under "More".
 */
export function CaptionPickerV2({ styleId, onStyleChange, settings, onSettingsChange, aspect, locale, onDone }: {
  styleId: string;
  onStyleChange: (id: string) => void;
  settings: CaptionSettings;
  onSettingsChange: (settings: CaptionSettings) => void;
  aspect: CaptionAspect;
  locale: string;
  onDone: () => void;
}) {
  const selectedStyle = getCaptionStyleById(styleId) ?? PICKER_STYLES[0];
  const captionsOff = selectedStyle.id === "off";
  const set = (patch: Partial<CaptionSettings>) => onSettingsChange({ ...settings, ...patch });
  const wide = useMediaQuery("(min-width: 768px)");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const highlightMode = settings.highlightMode ?? "color";
  const modeInfo = HIGHLIGHT_MODES.find((mode) => mode.id === highlightMode) ?? HIGHLIGHT_MODES[1];
  const frameWidth = aspect === "16:9" ? (wide ? 340 : 288) : aspect === "1:1" ? (wide ? 240 : 180) : (wide ? 190 : 150);

  return (
    <div>
      <div className="md:grid md:grid-cols-[auto_minmax(0,1fr)] md:items-start md:gap-6">
        <div className="mb-5 flex flex-col items-center gap-2 md:sticky md:top-0 md:mb-0">
          <LiveFrame style={selectedStyle} settings={settings} aspect={aspect} locale={locale} frameWidth={frameWidth} playing={!reducedMotion} />
          <span className="text-caption text-cv-text-tertiary">{captionsOff ? "Captions off" : `${selectedStyle.label} · live preview`}</span>
        </div>

        <div className="min-w-0 space-y-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PICKER_STYLES.map((style) => (
              <StyleTile
                key={style.id}
                style={style}
                settings={settings}
                locale={locale}
                selected={style.id === selectedStyle.id}
                onSelect={() => onStyleChange(style.id)}
              />
            ))}
          </div>

          {captionsOff ? null : (
            <div className="space-y-4 rounded-lg border border-cv-border bg-cv-bg-deep/40 p-3 sm:p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Position">
                  <SegmentedControl ariaLabel="Caption position" options={PLACEMENTS} value={settings.placement}
                    onChange={(placement) => set({ placement })} />
                </Field>
                <Field label="Size">
                  <SegmentedControl ariaLabel="Caption size" options={SIZES} value={settings.size}
                    onChange={(size) => set({ size })} />
                </Field>
              </div>
              <Field label="Highlight spoken word" hint={modeInfo.hint}>
                <SegmentedControl ariaLabel="Highlight the word being spoken"
                  options={HIGHLIGHT_MODES.map(({ id, label }) => ({ id, label }))} value={highlightMode}
                  onChange={(mode) => set(mode === "background" && !settings.boxColor
                    ? { highlightMode: mode, boxColor: "auto" } : { highlightMode: mode })} />
              </Field>
              {highlightMode === "background" ? (
                <Field label="Box color" hint="Color of the box behind the word being spoken.">
                  <ColorRow label="Box color" colors={BOX_COLORS} value={settings.boxColor ?? "auto"}
                    onPick={(boxColor) => set({ boxColor })} />
                </Field>
              ) : null}
              {highlightMode === "off" ? null : (
                <Field
                  label="Spoken word color"
                  hint={highlightMode === "background"
                    ? "Color of the word inside the box. Auto keeps it readable."
                    : "Color of the word being spoken."}
                >
                  <ColorRow label="Spoken word color" colors={HIGHLIGHT_COLORS} value={settings.highlightColor ?? "auto"}
                    onPick={(highlightColor) => set({ highlightColor })} />
                </Field>
              )}
              <Field label="All words color" hint="Color of every caption word. Auto keeps the style's own color.">
                <ColorRow label="All words color" colors={TEXT_COLORS} value={settings.textColor}
                  onPick={(textColor) => set({ textColor })} />
              </Field>
            </div>
          )}
        </div>
      </div>

      <div className={FOOTER_CLASS}>
        <p className="min-w-0 truncate text-caption text-cv-text-secondary">
          <span className="font-medium text-cv-text-primary">{selectedStyle.label}</span>
          {captionsOff ? null : <> · {captionSettingsSummaryV2(settings)}</>}
        </p>
        <button type="button" onClick={onDone} className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 shrink-0 sm:min-h-10" })}>
          Done
        </button>
      </div>
    </div>
  );
}

/** Settings line for the form's caption row (v2). */
export function captionSettingsSummaryV2(settings: CaptionSettings): string {
  const place = PLACEMENTS.find((p) => p.id === settings.placement)?.label ?? "Bottom";
  const size = SIZES.find((s) => s.id === settings.size)?.label ?? "Small";
  const mode = settings.highlightMode ?? "color";
  return `${place} · ${size} · ${mode === "off" ? "no highlight" : mode === "background" ? "box highlight" : "text highlight"}`;
}
