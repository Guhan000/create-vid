/**
 * Caption style catalog. Each style is consumed by:
 *   1. The picker UI (`preview` block renders a mini caption sample).
 *   2. The Remotion <Caption /> component, which reads `render` to know what
 *      to draw on the frame.
 *
 * Keep this file framework-free (no React imports) so it can be shared between
 * the Next.js app and the Remotion bundle.
 */

export type CaptionStyleId =
  | "off"
  | "tiktok"
  | "hormozi"
  | "karaoke"
  | "neon"
  | "minimal"
  | "subtitle"
  | "center_bold"
  | "typewriter"
  | "broadcast"
  | "focus_underline"
  | "editorial"
  | "social_label"
  // Pipeline v2 styles (v2Only: hidden from the legacy picker).
  | "spotlight"
  | "glow_pop"
  | "retro_3d"
  | "gradient"
  | "bubble"
  | "word_reveal"
  | "cinematic"
  | "bold_box"
  | "comic";

export type CaptionPlacement = "top" | "center" | "bottom";
export type CaptionSize = "small" | "standard" | "large";
export type CaptionAspect = "9:16" | "1:1" | "16:9";

export type CaptionSettings = {
  placement: CaptionPlacement;
  size: CaptionSize;
  /** Hex colour; v2 also accepts "auto" (the style's own colour). */
  textColor: string;
  /** Legacy word-highlight box colour (also the v2 fallback for the box). */
  backgroundColor: string;
  /** v2: how the spoken word stands out. Absent = "background" (legacy look). */
  highlightMode?: CaptionHighlightMode;
  /**
   * v2: Text mode - colour of the spoken word. Box mode - colour of the spoken
   * word inside the box ("auto" = readable on the box). "auto" = style accent.
   */
  highlightColor?: string;
  /** v2 Box mode: colour of the box behind the spoken word; "auto" = style accent. */
  boxColor?: string;
};

/**
 * How the spoken word stands out: "off" (plain: every word in the text colour,
 * key-word emphasis too), "color" (shown as "Text": its letters tint) or
 * "background" (shown as "Box": a box behind it).
 */
export type CaptionHighlightMode = "off" | "color" | "background";

export const CAPTION_SIZES: CaptionSize[] = ["small", "standard", "large"];

export function captionLayout(aspect: CaptionAspect, size: CaptionSize) {
  const fontSizePx = aspect === "9:16"
    ? { small: 60, standard: 72, large: 84 }[size]
    : { small: 48, standard: 56, large: 64 }[size];
  return {
    fontSizePx,
    laneWidthPx: aspect === "16:9" ? 1200 : 864,
    maxLines: 2,
    safeTopFraction: 0.12,
    safeBottomFraction: 0.88,
  };
}

/** v2 chunk entrance (exit is a short fade-and-lift unless "none"). */
export type CaptionEntrance = "pop" | "bounce" | "slide" | "blur" | "fade" | "reveal" | "none";

export type CaptionAnimation =
  /** Each chunk pops in with a small scale + opacity ramp. */
  | "pop"
  /** Each chunk fades in. */
  | "fade"
  /** Within a visible chunk, the spoken word is highlighted. */
  | "karaoke"
  /** Plain instant swap, no animation. */
  | "none";

