import type { CaptionRender } from "../lib/captions/styles";
import type { RenderCaptionChunk } from "../lib/remotion/types";
import { interpolate } from "remotion";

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
}> = ({ chunk, frame, baseFontSize, render }) => {
  const localFrame = frame - chunk.startFrame;

  let scale = 1;
  let opacity = 1;
  if (render.animation === "pop") {
    const p = interpolate(localFrame, [0, 6], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    scale = 0.72 + 0.28 * p + (p === 1 ? 0 : 0);
    opacity = p;
  } else if (render.animation === "fade") {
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
    background: render.background ?? undefined,
    padding: render.background
      ? `${render.backgroundPaddingY}px ${render.backgroundPaddingX}px`
      : undefined,
    borderRadius: render.background ? render.backgroundRadius : undefined,
  };

  if (render.animation === "karaoke" && render.highlightColor) {
    return (
      <span style={wrapperStyle}>
        {chunk.words.map((word, i) => {
          const active = frame >= word.startFrame && frame < word.endFrame;
          return (
            <span
              key={i}
              style={{
                ...baseTextStyle,
                color: active ? render.highlightColor! : baseTextStyle.color,
                marginRight: i === chunk.words.length - 1 ? 0 : "0.3em",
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
