// Animated stills (R2a · A2): one image with a camera move drawn by
// Remotion. Parallax lifts the subject (a cut-out PNG) off a softly blurred
// background and moves it a little more than the background, for depth.
import { AbsoluteFill, Img, interpolate, useCurrentFrame } from "remotion";
import type { EdlMotion } from "../../lib/engine/edl-types";

/** "static:image.png" = a file in the public folder (previews); anything else is a URL. */
export type MediaFn = (src: string) => string;

const ease = (x: number) => x * x * (3 - 2 * x) * 0.35 + x * 0.65;

/** Scale and shift (percent of the frame) for a motion at progress p (0 → 1). Pure; tested. */
export function stillTransform(motion: EdlMotion, p: number): { scale: number; x: number; y: number } {
  const t = ease(Math.max(0, Math.min(1, p)));
  switch (motion) {
    case "pull-out":
      return { scale: interpolate(t, [0, 1], [1.16, 1.02]), x: 0, y: 0 };
    case "pan-left":
      return { scale: 1.14, x: interpolate(t, [0, 1], [5, -5]), y: 0 };
    case "pan-right":
      return { scale: 1.14, x: interpolate(t, [0, 1], [-5, 5]), y: 0 };
    case "parallax":
      return { scale: interpolate(t, [0, 1], [1.06, 1.11]), x: interpolate(t, [0, 1], [1.2, -1.2]), y: 0 };
    case "push-in":
    default:
      return { scale: interpolate(t, [0, 1], [1.02, 1.16]), x: 0, y: 0 };
  }
}

/** The subject layer moves more than the background (parallax only). */
export function subjectTransform(p: number): { scale: number; x: number; y: number } {
  const t = ease(Math.max(0, Math.min(1, p)));
  return { scale: interpolate(t, [0, 1], [1.06, 1.17]), x: interpolate(t, [0, 1], [-1.5, 1.5]), y: interpolate(t, [0, 1], [0.6, -1]) };
}

const css = (m: { scale: number; x: number; y: number }) => `translate(${m.x}%, ${m.y}%) scale(${m.scale})`;
const fill: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover" };

export const StillLayer: React.FC<{ src: string; layer?: string; motion: EdlMotion; frames: number; media: MediaFn }> = ({ src, layer, motion, frames, media }) => {
  const frame = useCurrentFrame();
  const p = frames > 1 ? frame / (frames - 1) : 0;
  const parallax = motion === "parallax" && layer;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ transform: css(stillTransform(parallax ? "parallax" : motion === "parallax" ? "push-in" : motion, p)), filter: parallax ? `blur(${interpolate(p, [0, 1], [1, 4])}px)` : undefined }}>
        <Img src={media(src)} style={fill} />
      </AbsoluteFill>
      {parallax ? (
        <AbsoluteFill style={{ transform: css(subjectTransform(p)) }}>
          <Img src={media(layer)} style={fill} />
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
