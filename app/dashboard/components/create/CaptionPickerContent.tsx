"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { captionIsCjk, captionIsRtl, captionLanguage, captionPreviewSample } from "@/lib/captions/locale";
import { fitUnbrokenWordSize } from "@/lib/captions/fit-word-size";
import {
  applyCaptionSettings,
  CAPTION_SIZES,
  LEGACY_CAPTION_STYLES as CAPTION_STYLES,
  captionLayout,
  getCaptionStyleById,
  type CaptionAnimation,
  type CaptionAspect,
  type CaptionPlacement,
  type CaptionRender,
  type CaptionSettings,
  type CaptionStyle,
} from "@/lib/captions/styles";
import { aspectToDimensions } from "@/lib/remotion/composition-config";
import { cn } from "@/lib/utils";
import { SegmentedControl } from "@/app/dashboard/components/create/ui";
import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Ban,
  Check,
  Pause,
  Pipette,
  Play,
} from "lucide-react";
import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";

const PLACEMENTS: { id: CaptionPlacement; label: string; icon: typeof AlignVerticalJustifyStart }[] = [
  { id: "top", label: "Top", icon: AlignVerticalJustifyStart },
  { id: "center", label: "Center", icon: AlignVerticalJustifyCenter },
  { id: "bottom", label: "Bottom", icon: AlignVerticalJustifyEnd },
];
const TEXT_COLORS = ["#FFFFFF", "#FDE047", "#BEF264", "#DFF7FF", "#FFEDD5"];
const BACKGROUND_COLORS = ["#7C2D12", "#1D4ED8", "transparent", "#000000", "#111827", "#052E16"];

const ANIMATION_LABEL: Record<CaptionAnimation, string> = {
  pop: "Pop in",
  fade: "Fade in",
  karaoke: "Word highlight",
  none: "Static",
};

/** Preview frame widths in CSS px. 288px keeps a 16:9 frame inside a 360px-wide bottom sheet. */
const FRAME_WIDTH: Record<"wide" | "narrow", Record<CaptionAspect, number>> = {
  wide: { "9:16": 200, "1:1": 260, "16:9": 300 },
  narrow: { "9:16": 120, "1:1": 140, "16:9": 288 },
};
const WORD_MS = 450;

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

/** Scales px values inside a CSS text-shadow from output pixels to preview pixels. */
function scaleShadow(shadow: string | null | undefined, scale: number): string | undefined {
  return shadow ? shadow.replace(/(-?\d*\.?\d+)px/g, (_, n: string) => `${(parseFloat(n) * scale).toFixed(2)}px`) : undefined;
}

/**
 * One caption chunk, styled like remotion/Caption.tsx at a given scale:
 * stroke behind fill, karaoke tint, active-word box, and underline focus.
 */
function CaptionChunk({ words, activeIndex, render, fontSize, scale, locale, laneWidthPx }: {
  words: string[];
  activeIndex: number;
  render: CaptionRender;
  fontSize: number;
  scale: number;
  locale: string;
  laneWidthPx: number;
}) {
  const activeBackground = render.activeWordBackground ?? null;
  const cjk = captionIsCjk(locale);
  const base: React.CSSProperties = {
    fontFamily: render.fontFamily,
    fontWeight: render.fontWeight,
    fontSize,
    lineHeight: 1.12,
    color: render.color,
    letterSpacing: `${render.letterSpacing}em`,
    textTransform: render.textTransform,
    overflowWrap: "normal",
    wordBreak: "keep-all",
    textShadow: scaleShadow(render.textShadow, scale),
    ...(render.strokeColor && render.strokeWidth > 0
      ? { WebkitTextStroke: `${Math.max(0.5, render.strokeWidth * scale)}px ${render.strokeColor}`, paintOrder: "stroke fill" }
      : {}),
  };
  const boxed: React.CSSProperties = activeBackground
    ? {
        display: "inline",
        padding: `${(render.activeWordBackgroundPaddingY ?? render.backgroundPaddingY) * scale}px ${(render.activeWordBackgroundPaddingX ?? render.backgroundPaddingX) * scale}px`,
        borderRadius: (render.activeWordBackgroundRadius ?? render.backgroundRadius) * scale,
        boxDecorationBreak: "clone",
        WebkitBoxDecorationBreak: "clone",
      }
    : {};
  return (
    <span
      lang={locale}
      dir={captionIsRtl(locale) ? "rtl" : "ltr"}
      style={{
        display: "inline-block",
        maxWidth: "100%",
        textAlign: "center",
        lineHeight: 1.12,
        background: render.background ?? undefined,
        padding: render.background ? `${render.backgroundPaddingY * scale}px ${render.backgroundPaddingX * scale}px` : undefined,
        borderRadius: render.background ? render.backgroundRadius * scale : undefined,
      }}
    >
      {words.map((word, index) => {
        const active = index === activeIndex;
        return (
          <span key={index} style={{
            ...base,
            ...boxed,
            display: "inline-block",
            whiteSpace: "nowrap",
            fontSize: fitUnbrokenWordSize(word, fontSize, render,
              laneWidthPx - 2 * Math.max(render.backgroundPaddingX, render.activeWordBackgroundPaddingX ?? 0) * scale - fontSize * 0.4 - 8, locale),
            color: active && render.animation === "karaoke" && render.highlightColor ? render.highlightColor : render.color,
            background: active ? activeBackground ?? undefined : activeBackground ? "transparent" : undefined,
            textDecoration: active && render.underlineActiveWord ? "underline" : undefined,
            textDecorationColor: active && render.underlineActiveWord ? render.highlightColor ?? render.color : undefined,
            textDecorationThickness: active && render.underlineActiveWord ? "0.1em" : undefined,
            textUnderlineOffset: active && render.underlineActiveWord ? "0.13em" : undefined,
            marginInlineEnd: index === words.length - 1 || cjk ? 0 : "0.3em",
          }}>{word}</span>
        );
      })}
    </span>
  );
}

