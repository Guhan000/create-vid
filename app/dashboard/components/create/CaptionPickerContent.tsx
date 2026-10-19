"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { captionIsRtl, captionLanguage, captionPreviewSample } from "@/lib/captions/locale";
import {
  applyCaptionSettings,
  CAPTION_SIZES,
  CAPTION_STYLES,
  captionLayout,
  getCaptionStyleById,
  type CaptionAspect,
  type CaptionPlacement,
  type CaptionSettings,
  type CaptionStyle,
} from "@/lib/captions/styles";
import { aspectToDimensions } from "@/lib/remotion/composition-config";
import { cn } from "@/lib/utils";

const PLACEMENTS: CaptionPlacement[] = ["top", "center", "bottom"];
const TEXT_COLORS = ["#FFFFFF", "#FDE047", "#BEF264", "#DFF7FF", "#FFEDD5"];
const BACKGROUND_COLORS = ["#7C2D12", "#1D4ED8", "transparent", "#000000", "#111827", "#052E16"];

function CaptionSample({ style, settings, aspect, locale, compact = false }: {
  style: CaptionStyle;
  settings: CaptionSettings;
  aspect: CaptionAspect;
  locale: string;
  compact?: boolean;
}) {
  const { width, height } = aspectToDimensions(aspect);
  const layout = captionLayout(aspect, settings.size);
  const render = applyCaptionSettings(style.render, settings);
  const previewWidth = compact ? 120 : aspect === "9:16" ? 145 : aspect === "1:1" ? 220 : 320;
  const scale = previewWidth / width;
  const sample = captionPreviewSample(locale);
  const sampleSegments = Array.from(new Intl.Segmenter(captionLanguage(locale), { granularity: "word" }).segment(sample));
  const activeSegmentIndex = sampleSegments.findIndex((segment) => segment.isWordLike);
  return (
    <div
      className={cn("relative mx-auto overflow-hidden rounded-lg", compact ? "shrink-0" : "shadow-sm")}
      style={{ width: previewWidth, height: height * scale, background: style.preview.background }}
      aria-hidden="true"
    >
      <div className="absolute inset-x-[10%] border-x border-white/10" style={{ top: "12%", bottom: "12%" }} />
      {style.id !== "off" ? (
        <div
          lang={locale}
          dir={captionIsRtl(locale) ? "rtl" : "ltr"}
          style={{
            position: "absolute",
            left: "50%",
            top: `${render.positionY * 100}%`,
            transform: "translate(-50%, -50%)",
            width: Math.min(layout.laneWidthPx * scale, previewWidth * 0.8),
            textAlign: "center",
            boxSizing: "border-box",
          }}
        >
          <span style={{
            display: "inline-block",
            maxWidth: "100%",
            boxSizing: "border-box",
            fontFamily: render.fontFamily,
            fontWeight: render.fontWeight,
            fontSize: Math.max(8, layout.fontSizePx * scale),
            lineHeight: 1.12,
            color: render.color,
            letterSpacing: `${render.letterSpacing}em`,
            textTransform: render.textTransform,
            overflowWrap: "anywhere",
            textShadow: render.textShadow ?? undefined,
            WebkitTextStroke: render.strokeColor && render.strokeWidth > 0
              ? `${Math.max(0.5, render.strokeWidth * scale)}px ${render.strokeColor}` : undefined,
          }}>
            {sampleSegments.map((segment, index) => (
              <span key={index} style={index === activeSegmentIndex && render.activeWordBackground ? {
                background: render.activeWordBackground,
                padding: `${(render.activeWordBackgroundPaddingY ?? 0) * scale}px ${(render.activeWordBackgroundPaddingX ?? 0) * scale}px`,
                borderRadius: (render.activeWordBackgroundRadius ?? 0) * scale,
              } : undefined}>{segment.segment}</span>
            ))}
          </span>
        </div>
      ) : null}
    </div>
  );
}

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
  return (
    <div className="space-y-5">
      <div className="grid gap-5 rounded-lg border border-cv-border bg-cv-bg-deep/50 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-label font-medium text-cv-text-primary">Placement</legend>
            <div className="flex flex-wrap gap-2">
              {PLACEMENTS.map((placement) => (
                <button key={placement} type="button" aria-pressed={settings.placement === placement}
                  onClick={() => set({ placement })}
                  className={cn("min-h-11 rounded-md border px-3 text-label capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                    settings.placement === placement ? "border-cv-accent bg-cv-accent-wash text-cv-text-primary" : "border-cv-border bg-cv-bg-card text-cv-text-secondary")}>
                  {placement}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-label font-medium text-cv-text-primary">Caption size</legend>
            <div className="flex flex-wrap gap-2">
              {CAPTION_SIZES.map((size) => (
                <button key={size} type="button" aria-pressed={settings.size === size}
                  onClick={() => set({ size })}
                  className={cn("min-h-11 rounded-md border px-3 text-label capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                    settings.size === size ? "border-cv-accent bg-cv-accent-wash text-cv-text-primary" : "border-cv-border bg-cv-bg-card text-cv-text-secondary")}>
                  {size} <span className="text-cv-text-tertiary">{captionLayout(aspect, size).fontSizePx}px</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-label font-medium text-cv-text-primary">Caption color</legend>
            <div className="flex flex-wrap gap-2">
              {TEXT_COLORS.map((color) => (
                <button key={color} type="button"
                  aria-label={`Use caption color ${color}`}
                  aria-pressed={settings.textColor.toLowerCase() === color.toLowerCase()}
                  onClick={() => set({ textColor: color })}
                  className={cn("size-10 rounded-full border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                    settings.textColor.toLowerCase() === color.toLowerCase()
                      ? "border-cv-accent ring-2 ring-cv-accent/30" : "border-cv-border hover:border-cv-border-strong")}
                  style={{ backgroundColor: color }}
                />
              ))}
              <input type="color" aria-label="Pick custom caption color"
                value={settings.textColor === "transparent" ? "#FFFFFF" : settings.textColor}
                onChange={(event) => set({ textColor: event.target.value })}
                className="size-10 cursor-pointer rounded-full border border-cv-border bg-cv-bg-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent" />
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-label font-medium text-cv-text-primary">Background</legend>
            <div className="flex flex-wrap gap-2">
              {BACKGROUND_COLORS.map((color) => {
                const transparent = color === "transparent";
                return (
                  <button key={color} type="button"
                    aria-label={transparent ? "Use transparent caption background" : `Use ${color} background`}
                    aria-pressed={settings.backgroundColor.toLowerCase() === color.toLowerCase()}
                    onClick={() => set({ backgroundColor: color })}
                    className={cn("h-10 min-w-10 rounded-full border-2 px-2 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                      settings.backgroundColor.toLowerCase() === color.toLowerCase()
                        ? "border-cv-accent ring-2 ring-cv-accent/30" : "border-cv-border hover:border-cv-border-strong",
                      transparent ? "bg-cv-bg-deep text-cv-text-tertiary" : "")}
                    style={transparent ? undefined : { backgroundColor: color }}>
                    {transparent ? "None" : ""}
                  </button>
                );
              })}
              <input type="color" aria-label="Pick custom caption background"
                value={settings.backgroundColor === "transparent" ? "#000000" : settings.backgroundColor}
                onChange={(event) => set({ backgroundColor: event.target.value })}
                className="size-10 cursor-pointer rounded-full border border-cv-border bg-cv-bg-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent" />
            </div>
          </fieldset>
        </div>
        <div className="flex flex-col items-center justify-center gap-3">
          <CaptionSample style={selectedStyle} settings={settings} aspect={aspect} locale={locale} />
          <p className="text-center text-caption text-cv-text-secondary">
            {settings.size[0].toUpperCase() + settings.size.slice(1)} · {layout.fontSizePx}px in {aspect} output · {layout.laneWidthPx}px caption lane
          </p>
        </div>
      </div>
      <div>
        <h3 className="mb-3 text-label font-medium text-cv-text-primary">Style</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {CAPTION_STYLES.map((style) => (
            <button key={style.id} type="button" aria-pressed={style.id === styleId}
              onClick={() => onStyleChange(style.id)}
              className={cn("flex min-h-20 items-center gap-3 rounded-lg border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                style.id === styleId ? "border-cv-accent bg-cv-accent-wash" : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong")}
            >
              <CaptionSample style={style} settings={settings} aspect="16:9" locale={locale} compact />
              <span className="min-w-0">
                <span className="block text-label font-semibold text-cv-text-primary">{style.label}</span>
                <span className="block text-caption text-cv-text-tertiary">{style.description}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-cv-border pt-4">
        <p className="text-caption text-cv-text-secondary">{selectedStyle.label} · {settings.placement} · {layout.fontSizePx}px</p>
        <button type="button" onClick={onDone} className={buttonClasses({ variant: "primary", size: "md", className: "min-h-11" })}>
          Use captions
        </button>
      </div>
    </div>
  );
}
