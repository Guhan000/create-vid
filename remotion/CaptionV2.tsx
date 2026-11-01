import { interpolate, interpolateColors, spring } from "remotion";
import { isLightCaptionColor, type CaptionRender } from "../lib/captions/styles";
import type { RenderCaptionChunk } from "../lib/remotion/types";
import { captionIsCjk } from "../lib/captions/locale";
import { fitUnbrokenWordSize } from "../lib/captions/fit-word-size";

/**
 * A scaled word grows into the gaps beside it without moving them, so long
 * words scale less: the growth on each side stays under half the word gap.
 */
export function wordScaleFactor(text: string): number {
  const length = Array.from(text).length;
  return Math.max(0.35, Math.min(1, 5 / Math.max(1, length)));
}

/** Frames a highlight takes to ease in (and back out after its word ends). */
const HIGHLIGHT_EASE_FRAMES = 3;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Hex colour with an alpha (0–1) as rgba(); non-hex colours pass through. */
function withAlpha(color: string, alpha: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return color;
  const n = parseInt(match[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.round(clamp01(alpha) * 1000) / 1000})`;
}

/**
 * Chunk entrance and exit as opacity / translate / scale / blur. The exit is a
 * short fade-and-lift at the end of the chunk, so consecutive chunks hand over
 * smoothly instead of hard-cutting.
 */
export function captionChunkMotion(params: {
  render: CaptionRender;
  frame: number;
  startFrame: number;
  endFrame: number;
  fps: number;
}): { opacity: number; translateY: number; scale: number; blur: number } {
  const { render, frame, startFrame, endFrame, fps } = params;
  const local = frame - startFrame;
  const span = Math.max(1, endFrame - startFrame);
  // Short chunks shrink both animations so the text is fully visible in between.
  const entranceFrames = Math.max(2, Math.min(Math.round(fps * 0.2), Math.floor(span / 3)));
  const exitFrames = render.exit === "none" ? 0 : Math.max(2, Math.min(Math.round(fps * 0.14), Math.floor(span / 4)));
  let opacity = 1;
  let translateY = 0;
  let scale = 1;
  let blur = 0;
  const ramp = clamp01(local / entranceFrames);
  switch (render.entrance) {
    case "pop": {
      const s = spring({ frame: local, fps, config: { damping: 13, stiffness: 240, mass: 0.6 } });
      scale = interpolate(s, [0, 1], [0.8, 1]);
      opacity = clamp01(local / 2 + 0.2);
      break;
    }
    case "bounce": {
      const s = spring({ frame: local, fps, config: { damping: 8, stiffness: 200, mass: 0.7 } });
      scale = interpolate(s, [0, 1], [0.7, 1]);
      translateY = interpolate(s, [0, 1], [0.35, 0]);
      opacity = clamp01(local / 2 + 0.2);
      break;
    }
    case "slide":
      translateY = interpolate(ramp, [0, 1], [0.5, 0], { easing: (t) => 1 - (1 - t) ** 3 });
      opacity = ramp;
      break;
    case "blur":
      blur = interpolate(ramp, [0, 1], [10, 0]);
      scale = interpolate(ramp, [0, 1], [1.06, 1]);
      opacity = ramp;
      break;
    case "fade":
      opacity = ramp;
      break;
    default:
      break;
  }
  if (exitFrames > 0) {
    const remaining = endFrame - frame;
    if (remaining < exitFrames) {
      const out = clamp01(remaining / exitFrames);
      opacity *= out;
      translateY -= (1 - out) * 0.25;
      scale *= 1 - (1 - out) * 0.04;
    }
  }
  return { opacity: clamp01(opacity), translateY, scale, blur };
}

/** 0→1 as a word becomes the spoken one, back to 0 shortly after it ends. */
export function captionWordHighlight(frame: number, startFrame: number, endFrame: number): number {
  if (frame < startFrame) return 0;
  if (frame < endFrame) return clamp01((frame - startFrame + 1) / HIGHLIGHT_EASE_FRAMES);
  return clamp01(1 - (frame - endFrame + 1) / HIGHLIGHT_EASE_FRAMES);
}

/**
 * Pipeline v2 caption chunk: per-style entrance and smooth exit, the spoken
 * word eased into colour or into a box, and optional layers (stacked 3D
 * shadow, glow, gradient fill, word boxes, chunk bubble).
 */
export const CaptionChunkV2View: React.FC<{
  chunk: RenderCaptionChunk;
  frame: number;
  fps: number;
  baseFontSize: number;
  render: CaptionRender;
  locale?: string;
  laneWidthPx: number;
}> = ({ chunk, frame, fps, baseFontSize, render, locale, laneWidthPx }) => {
  const motion = captionChunkMotion({ render, frame, startFrame: chunk.startFrame, endFrame: chunk.endFrame, fps });
  const accent = render.highlightColor ?? "#FFD60A";
  const backgroundMode = render.highlightMode === "background";
  // Off: every word stays in the text colour (no tint, pop, glow, box or key-word emphasis).
  const highlightOff = render.highlightMode === "off";
  // Box mode: the box colour and the spoken word's colour inside it.
  const boxColor = render.activeWordBackground ?? accent;
  const accentText = render.activeWordTextColor ?? (isLightCaptionColor(boxColor) ? "#111111" : "#FFFFFF");
  const keywordColor = accent.toLowerCase() !== render.color.toLowerCase() ? accent : "#FFD60A";
  const activeScale = render.activeWordScale ?? 1.06;
  const box = render.wordBox ?? null;
  const highlightPadX = backgroundMode ? (render.activeWordBackgroundPaddingX ?? 14) : 0;
  const highlightPadY = backgroundMode ? (render.activeWordBackgroundPaddingY ?? 6) : 0;
  const padX = Math.max(box?.paddingX ?? 0, highlightPadX);
  const padY = Math.max(box?.paddingY ?? 0, highlightPadY);
  const radius = Math.max(box?.radius ?? 0, backgroundMode ? render.activeWordBackgroundRadius ?? 12 : 0);
  const stroke = render.strokeColor && render.strokeWidth > 0 && !render.gradientFill
    ? { WebkitTextStroke: `${render.strokeWidth}px ${render.strokeColor}`, paintOrder: "stroke fill" as const }
    : {};
  const fitWidth = laneWidthPx - 2 * Math.max(render.background ? render.backgroundPaddingX : 0, padX) - baseFontSize * 0.4 - 16;
  const cjk = captionIsCjk(locale);

  const wrapper: React.CSSProperties = {
    display: "inline-block",
    maxWidth: "100%",
    boxSizing: "border-box",
    textAlign: "center",
    lineHeight: 1.18,
    opacity: motion.opacity,
    transform: `translateY(${motion.translateY * 100}%) scale(${motion.scale})`,
    filter: [
      motion.blur > 0.05 ? `blur(${motion.blur.toFixed(2)}px)` : null,
      render.gradientFill ? "drop-shadow(0 4px 10px rgba(0,0,0,0.6))" : null,
    ].filter(Boolean).join(" ") || undefined,
    background: render.background ?? undefined,
    padding: render.background ? `${render.backgroundPaddingY}px ${render.backgroundPaddingX}px` : undefined,
    borderRadius: render.background ? render.backgroundRadius : undefined,
    boxShadow: render.background ? "0 8px 24px rgba(0,0,0,0.28)" : undefined,
  };

  return (
    <span style={wrapper}>
      {chunk.words.map((word, i) => {
        const amount = highlightOff ? 0 : captionWordHighlight(frame, word.startFrame, word.endFrame);
        const emphasis = !highlightOff && Boolean(word.emphasis);
        // Word reveal: a word appears as it is spoken (space is kept, no reflow).
        const revealed = render.entrance !== "reveal" ? 1 : clamp01((frame - word.startFrame + 1) / 3);
        const baseColor = emphasis && amount === 0 ? keywordColor : render.color;
        const color = backgroundMode
          ? interpolateColors(amount, [0, 1], [baseColor, accentText])
          : interpolateColors(amount, [0, 1], [baseColor, accent]);
        const solidFill = Boolean(render.gradientFill) && amount > 0.05;
        const shadows = [
          render.layerShadow ?? null,
          render.textShadow ?? null,
          render.activeGlow && amount > 0 ? `0 0 ${(0.18 * baseFontSize).toFixed(1)}px ${withAlpha(accent, 0.9 * amount)}, 0 0 ${(0.42 * baseFontSize).toFixed(1)}px ${withAlpha(accent, 0.55 * amount)}` : null,
        ].filter(Boolean).join(", ");
        const boxBackground = backgroundMode && amount > 0
          ? (box ? interpolateColors(amount, [0, 1], [box.background, boxColor]) : withAlpha(boxColor, amount))
          : box?.background;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              whiteSpace: "nowrap",
              fontFamily: render.fontFamily,
              fontWeight: render.fontWeight,
              fontSize: fitUnbrokenWordSize(word.text, baseFontSize, render, fitWidth, locale),
              letterSpacing: `${render.letterSpacing}em`,
              textTransform: render.textTransform,
              lineHeight: 1.12,
              overflowWrap: "normal",
              wordBreak: "keep-all",
              textShadow: shadows || undefined,
              ...stroke,
              ...(render.gradientFill && !solidFill
                ? {
                    backgroundImage: render.gradientFill,
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                    WebkitTextFillColor: "transparent",
                  }
                : { color }),
              ...(boxBackground
                ? {
                    background: boxBackground,
                    padding: `${padY}px ${padX}px`,
                    borderRadius: radius,
                    margin: `${Math.round(padY / 2)}px 0`,
                  }
                : {}),
              opacity: revealed,
              transform: `translateY(${(1 - revealed) * 30}%) scale(${1 + ((activeScale - 1) * amount + (emphasis ? 0.04 : 0)) * wordScaleFactor(word.text)})`,
              marginInlineEnd: i === chunk.words.length - 1 || cjk ? 0 : box || backgroundMode ? "0.22em" : "0.34em",
            }}
          >
            {word.text}
          </span>
        );
      })}
    </span>
  );
};