/** True-to-scale frame that plays the sample sentence chunk by chunk, like the final render. */
function LiveFrame({ style, settings, aspect, locale, wide, playing }: {
  style: CaptionStyle;
  settings: CaptionSettings;
  aspect: CaptionAspect;
  locale: string;
  wide: boolean;
  playing: boolean;
}) {
  const { width, height } = aspectToDimensions(aspect);
  const layout = captionLayout(aspect, settings.size);
  const render = applyCaptionSettings(style.render, settings);
  const frameWidth = FRAME_WIDTH[wide ? "wide" : "narrow"][aspect];
  const scale = frameWidth / width;
  const words = useMemo(() => sampleWords(captionPreviewSample(locale), locale), [locale]);
  const perChunk = Math.max(1, render.maxWordsPerChunk);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!playing || words.length === 0) return;
    // Two extra beats hold the last word before the sentence loops.
    const id = window.setInterval(() => setStep((current) => (current + 1) % (words.length + 2)), WORD_MS);
    return () => window.clearInterval(id);
  }, [playing, words.length]);
  const wordIndex = Math.min(step, words.length - 1);
  const chunkIndex = Math.floor(wordIndex / perChunk);
  const chunk = words.slice(chunkIndex * perChunk, chunkIndex * perChunk + perChunk);
  const off = style.id === "off";

  return (
    <div
      className="relative overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-card"
      style={{ width: frameWidth, height: height * scale, background: off ? undefined : style.preview.background }}
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-linear-to-b from-white/8 via-transparent to-black/40" />
      <div className="absolute inset-x-[10%] border-x border-dashed border-white/10" style={{ top: "12%", bottom: "12%" }} />
      {off ? (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-caption text-cv-text-tertiary">
          <Ban className="h-5 w-5" aria-hidden />
          No captions
        </span>
      ) : (
        <div
          key={`${style.id}-${chunkIndex}`}
          className={render.animation === "none" ? undefined : "cv-animate-fade-in"}
          style={{
            position: "absolute",
            left: "50%",
            top: `${render.positionY * 100}%`,
            transform: "translate(-50%, -50%)",
            width: Math.min(layout.laneWidthPx * scale, frameWidth * 0.8),
            textAlign: "center",
          }}
        >
          <CaptionChunk
            words={chunk}
            activeIndex={wordIndex - chunkIndex * perChunk}
            render={render}
            fontSize={Math.max(8, layout.fontSizePx * scale)}
            scale={scale}
            locale={locale}
            laneWidthPx={Math.min(layout.laneWidthPx * scale, frameWidth * 0.8)}
          />
        </div>
      )}
      {!off ? (
        <span className="absolute inset-x-3 bottom-2 h-0.5 overflow-hidden rounded-full bg-white/15">
          <span
            className="block h-full rounded-full bg-white/60 transition-[width] duration-base ease-cv"
            style={{ width: `${((wordIndex + 1) / Math.max(1, words.length)) * 100}%` }}
          />
        </span>
      ) : null}
    </div>
  );
}