export type CaptionRender = {
  /** Vertical position as fraction of video height (0=top, 1=bottom). */
  positionY: number;
  /** Tailwind-free, raw CSS bag - used in both the Remotion bundle and the picker preview. */
  fontFamily: string;
  fontWeight: number;
  fontSizeFactor: number; // multiplier of base size (base = video height / 18)
  letterSpacing: number; // em
  textTransform: "uppercase" | "none";
  color: string;
  /** Stroke (text outline) - colour + width in px. */
  strokeColor: string | null;
  strokeWidth: number; // px
  /** Per-word highlight tint when animation is "karaoke". */
  highlightColor: string | null;
  /** Drop shadow CSS (or null). */
  textShadow: string | null;
  /** Background pill behind the chunk (or null). */
  background: string | null;
  backgroundPaddingX: number; // px
  backgroundPaddingY: number; // px
  backgroundRadius: number; // px
  /** Background pill for only the currently spoken word. */
  activeWordBackground?: string | null;
  activeWordBackgroundPaddingX?: number;
  activeWordBackgroundPaddingY?: number;
  activeWordBackgroundRadius?: number;
  underlineActiveWord?: boolean;
  animation: CaptionAnimation;
  /** Max words shown at once. */
  maxWordsPerChunk: number;
  // ── Pipeline v2 (ignored by the legacy renderer) ───────────────────────
  /** 2 = render with the v2 caption component. */
  version?: 2;
  entrance?: CaptionEntrance;
  exit?: "fade" | "none";
  /** How the spoken word stands out, and its colour. */
  highlightMode?: CaptionHighlightMode;
  /** Scale of the spoken word (1 = none). */
  activeWordScale?: number;
  /** CSS gradient used as the text fill (no stroke/text-shadow mixing). */
  gradientFill?: string | null;
  /** Extra stacked text-shadow layer (3D extrude). */
  layerShadow?: string | null;
  /** Glow drawn around the spoken word in the highlight colour. */
  activeGlow?: boolean;
  /** Box mode: colour of the spoken word inside its box (null = readable contrast). */
  activeWordTextColor?: string | null;
  /** Box behind every word (the spoken one uses the highlight colour in background mode). */
  wordBox?: { background: string; paddingX: number; paddingY: number; radius: number } | null;
};

export type CaptionStyle = {
  id: CaptionStyleId;
  /** Pipeline v2 only: hidden from the legacy picker and its renders. */
  v2Only?: boolean;
  label: string;
  description: string;
  /** Credit cost shown next to the choice in the picker. */
  credits: number;
  /** Quick visual fingerprint used by the picker preview block. */
  preview: {
    sample: string;
    background: string;
  };
  render: CaptionRender;
};

export const DEFAULT_CAPTION_SETTINGS: CaptionSettings = {
  placement: "bottom",
  size: "standard",
  textColor: "#FFFFFF",
  backgroundColor: "#111827",
};

const CAPTION_POSITION_Y: Record<CaptionPlacement, number> = {
  top: 0.2,
  center: 0.5,
  bottom: 0.76,
};

function normalizeColor(value: string | null | undefined, fallback: string): string {
  const color = value?.trim();
  if (!color) return fallback;
  if (color === "transparent") return color;
  return /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
}

/** Pipeline v2 defaults for a new video: small text, spoken word in colour. */
export const DEFAULT_CAPTION_SETTINGS_V2: CaptionSettings = {
  placement: "bottom",
  size: "small",
  textColor: "auto",
  backgroundColor: "#111827",
  highlightMode: "color",
  highlightColor: "auto",
  boxColor: "auto",
};

/** v2 picker swatches: caption colours drawn into the video (data, not UI tokens). */
export const CAPTION_HIGHLIGHT_SWATCHES_V2 = ["#FFD60A", "#22D3EE", "#BEF264", "#FF4D6D", "#A78BFA", "#FFFFFF"];
export const CAPTION_TEXT_SWATCHES_V2 = ["#FFFFFF", "#FDE047", "#F8F4EC", "#111111"];
export const CAPTION_BOX_SWATCHES_V2 = ["#FFD60A", "#22D3EE", "#FF4D6D", "#7C3AED", "#111111", "#FFFFFF"];

/** The v2 default style for videos that show captions by default. */
export const DEFAULT_CAPTION_STYLE_V2: CaptionStyleId = "spotlight";

