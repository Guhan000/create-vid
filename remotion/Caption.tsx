import type { CaptionRender } from "../lib/captions/styles";
import type { RenderCaptionChunk } from "../lib/remotion/types";
import { interpolate } from "remotion";
import { captionIsCjk } from "../lib/captions/locale";

/**
 * One caption chunk. Animates per-style:
 *   - "pop"     — entrance scale + opacity ramp over ~6 frames.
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
}> = ({ chunk, frame, baseFontSize, render, locale }) => {
  const localFrame = frame - chunk.startFrame;
  const activeWordBackground =
    render.activeWordBackground ?? render.background ?? null;

  let scale = 1;
  let opacity = 1;
  if (!activeWordBackground && render.animation === "pop") {
    const p = interpolate(localFrame, [0, 6], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    scale = 0.72 + 0.28 * p + (p === 1 ? 0 : 0);
    opacity = p;
  } else if (!activeWordBackground && render.animation === "fade") {
    opacity = interpolate(localFrame, [0, 6], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }

  const fontSize = baseFontSize * render.fontSizeFactor;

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
    ...stroke,
  };

  const wrapperStyle: React.CSSProperties = {
    display: "inline-block",
    transform: `scale(${scale})`,
    opacity,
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
  const shouldRenderTimedWords =
    chunk.words.length > 0 &&
    (render.animation === "karaoke" || Boolean(activeWordBackground));
  const displayTextStyle: React.CSSProperties = activeWordBackground
    ? {
        display: "inline-block",
        padding: `${activeWordBackgroundPaddingY}px ${activeWordBackgroundPaddingX}px`,
        borderRadius: activeWordBackgroundRadius,
        backgroundClip: "padding-box",
      }
    : {};

  const stableActiveWordIndex = (() => {
    if (activeWordIndex >= 0) {
      return activeWordIndex;
    }
    if (chunk.words.length === 0) {
      return -1;
    }
    let previousWordIndex = -1;
    for (let i = chunk.words.length - 1; i >= 0; i--) {
      if (frame >= chunk.words[i].startFrame) {
        previousWordIndex = i;
        break;
      }
    }
    if (previousWordIndex >= 0 && frame < chunk.endFrame) {
      return previousWordIndex;
    }
    return frame < chunk.words[0].startFrame ? 0 : -1;
  })();

  if (shouldRenderTimedWords) {
    return (
      <span style={wrapperStyle}>
        {chunk.words.map((word, i) => {
          const active = i === stableActiveWordIndex;
          return (
            <span
              key={i}
              style={{
                ...baseTextStyle,
                ...displayTextStyle,
                color:
                  active &&
                  render.animation === "karaoke" &&
                  render.highlightColor
                    ? render.highlightColor
                    : baseTextStyle.color,
                background: active
                  ? (activeWordBackground ?? undefined)
                  : activeWordBackground
                    ? "transparent"
                    : undefined,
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