/** Gallery tile: the style's own lettering at a readable size, in the user's colors. */
function StyleTile({ style, settings, locale, selected, wide, onSelect }: {
  style: CaptionStyle;
  settings: CaptionSettings;
  locale: string;
  selected: boolean;
  wide: boolean;
  onSelect: () => void;
}) {
  const render = applyCaptionSettings(style.render, settings);
  const off = style.id === "off";
  const english = captionLanguage(locale) === "en";
  const words = useMemo(
    () => english
      ? style.preview.sample.split(" ")
      : sampleWords(captionPreviewSample(locale), locale).slice(0, Math.max(1, style.render.maxWordsPerChunk)),
    [english, locale, style],
  );
  const fontSize = wide ? 22 : 17;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "group flex min-w-0 flex-col gap-2 rounded-lg border p-1.5 text-left transition-[border-color,background-color,box-shadow] duration-fast ease-cv",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-elevated",
        selected
          ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)]"
          : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong hover:bg-cv-bg-elevated",
      )}
    >
      <span
        className={cn("relative flex aspect-video items-center justify-center overflow-hidden rounded-md px-3", off && "bg-cv-bg-deep")}
        style={off ? undefined : { background: style.preview.background }}
        aria-hidden
      >
        {off ? (
          <span className="flex flex-col items-center gap-1.5 text-caption text-cv-text-tertiary">
            <Ban className="h-5 w-5" aria-hidden />
            No captions
          </span>
        ) : (
          <CaptionChunk words={words} activeIndex={0} render={render} fontSize={fontSize} scale={fontSize / 72} locale={english ? "en" : locale} laneWidthPx={wide ? 250 : 150} />
        )}
        {selected ? (
          <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink shadow-sm">
            <Check className="size-3" strokeWidth={3} />
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 px-1.5 pb-1.5">
        <span className="truncate text-label font-semibold text-cv-text-primary">{style.label}</span>
        <span className="truncate font-mono text-caption tabular-nums text-cv-text-tertiary">
          {off ? "Hidden" : `${style.render.maxWordsPerChunk} words · ${ANIMATION_LABEL[style.render.animation]}`}
        </span>
        <span className="mt-1 hidden text-caption text-cv-text-tertiary group-hover:text-cv-text-secondary sm:line-clamp-2">
          {style.description}
        </span>
      </span>
    </button>
  );
}

function isLightColor(hex: string): boolean {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return false;
  const n = parseInt(match[1], 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150;
}

function FieldLabel({ children, value }: { children: React.ReactNode; value?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <span className="text-label font-medium text-cv-text-primary">{children}</span>
      {value ? <span className="font-mono text-caption uppercase tabular-nums text-cv-text-tertiary">{value}</span> : null}
    </div>
  );
}

const SWATCH_CLASS =
  "relative flex size-10 shrink-0 items-center justify-center rounded-full border transition-[border-color,box-shadow] duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-elevated";

function swatchState(selected: boolean): string {
  return selected
    ? "border-cv-accent shadow-[0_0_0_3px_var(--cv-gold-muted)]"
    : "border-cv-border-strong hover:border-cv-text-tertiary";
}

/** Preset swatches plus a custom picker; the custom swatch shows (and owns) any off-palette value. */
function SwatchRow({ colors, value, onPick, describe, customLabel, customFallback }: {
  colors: string[];
  value: string;
  onPick: (color: string) => void;
  describe: (color: string) => string;
  customLabel: string;
  customFallback: string;
}) {
  const current = value.toLowerCase();
  const isCustom = !colors.some((color) => color.toLowerCase() === current);
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((color) => {
        const selected = color.toLowerCase() === current;
        const transparent = color === "transparent";
        return (
          <button key={color} type="button" aria-label={describe(color)} aria-pressed={selected} title={transparent ? "None" : color}
            onClick={() => onPick(color)}
            className={cn(SWATCH_CLASS, swatchState(selected), transparent && "bg-cv-bg-deep text-cv-text-tertiary")}
            style={transparent ? undefined : { backgroundColor: color }}>
            {transparent && !selected ? <Ban className="h-4 w-4" aria-hidden /> : null}
            {selected ? (
              <Check aria-hidden strokeWidth={3}
                className={cn("size-4", transparent ? "text-cv-accent" : isLightColor(color) ? "text-cv-accent-ink" : "text-cv-text-primary")} />
            ) : null}
          </button>
        );
      })}
      <label title="Custom color"
        className={cn(SWATCH_CLASS, swatchState(isCustom), "cursor-pointer focus-within:ring-2 focus-within:ring-cv-accent focus-within:ring-offset-2 focus-within:ring-offset-cv-bg-elevated",
          isCustom ? "" : "border-dashed bg-cv-bg-deep text-cv-text-secondary hover:text-cv-text-primary")}
        style={isCustom && value !== "transparent" ? { backgroundColor: value } : undefined}>
        <input type="color" aria-label={customLabel}
          value={value === "transparent" ? customFallback : value}
          onChange={(event) => onPick(event.target.value)}
          className="absolute inset-0 size-full cursor-pointer rounded-full opacity-0" />
        <Pipette aria-hidden
          className={cn("pointer-events-none size-4", isCustom ? (isLightColor(value) ? "text-cv-accent-ink" : "text-cv-text-primary") : "")} />
      </label>
    </div>
  );
}

