// Kinetic text: the words appear in time with the narration. Without word
// times (no narration over it), they are spread evenly over the first 70%.
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { KineticProps } from "../../../lib/engine/templates";
import { DISPLAY_FONT } from "../fonts";
import { Backdrop, useUnit, type TemplateFrame } from "./shared";

export function kineticTimes(text: string, seconds: number, words?: { text: string; start: number }[]): { text: string; at: number }[] {
  const parts = text.split(/\s+/).filter(Boolean);
  if (words?.length) {
    // Words from the voice, matched in order; the rest follow the last one heard.
    let last = 0;
    return parts.map((p, i) => {
      const w = words[Math.min(i, words.length - 1)];
      last = i < words.length ? w.start : last + 0.25;
      return { text: p, at: Math.max(0, last) };
    });
  }
  const span = Math.max(0.5, seconds * 0.7);
  return parts.map((p, i) => ({ text: p, at: (i * span) / Math.max(1, parts.length) }));
}

export const Kinetic: React.FC<TemplateFrame<KineticProps>> = ({ props, colors, durationFrames, words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit } = useUnit();
  const t = frame / fps;
  const timed = kineticTimes(props.text, durationFrames / fps, words);
  const size = props.text.length > 140 ? 64 : props.text.length > 70 ? 80 : 104;
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", flexWrap: "wrap", alignContent: "center", justifyContent: "center", height: "100%", padding: "0 9%", gap: `${10 * unit}px ${22 * unit}px` }}>
        {timed.map((w, i) => {
          const local = (t - w.at) * fps;
          const show = interpolate(local, [0, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const current = t >= w.at && (i === timed.length - 1 || t < timed[i + 1].at);
          return (
            <span
              key={i}
              style={{
                fontFamily: DISPLAY_FONT,
                fontWeight: 700,
                fontSize: size * unit,
                lineHeight: 1.08,
                color: current ? colors.accent : colors.ink,
                opacity: show,
                transform: `translateY(${interpolate(show, [0, 1], [24 * unit, 0])}px) scale(${interpolate(show, [0, 1], [0.86, 1])})`,
                display: "inline-block",
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </Backdrop>
  );
};