export function normalizeCaptionSettings(
  settings: Partial<CaptionSettings> | null | undefined,
): CaptionSettings {
  const placement = settings?.placement;
  const size = settings?.size;
  const highlightMode = settings?.highlightMode;
  const highlightColor = settings?.highlightColor?.trim();
  const boxColor = settings?.boxColor?.trim();
  return {
    placement:
      placement === "top" || placement === "center" || placement === "bottom"
        ? placement
        : DEFAULT_CAPTION_SETTINGS.placement,
    size: size === "small" || size === "standard" || size === "large" ? size : "standard",
    textColor: settings?.textColor?.trim() === "auto"
      ? "auto"
      : normalizeColor(settings?.textColor, DEFAULT_CAPTION_SETTINGS.textColor),
    backgroundColor: normalizeColor(settings?.backgroundColor, DEFAULT_CAPTION_SETTINGS.backgroundColor),
    // v2 keys only when present, so legacy settings normalise exactly as before.
    ...(highlightMode === "off" || highlightMode === "color" || highlightMode === "background" ? { highlightMode } : {}),
    ...(highlightColor === "auto" || (highlightColor && /^#[0-9a-f]{6}$/i.test(highlightColor))
      ? { highlightColor } : {}),
    ...(boxColor === "auto" || (boxColor && /^#[0-9a-f]{6}$/i.test(boxColor)) ? { boxColor } : {}),
  };
}

export function applyCaptionSettings(
  render: CaptionRender,
  settings: Partial<CaptionSettings> | null | undefined,
): CaptionRender {
  const normalized = normalizeCaptionSettings(settings);
  const hasBackground = normalized.backgroundColor !== "transparent";
  return {
    ...render,
    positionY: CAPTION_POSITION_Y[normalized.placement],
    // "auto" only comes from the v2 picker; a legacy render keeps the style colour.
    color: normalized.textColor === "auto" ? render.color : normalized.textColor,
    background: null,
    activeWordBackground: hasBackground ? normalized.backgroundColor : null,
    activeWordBackgroundPaddingX: hasBackground ? Math.max(render.backgroundPaddingX, 20) : 0,
    activeWordBackgroundPaddingY: hasBackground ? Math.max(render.backgroundPaddingY, 10) : 0,
    activeWordBackgroundRadius: hasBackground ? Math.max(render.backgroundRadius, 10) : 0,
  };
}

/** v2: bottom captions sit a little lower (83%), clear of the platform buttons. */
export const CAPTION_POSITION_Y_V2: Record<CaptionPlacement, number> = {
  top: 0.2,
  center: 0.5,
  bottom: 0.83,
};

function legacyEntrance(animation: CaptionAnimation): CaptionEntrance {
  return animation === "pop" ? "pop" : animation === "none" ? "none" : "fade";
}

/** Luminance check that keeps text readable on a highlight box. */
export function isLightCaptionColor(hex: string): boolean {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return false;
  const n = parseInt(match[1], 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150;
}

/**
 * Pipeline v2 caption look: the style keeps its own colours, boxes and layers
 * (no flattening); the user's choices override them. The spoken word is
 * highlighted in "color" (text tint + scale) or "background" (a box) mode.
 * Settings without a mode render in "background" mode with the legacy box
 * colour, so rows made before this change keep their look.
 */
export function applyCaptionSettingsV2(
  render: CaptionRender,
  settings: Partial<CaptionSettings> | null | undefined,
): CaptionRender {
  const normalized = normalizeCaptionSettings(settings);
  const mode: CaptionHighlightMode = normalized.highlightMode ?? "background";
  const styleAccent = render.highlightColor ?? "#FFD60A";
  const hex = (value: string | undefined) => (value && value !== "auto" ? value : null);
  // Box colour: the chosen box colour; earlier v2 settings (no boxColor) used
  // the highlight colour for the box, and rows without a mode the legacy box.
  const box = normalized.boxColor !== undefined
    ? hex(normalized.boxColor) ?? styleAccent
    : hex(normalized.highlightColor)
      ?? (!normalized.highlightColor && normalized.backgroundColor !== "transparent" ? normalized.backgroundColor : styleAccent);
  // Inside a box the highlight colour colours the word (auto = readable contrast).
  const boxText = normalized.boxColor !== undefined ? hex(normalized.highlightColor) : null;
  const accent = mode === "background" ? box : hex(normalized.highlightColor) ?? styleAccent;
  return {
    ...render,
    version: 2,
    positionY: CAPTION_POSITION_Y_V2[normalized.placement],
    color: normalized.textColor === "auto" ? render.color : normalized.textColor,
    highlightMode: mode,
    highlightColor: accent,
    activeWordBackground: mode === "background" ? box : null,
    activeWordTextColor: mode === "background" ? boxText : null,
    activeWordBackgroundPaddingX: mode === "background" ? Math.max(render.backgroundPaddingX, 14) : 0,
    activeWordBackgroundPaddingY: mode === "background" ? Math.max(render.backgroundPaddingY, 6) : 0,
    activeWordBackgroundRadius: mode === "background" ? Math.max(render.backgroundRadius, 12) : 0,
    entrance: render.entrance ?? legacyEntrance(render.animation),
    exit: render.exit ?? (render.animation === "none" ? "none" : "fade"),
    activeWordScale: render.activeWordScale ?? 1.06,
  };
}

const tiktokRender: CaptionRender = {
  positionY: 0.7,
  fontFamily: "Inter, system-ui, sans-serif",
  fontWeight: 800,
  fontSizeFactor: 1,
  letterSpacing: -0.01,
  textTransform: "none",
  color: "#FFFFFF",
  strokeColor: "#000000",
  strokeWidth: 8,
  highlightColor: null,
  textShadow: "0 4px 18px rgba(0,0,0,0.55)",
  background: null,
  backgroundPaddingX: 0,
  backgroundPaddingY: 0,
  backgroundRadius: 0,
  animation: "pop",
  maxWordsPerChunk: 3,
};

const hormoziRender: CaptionRender = {
  positionY: 0.62,
  fontFamily: "Inter, system-ui, sans-serif",
  fontWeight: 900,
  fontSizeFactor: 1.05,
  letterSpacing: 0.02,
  textTransform: "uppercase",
  color: "#FDE047",
  strokeColor: "#000000",
  strokeWidth: 10,
  highlightColor: "#22C55E",
  textShadow: "0 6px 20px rgba(0,0,0,0.7)",
  background: null,
  backgroundPaddingX: 0,
  backgroundPaddingY: 0,
  backgroundRadius: 0,
  animation: "pop",
  maxWordsPerChunk: 3,
};

const karaokeRender: CaptionRender = {
  positionY: 0.78,
  fontFamily: "Inter, system-ui, sans-serif",
  fontWeight: 700,
  fontSizeFactor: 0.95,
  letterSpacing: 0,
  textTransform: "none",
  color: "#FFFFFF",
  strokeColor: "#000000",
  strokeWidth: 5,
  highlightColor: "#BEF264",
  textShadow: "0 2px 10px rgba(0,0,0,0.5)",
  background: null,
  backgroundPaddingX: 0,
  backgroundPaddingY: 0,
  backgroundRadius: 0,
  animation: "karaoke",
  maxWordsPerChunk: 3,
};

const neonRender: CaptionRender = {
  positionY: 0.5,
  fontFamily: "Inter, system-ui, sans-serif",
  fontWeight: 700,
  fontSizeFactor: 0.9,
  letterSpacing: 0.04,
  textTransform: "uppercase",
  color: "#BEF264",
  strokeColor: null,
  strokeWidth: 0,
  highlightColor: null,
  textShadow:
    "0 0 8px #BEF264, 0 0 18px rgba(190,242,100,0.7), 0 0 32px rgba(190,242,100,0.5)",
  background: null,
  backgroundPaddingX: 0,
  backgroundPaddingY: 0,
  backgroundRadius: 0,
  animation: "fade",
  maxWordsPerChunk: 2,
};

const minimalRender: CaptionRender = {
  positionY: 0.82,
  fontFamily: "Inter, system-ui, sans-serif",
  fontWeight: 600,
  fontSizeFactor: 0.75,
  letterSpacing: 0,
  textTransform: "none",
  color: "#FFFFFF",
  strokeColor: null,
  strokeWidth: 0,
  highlightColor: null,
  textShadow: "0 2px 10px rgba(0,0,0,0.55)",
  background: "rgba(0,0,0,0.45)",
  backgroundPaddingX: 18,
  backgroundPaddingY: 8,
  backgroundRadius: 10,
  animation: "fade",
  maxWordsPerChunk: 3,
};

const subtitleRender: CaptionRender = {
  positionY: 0.84,
  fontFamily: "Inter, system-ui, sans-serif",
  fontWeight: 650,
  fontSizeFactor: 0.78,
  letterSpacing: 0,
  textTransform: "none",
  color: "#FFFFFF",
  strokeColor: null,
  strokeWidth: 0,
  highlightColor: null,
  textShadow: "0 2px 10px rgba(0,0,0,0.55)",
  background: "rgba(0,0,0,0.62)",
  backgroundPaddingX: 20,
  backgroundPaddingY: 9,
  backgroundRadius: 8,
  animation: "fade",
  maxWordsPerChunk: 4,
};

const centerBoldRender: CaptionRender = {
  positionY: 0.5,
  fontFamily: "Inter, system-ui, sans-serif",
  fontWeight: 900,
  fontSizeFactor: 1.15,
  letterSpacing: -0.02,
  textTransform: "uppercase",
  color: "#FFFFFF",
  strokeColor: "#050505",
  strokeWidth: 9,
  highlightColor: null,
  textShadow: "0 8px 26px rgba(0,0,0,0.65)",
  background: null,
  backgroundPaddingX: 0,
  backgroundPaddingY: 0,
  backgroundRadius: 0,
  animation: "pop",
  maxWordsPerChunk: 2,
};

const typewriterRender: CaptionRender = {
  positionY: 0.76,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  fontWeight: 700,
  fontSizeFactor: 0.72,
  letterSpacing: 0.01,
  textTransform: "none",
  color: "#DFF7FF",
  strokeColor: null,
  strokeWidth: 0,
  highlightColor: "#FFFFFF",
  textShadow: "0 0 14px rgba(56,189,248,0.5)",
  background: "rgba(2,6,23,0.72)",
  backgroundPaddingX: 18,
  backgroundPaddingY: 8,
  backgroundRadius: 6,
  animation: "karaoke",
  maxWordsPerChunk: 3,
};

const broadcastRender: CaptionRender = {
  ...subtitleRender,
  fontWeight: 800,
  letterSpacing: 0.035,
  textTransform: "uppercase",
  backgroundPaddingX: 36,
  backgroundRadius: 2,
  animation: "none",
  maxWordsPerChunk: 4,
};

const focusUnderlineRender: CaptionRender = {
  ...karaokeRender,
  fontWeight: 750,
  strokeWidth: 0,
  strokeColor: null,
  highlightColor: "#FDE047",
  underlineActiveWord: true,
  animation: "karaoke",
};

const editorialRender: CaptionRender = {
  ...minimalRender,
  fontFamily: "Georgia, Noto Serif, serif",
  fontWeight: 700,
  letterSpacing: 0.005,
  animation: "none",
  maxWordsPerChunk: 4,
};

const socialLabelRender: CaptionRender = {
  ...hormoziRender,
  fontWeight: 850,
  letterSpacing: 0.06,
  textTransform: "uppercase",
  strokeWidth: 0,
  strokeColor: null,
  backgroundRadius: 32,
  backgroundPaddingX: 28,
  backgroundPaddingY: 12,
  animation: "pop",
  maxWordsPerChunk: 2,
};

// ── Pipeline v2 styles ─────────────────────────────────────────────────────
const v2Base: CaptionRender = {
  ...tiktokRender,
  version: 2,
  entrance: "pop",
  exit: "fade",
  activeWordScale: 1.1,
};

const spotlightRender: CaptionRender = {
  ...v2Base,
  fontFamily: "Montserrat, Inter, system-ui, sans-serif",
  fontWeight: 900,
  letterSpacing: -0.01,
  textTransform: "uppercase",
  color: "#FFFFFF",
  strokeColor: "#000000",
  strokeWidth: 7,
  highlightColor: "#FFD60A",
  textShadow: "0 6px 18px rgba(0,0,0,0.55)",
  entrance: "pop",
  activeWordScale: 1.12,
  maxWordsPerChunk: 3,
};

const glowPopRender: CaptionRender = {
  ...v2Base,
  fontFamily: "Poppins, Inter, system-ui, sans-serif",
  fontWeight: 800,
  letterSpacing: 0,
  color: "#FFFFFF",
  strokeColor: null,
  strokeWidth: 0,
  highlightColor: "#22D3EE",
  textShadow: "0 3px 12px rgba(0,0,0,0.6)",
  activeGlow: true,
  entrance: "blur",
  activeWordScale: 1.08,
  maxWordsPerChunk: 3,
};

const retro3dRender: CaptionRender = {
  ...v2Base,
  fontFamily: "Anton, Impact, system-ui, sans-serif",
  fontWeight: 400,
  letterSpacing: 0.02,
  textTransform: "uppercase",
  color: "#FFF7D6",
  strokeColor: "#1A0B2E",
  strokeWidth: 4,
  highlightColor: "#FFD60A",
  textShadow: null,
  layerShadow: "3px 3px 0 #FF3D7F, 6px 6px 0 #FF3D7F, 9px 9px 0 #1A0B2E, 12px 12px 18px rgba(0,0,0,0.45)",
  entrance: "bounce",
  activeWordScale: 1.1,
  maxWordsPerChunk: 2,
};

const gradientRender: CaptionRender = {
  ...v2Base,
  fontFamily: "Outfit, Inter, system-ui, sans-serif",
  fontWeight: 800,
  letterSpacing: -0.01,
  color: "#FFFFFF",
  strokeColor: null,
  strokeWidth: 0,
  highlightColor: "#FDE047",
  textShadow: null,
  gradientFill: "linear-gradient(180deg, #FFFFFF 20%, #C4B5FD 100%)",
  entrance: "slide",
  activeWordScale: 1.08,
  maxWordsPerChunk: 3,
};

const bubbleRender: CaptionRender = {
  ...v2Base,
  fontFamily: "Poppins, Inter, system-ui, sans-serif",
  fontWeight: 800,
  letterSpacing: 0,
  color: "#111111",
  strokeColor: null,
  strokeWidth: 0,
  highlightColor: "#7C3AED",
  textShadow: null,
  background: "#FFFFFF",
  backgroundPaddingX: 26,
  backgroundPaddingY: 12,
  backgroundRadius: 999,
  entrance: "bounce",
  activeWordScale: 1.06,
  maxWordsPerChunk: 3,
};

const wordRevealRender: CaptionRender = {
  ...v2Base,
  fontFamily: "Montserrat, Inter, system-ui, sans-serif",
  fontWeight: 800,
  letterSpacing: -0.01,
  color: "#FFFFFF",
  strokeColor: "#000000",
  strokeWidth: 6,
  highlightColor: "#BEF264",
  textShadow: "0 5px 16px rgba(0,0,0,0.55)",
  entrance: "reveal",
  activeWordScale: 1.1,
  maxWordsPerChunk: 4,
};

const cinematicRender: CaptionRender = {
  ...v2Base,
  fontFamily: "Bebas Neue, Oswald, Impact, system-ui, sans-serif",
  fontWeight: 400,
  letterSpacing: 0.12,
  textTransform: "uppercase",
  color: "#F8F4EC",
  strokeColor: null,
  strokeWidth: 0,
  highlightColor: "#F5D58A",
  textShadow: "0 2px 14px rgba(0,0,0,0.7)",
  entrance: "blur",
  activeWordScale: 1.04,
  maxWordsPerChunk: 4,
};

const boldBoxRender: CaptionRender = {
  ...v2Base,
  fontFamily: "Archivo Black, Inter, system-ui, sans-serif",
  fontWeight: 400,
  letterSpacing: 0,
  textTransform: "uppercase",
  color: "#FFFFFF",
  strokeColor: null,
  strokeWidth: 0,
  highlightColor: "#FFD60A",
  textShadow: null,
  wordBox: { background: "rgba(10,10,10,0.88)", paddingX: 14, paddingY: 6, radius: 10 },
  entrance: "pop",
  activeWordScale: 1.06,
  maxWordsPerChunk: 3,
};

const comicRender: CaptionRender = {
  ...v2Base,
  fontFamily: "Bangers, Impact, system-ui, sans-serif",
  fontWeight: 400,
  letterSpacing: 0.04,
  textTransform: "uppercase",
  color: "#FDE047",
  strokeColor: "#000000",
  strokeWidth: 8,
  highlightColor: "#FF4D6D",
  textShadow: null,
  layerShadow: "4px 5px 0 #000000",
  entrance: "bounce",
  activeWordScale: 1.14,
  maxWordsPerChunk: 2,
};

export const CAPTION_OFF_ID: CaptionStyleId = "off";

export const CAPTION_STYLES: CaptionStyle[] = [
  {
    id: "off",
    label: "Off",
    description: "No on-screen captions.",
    credits: 0,
    preview: { sample: "-", background: "transparent" },
    render: {
      ...minimalRender,
      animation: "none",
      maxWordsPerChunk: 0,
    },
  },
  {
    id: "tiktok",
    label: "TikTok bold",
    description: "Big bold white text, thick black stroke. The default short-form look.",
    credits: 0,
    preview: { sample: "BIG IDEA", background: "linear-gradient(140deg,#1f2937,#0f172a)" },
    render: tiktokRender,
  },
  {
    id: "hormozi",
    label: "Hormozi punch",
    description: "Bold yellow ALL CAPS with green word punches. Maximum dwell-time.",
    credits: 0,
    preview: { sample: "YOU NEED", background: "linear-gradient(140deg,#1c1917,#0c0a09)" },
    render: hormoziRender,
  },
  {
    id: "karaoke",
    label: "Karaoke highlight",
    description: "Two-three words at a time, the spoken word lights up.",
    credits: 0,
    preview: { sample: "follow along", background: "linear-gradient(140deg,#052e16,#022c22)" },
    render: karaokeRender,
  },
  {
    id: "neon",
    label: "Neon glow",
    description: "Lime-green neon glow, centered. Premium and quiet.",
    credits: 0,
    preview: { sample: "GLOW UP", background: "linear-gradient(140deg,#0c0a09,#020617)" },
    render: neonRender,
  },
  {
    id: "minimal",
    label: "Minimal pill",
    description: "Subtle white text on a soft dark pill. Best for premium / luxury voiceovers.",
    credits: 0,
    preview: { sample: "less is more", background: "linear-gradient(140deg,#1f1f1f,#0a0a0a)" },
    render: minimalRender,
  },
  {
    id: "subtitle",
    label: "Subtitle box",
    description: "Readable subtitle-style text in a grounded lower-third box.",
    credits: 0,
    preview: { sample: "clear subtitle", background: "linear-gradient(140deg,#111827,#030712)" },
    render: subtitleRender,
  },
  {
    id: "center_bold",
    label: "Center punch",
    description: "Large centered words for high-impact hooks and reveals.",
    credits: 0,
    preview: { sample: "WATCH THIS", background: "linear-gradient(140deg,#450a0a,#111827)" },
    render: centerBoldRender,
  },
  {
    id: "typewriter",
    label: "Typewriter",
    description: "Monospace caption with a tech/editorial feel and word highlight.",
    credits: 0,
    preview: { sample: "system online", background: "linear-gradient(140deg,#082f49,#020617)" },
    render: typewriterRender,
  },
  {
    id: "broadcast",
    label: "Broadcast lower-third",
    description: "Steady, bold captions for explainers and interviews.",
    credits: 0,
    preview: { sample: "The story begins", background: "linear-gradient(140deg,#1f2937,#030712)" },
    render: broadcastRender,
  },
  {
    id: "focus_underline",
    label: "Underline focus",
    description: "A precise underline tracks the spoken word.",
    credits: 0,
    preview: { sample: "Follow every word", background: "linear-gradient(140deg,#0f172a,#020617)" },
    render: focusUnderlineRender,
  },
  {
    id: "editorial",
    label: "Editorial serif",
    description: "A quieter literary treatment for narrated stories.",
    credits: 0,
    preview: { sample: "A new chapter", background: "linear-gradient(140deg,#312e2b,#111827)" },
    render: editorialRender,
  },
  {
    id: "social_label",
    label: "Social label",
    description: "Compact, energetic labels for fast social clips.",
    credits: 0,
    preview: { sample: "Look closer", background: "linear-gradient(140deg,#3b1d1d,#111827)" },
    render: socialLabelRender,
  },
  // Pipeline v2 styles.
  {
    id: "spotlight", v2Only: true, label: "Spotlight",
    description: "Heavy white caps with a thick outline; the spoken word pops in colour.",
    credits: 0, preview: { sample: "THIS IS IT", background: "linear-gradient(140deg,#1e1b4b,#0f172a)" }, render: spotlightRender,
  },
  {
    id: "glow_pop", v2Only: true, label: "Glow pop",
    description: "Clean white words; the spoken word glows in colour.",
    credits: 0, preview: { sample: "light it up", background: "linear-gradient(140deg,#042f2e,#020617)" }, render: glowPopRender,
  },
  {
    id: "retro_3d", v2Only: true, label: "Retro 3D",
    description: "Tall caps with a stacked 3D shadow and a bouncy entrance.",
    credits: 0, preview: { sample: "GAME ON", background: "linear-gradient(140deg,#4c1d95,#1e1b4b)" }, render: retro3dRender,
  },
  {
    id: "gradient", v2Only: true, label: "Gradient",
    description: "Bold words with a soft gradient fill that slide up into place.",
    credits: 0, preview: { sample: "dream big", background: "linear-gradient(140deg,#312e81,#0f172a)" }, render: gradientRender,
  },
  {
    id: "bubble", v2Only: true, label: "Bubble",
    description: "Dark words in a white rounded bubble with a playful bounce.",
    credits: 0, preview: { sample: "say hello", background: "linear-gradient(140deg,#7c3aed,#db2777)" }, render: bubbleRender,
  },
  {
    id: "word_reveal", v2Only: true, label: "Word reveal",
    description: "Words appear one by one exactly as they are spoken.",
    credits: 0, preview: { sample: "one by one", background: "linear-gradient(140deg,#14532d,#020617)" }, render: wordRevealRender,
  },
  {
    id: "cinematic", v2Only: true, label: "Cinematic",
    description: "Elegant wide-spaced caps that drift in from a soft blur.",
    credits: 0, preview: { sample: "THE NIGHT FELL", background: "linear-gradient(140deg,#292524,#0c0a09)" }, render: cinematicRender,
  },
  {
    id: "bold_box", v2Only: true, label: "Bold box",
    description: "Every word in its own solid box; the spoken one lights up.",
    credits: 0, preview: { sample: "STEP ONE", background: "linear-gradient(140deg,#1f2937,#111827)" }, render: boldBoxRender,
  },
  {
    id: "comic", v2Only: true, label: "Comic",
    description: "Punchy comic-book caps with a hard shadow and big pops.",
    credits: 0, preview: { sample: "BOOM!", background: "linear-gradient(140deg,#1d4ed8,#7c2d12)" }, render: comicRender,
  },
];

/**
 * Selectable caption looks in the legacy picker, excluding "Off" - used by
 * marketing copy. Count the v2 styles too once pipeline v2 is on for everyone.
 */
export const CAPTION_LOOK_COUNT = CAPTION_STYLES.filter((style) => style.id !== CAPTION_OFF_ID && !style.v2Only).length;

/**
 * The caption style a new generation stores: v2-only styles need the v2
 * renderer, so a legacy (v1) request falls back to the classic default.
 */
export function captionStyleForPipeline(styleId: string, pipelineVersion: 1 | 2): string {
  const style = STYLE_BY_ID.get(styleId as CaptionStyleId);
  return style?.v2Only && pipelineVersion !== 2 ? "tiktok" : styleId;
}

/** Styles the legacy (v1) picker offers. */
export const LEGACY_CAPTION_STYLES = CAPTION_STYLES.filter((style) => !style.v2Only);

const STYLE_BY_ID = new Map(CAPTION_STYLES.map((s) => [s.id, s] as const));

export function getCaptionStyleById(id: string): CaptionStyle | undefined {
  return STYLE_BY_ID.get(id as CaptionStyleId);
}

export function isValidCaptionStyleId(id: string | null | undefined): boolean {
  if (!id) return false;
  return STYLE_BY_ID.has(id as CaptionStyleId);
}