/** Same sticky footer recipe as the voice and music pickers. */
const FOOTER_CLASS =
  "sticky -bottom-4 -mx-4 -mb-4 mt-6 flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 py-3 sm:-bottom-5 sm:-mx-6 sm:-mb-5 sm:px-6 sm:py-4";

const capitalize = (value: string) => value[0].toUpperCase() + value.slice(1);

type CaptionTab = "style" | "customize";

export function CaptionPickerContent({ styleId, onStyleChange, settings, onSettingsChange, aspect, locale, onDone }: {
  styleId: string;
  onStyleChange: (id: string) => void;
  settings: CaptionSettings;
  onSettingsChange: (settings: CaptionSettings) => void;
  aspect: CaptionAspect;
  locale: string;
  onDone: () => void;
}) {
  const selectedStyle = getCaptionStyleById(styleId) ?? CAPTION_STYLES[0];
  const layout = captionLayout(aspect, settings.size);
  const set = (patch: Partial<CaptionSettings>) => onSettingsChange({ ...settings, ...patch });
  const captionsOff = selectedStyle.id === "off";
  const wide = useMediaQuery("(min-width: 768px)");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [paused, setPaused] = useState(false);
  const playing = !paused && !reducedMotion && !captionsOff;
  const [tab, setTab] = useState<CaptionTab>("style");
  const tabsId = useId();
  const tabs: { id: CaptionTab; label: string; meta: string }[] = [
    { id: "style", label: "Style", meta: String(CAPTION_STYLES.length - 1) },
    { id: "customize", label: "Customize", meta: "Position · size · color" },
  ];

  const sideBySide = !wide && aspect !== "16:9";
  const stageHeader = (
    <div className="flex items-center justify-between gap-2">
      <span className="text-caption font-medium text-cv-text-tertiary">Live preview</span>
      <span className="flex items-center gap-1.5">
        <span className="rounded-xs border border-cv-border px-1.5 py-0.5 font-mono text-caption tabular-nums text-cv-text-secondary">{aspect}</span>
        {!reducedMotion && !captionsOff ? (
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? "Play caption preview" : "Pause caption preview"}
            title={paused ? "Play" : "Pause"}
            className="inline-flex size-7 items-center justify-center rounded-sm border border-cv-border text-cv-text-secondary transition-colors duration-fast hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
          >
            {paused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
          </button>
        ) : null}
      </span>
    </div>
  );

  return (
    <div>
      <div className="md:grid md:grid-cols-[auto_minmax(0,1fr)] md:items-start md:gap-6">
        <div className="mb-5 rounded-lg border border-cv-border bg-cv-bg-deep p-4 md:sticky md:top-0 md:mb-0">
          {/* Narrow sheets put the frame beside its details so the style gallery stays in view. */}
          <div className={cn("flex gap-4", sideBySide ? "items-center" : "flex-col gap-3")}>
            {sideBySide ? null : stageHeader}
            <div className="flex shrink-0 justify-center">
              <LiveFrame style={selectedStyle} settings={settings} aspect={aspect} locale={locale} wide={wide} playing={playing} />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              {sideBySide ? stageHeader : null}
              <p className={cn("truncate text-label font-semibold text-cv-text-primary", !sideBySide && "text-center")}>{selectedStyle.label}</p>
              <dl className={cn("grid gap-1", sideBySide ? "grid-cols-1" : "grid-cols-3 text-center")}>
                {[
                  { label: "Text", value: `${layout.fontSizePx}px` },
                  { label: "Words", value: captionsOff ? "—" : String(selectedStyle.render.maxWordsPerChunk) },
                  { label: "Place", value: capitalize(settings.placement) },
                ].map((item) => (
                  <div key={item.label} className={cn("rounded-sm bg-cv-bg-surface px-2 py-1.5", sideBySide && "flex items-baseline justify-between gap-2")}>
                    <dt className="text-caption text-cv-text-tertiary">{item.label}</dt>
                    <dd className="font-mono text-caption font-medium tabular-nums text-cv-text-secondary">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <div
            role="tablist"
            aria-label="Caption options"
            className="flex gap-6 border-b border-cv-border"
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              const next: CaptionTab = tab === "style" ? "customize" : "style";
              setTab(next);
              document.getElementById(`${tabsId}-${next}-tab`)?.focus();
            }}
          >
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  id={`${tabsId}-${item.id}-tab`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`${tabsId}-${item.id}-panel`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "-mb-px flex items-baseline gap-2 border-b-2 pb-3 text-label font-medium transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                    active ? "border-cv-accent text-cv-text-primary" : "border-transparent text-cv-text-secondary hover:text-cv-text-primary",
                  )}
                >
                  {item.label}
                  <span className={cn("text-caption font-normal text-cv-text-tertiary", item.id === "style" ? "font-mono tabular-nums" : "hidden sm:inline")}>
                    {item.meta}
                  </span>
                </button>
              );
            })}
          </div>

          {tab === "style" ? (
            <div role="tabpanel" id={`${tabsId}-style-panel`} aria-labelledby={`${tabsId}-style-tab`} className="pt-4">
              <div className="grid grid-cols-2 gap-2">
                {CAPTION_STYLES.map((style) => (
                  <StyleTile
                    key={style.id}
                    style={style}
                    settings={settings}
                    locale={locale}
                    selected={style.id === styleId}
                    wide={wide}
                    onSelect={() => onStyleChange(style.id)}
                  />
                ))}
              </div>
              <p className="mt-3 text-caption text-cv-text-tertiary">
                Every style is included. Tiles use your colors; tune them under Customize.
              </p>
            </div>
          ) : (
            <div role="tabpanel" id={`${tabsId}-customize-panel`} aria-labelledby={`${tabsId}-customize-tab`} className="space-y-5 pt-4">
              {captionsOff ? (
                <p className="rounded-md border border-cv-border bg-cv-bg-card px-3 py-2 text-caption text-cv-text-secondary">
                  Captions are off. These settings apply once you pick a style.
                </p>
              ) : null}
              <div>
                <FieldLabel>Placement</FieldLabel>
                <SegmentedControl
                  ariaLabel="Caption placement"
                  value={settings.placement}
                  onChange={(placement) => set({ placement })}
                  options={PLACEMENTS.map(({ id, label, icon: Icon }) => ({
                    id,
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Icon className="h-4 w-4" aria-hidden />
                        {label}
                      </span>
                    ),
                  }))}
                />
              </div>
              <div>
                <FieldLabel>Caption size</FieldLabel>
                <SegmentedControl
                  ariaLabel="Caption size"
                  value={settings.size}
                  onChange={(size) => set({ size })}
                  options={CAPTION_SIZES.map((size) => ({
                    id: size,
                    label: capitalize(size),
                    sublabel: `${captionLayout(aspect, size).fontSizePx}px`,
                  }))}
                />
              </div>
              <div>
                <FieldLabel value={settings.textColor}>Text color</FieldLabel>
                <SwatchRow
                  colors={TEXT_COLORS}
                  value={settings.textColor}
                  onPick={(textColor) => set({ textColor })}
                  describe={(color) => `Use caption color ${color}`}
                  customLabel="Pick custom caption color"
                  customFallback="#FFFFFF"
                />
              </div>
              <div>
                <FieldLabel value={settings.backgroundColor === "transparent" ? "None" : settings.backgroundColor}>Word highlight</FieldLabel>
                <SwatchRow
                  colors={BACKGROUND_COLORS}
                  value={settings.backgroundColor}
                  onPick={(backgroundColor) => set({ backgroundColor })}
                  describe={(color) => color === "transparent" ? "Use transparent caption background" : `Use ${color} background`}
                  customLabel="Pick custom caption background"
                  customFallback="#000000"
                />
                <p className="mt-1.5 text-caption text-cv-text-tertiary">The box behind the word being spoken.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={FOOTER_CLASS}>
        <p className="min-w-0 truncate text-caption text-cv-text-secondary">
          <span className="font-semibold text-cv-text-primary">{selectedStyle.label}</span>
          {captionsOff ? null : <> · {capitalize(settings.placement)} · {capitalize(settings.size)} {layout.fontSizePx}px</>}
        </p>
        <button type="button" onClick={onDone} className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11 shrink-0 sm:min-h-10" })}>
          Use captions
        </button>
      </div>
    </div>
  );
}
