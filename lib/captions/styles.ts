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
  | "social_label";

export type CaptionPlacement = "top" | "center" | "bottom";
export type CaptionSize = "small" | "standard" | "large";
export type CaptionAspect = "9:16" | "1:1" | "16:9";

export type CaptionSettings = {
  placement: CaptionPlacement;
  size: CaptionSize;
  textColor: string;
  backgroundColor: string;
};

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
};

export type CaptionStyle = {
  id: CaptionStyleId;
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

export function normalizeCaptionSettings(
  settings: Partial<CaptionSettings> | null | undefined,
): CaptionSettings {
  const placement = settings?.placement;
  const size = settings?.size;
  return {
    placement:
      placement === "top" || placement === "center" || placement === "bottom"
        ? placement
        : DEFAULT_CAPTION_SETTINGS.placement,
    size: size === "small" || size === "standard" || size === "large" ? size : "standard",
    textColor: normalizeColor(settings?.textColor, DEFAULT_CAPTION_SETTINGS.textColor),
    backgroundColor: normalizeColor(settings?.backgroundColor, DEFAULT_CAPTION_SETTINGS.backgroundColor),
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
    color: normalized.textColor,
    background: null,
    activeWordBackground: hasBackground ? normalized.backgroundColor : null,
    activeWordBackgroundPaddingX: hasBackground ? Math.max(render.backgroundPaddingX, 20) : 0,
    activeWordBackgroundPaddingY: hasBackground ? Math.max(render.backgroundPaddingY, 10) : 0,
    activeWordBackgroundRadius: hasBackground ? Math.max(render.backgroundRadius, 10) : 0,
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
];

/** Selectable caption looks, excluding "Off" - used by marketing copy. */
export const CAPTION_LOOK_COUNT = CAPTION_STYLES.filter((style) => style.id !== CAPTION_OFF_ID).length;

const STYLE_BY_ID = new Map(CAPTION_STYLES.map((s) => [s.id, s] as const));

export function getCaptionStyleById(id: string): CaptionStyle | undefined {
  return STYLE_BY_ID.get(id as CaptionStyleId);
}

export function isValidCaptionStyleId(id: string | null | undefined): boolean {
  if (!id) return false;
  return STYLE_BY_ID.has(id as CaptionStyleId);
}
