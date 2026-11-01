import type { CaptionRender } from "../lib/captions/styles";
import type { RenderCaptionChunk } from "../lib/remotion/types";
import { interpolate } from "remotion";
import { captionIsCjk } from "../lib/captions/locale";
import { fitUnbrokenWordSize } from "../lib/captions/fit-word-size";

/**
 * One caption chunk. Animates per-style:
 *   - "pop"     — quick visibility lift without changing the selected size.
 *   - "fade"    — entrance opacity ramp.
 *   - "karaoke" — chunk shows instantly; the currently-spoken word is tinted.
 *   - "none"    — instant.
 */
export const CaptionChunkView: React.FC<{
  chunk: RenderCaptionChunk;
  frame: number;
  baseFontSize: number;
  render: CaptionRender;
  locale?: string;
  laneWidthPx: number;
}> = ({ chunk, frame, baseFontSize, render, locale, laneWidthPx }) => {
  const localFrame = frame - chunk.startFrame;
  const activeWordBackground = render.activeWordBackground ?? null;

  let opacity = 1;
  if (!activeWordBackground && render.animation === "pop") {
    opacity = interpolate(localFrame, [0, 3], [0.88, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  } else if (!activeWordBackground && render.animation === "fade") {
    opacity = interpolate(localFrame, [0, 3], [0.85, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }

  const fontSize = baseFontSize;

  const textShadow = render.textShadow ?? undefined;
  const stroke =
    render.strokeColor && render.strokeWidth > 0
      ? {
          WebkitTextStroke: `${render.strokeWidth}px ${render.strokeColor}`,
          paintOrder: "stroke fill" as const,
        }
      : {};

  const baseTextStyle: React.CSSProperties = {
    fontFamily: render.fontFamily,
    fontWeight: render.fontWeight,
    fontSize,
    letterSpacing: `${render.letterSpacing}em`,
    textTransform: render.textTransform,
    color: render.color,
    lineHeight: 1.12,
    textShadow,
    overflowWrap: "normal",
    wordBreak: "keep-all",
    ...stroke,
  };

  const wrapperStyle: React.CSSProperties = {
    display: "inline-block",
    opacity,
    maxWidth: "100%",
    boxSizing: "border-box",
    background: render.background ?? undefined,
    padding: render.background
      ? `${render.backgroundPaddingY}px ${render.backgroundPaddingX}px`
      : undefined,
    borderRadius: render.background ? render.backgroundRadius : undefined,
    lineHeight: 1.12,
    overflowWrap: "normal",
    textAlign: "center",
  };

  const activeWordIndex = chunk.words.findIndex(
    (word) => frame >= word.startFrame && frame < word.endFrame,
  );
  const activeWordBackgroundPaddingX =
    render.activeWordBackgroundPaddingX ?? render.backgroundPaddingX;
  const activeWordBackgroundPaddingY =
    render.activeWordBackgroundPaddingY ?? render.backgroundPaddingY;
  const activeWordBackgroundRadius =
    render.activeWordBackgroundRadius ?? render.backgroundRadius;
  const shouldRenderTimedWords = chunk.words.length > 0;
  // Emphasis words use the style's highlight colour; styles without a distinct
  // highlight fall back to a legible warm yellow.
  const keywordColor =
    render.highlightColor && render.highlightColor.toLowerCase() !== render.color.toLowerCase()
      ? render.highlightColor
      : "#FFD60A";
  const displayTextStyle: React.CSSProperties = activeWordBackground
    ? {
        display: "inline",
        padding: `${activeWordBackgroundPaddingY}px ${activeWordBackgroundPaddingX}px`,
        borderRadius: activeWordBackgroundRadius,
        backgroundClip: "padding-box",
      }
    : {};

  if (shouldRenderTimedWords) {
    return (
      <span style={wrapperStyle}>
        {chunk.words.map((word, i) => {
          const active = i === activeWordIndex;
          return (
            <span
              key={i}
              style={{
                ...baseTextStyle,
                ...displayTextStyle,
                display: "inline-block",
                whiteSpace: "nowrap",
                fontSize: fitUnbrokenWordSize(word.text, fontSize, render,
                  laneWidthPx - 2 * Math.max(render.backgroundPaddingX, activeWordBackgroundPaddingX) - fontSize * 0.4 - 16, locale),
                color:
                  active &&
                  render.animation === "karaoke" &&
                  render.highlightColor
                    ? render.highlightColor
                    : word.emphasis
                      ? keywordColor
                      : baseTextStyle.color,
                // v2 keyword emphasis: a touch larger, never reflowing the line.
                transform: word.emphasis ? "scale(1.08)" : undefined,
                background: active
                  ? (activeWordBackground ?? undefined)
                  : activeWordBackground
                    ? "transparent"
                    : undefined,
                textDecoration: active && render.underlineActiveWord ? "underline" : undefined,
                textDecorationColor: active && render.underlineActiveWord ? render.highlightColor ?? render.color : undefined,
                textDecorationThickness: active && render.underlineActiveWord ? "0.1em" : undefined,
                textUnderlineOffset: active && render.underlineActiveWord ? "0.13em" : undefined,
                marginInlineEnd:
                  i === chunk.words.length - 1 || captionIsCjk(locale)
                    ? 0
                    : "0.3em",
              }}
            >
              {word.text}
            </span>
          );
        })}
      </span>
    );
  }

  return (
    <span style={wrapperStyle}>
      <span style={baseTextStyle}>{chunk.text}</span>
    </span>
  );
};
