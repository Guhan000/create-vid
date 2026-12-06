// Shared pieces for the motion-graphics templates (R2a · A1): theme colors,
// the size unit, enter/exit motion, the backdrop and number formatting.
// Relative imports only (Remotion can't resolve "@/...").
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { EdlWord } from "../../../lib/engine/edl-types";
import type { themeColors } from "../../../lib/engine/templates";

export type Colors = ReturnType<typeof themeColors>;
export type TemplateFrame<P> = { props: P; colors: Colors; durationFrames: number; words?: EdlWord[] };

/** 1 unit = 1px on the short side of a 1080 frame. */
export function useUnit() {
  const { width, height } = useVideoConfig();
  return { unit: Math.min(width, height) / 1080, portrait: height > width, width, height };
}

/** 0 → 1 spring, starting `delay` frames in. */
export function useIn(delay = 0, stiffness = 170): number {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 18, stiffness, mass: 0.7 } });
}

/** 1 → 0 over the last 8 frames. */
export function useOut(durationFrames: number): number {
  const frame = useCurrentFrame();
  return interpolate(frame, [durationFrames - 8, durationFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

/** Eased 0 → 1 over [from, to] frames. */
export function useProgress(from: number, to: number): number {
  const frame = useCurrentFrame();
  return interpolate(frame, [from, Math.max(from + 1, to)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 3) });
}

export function formatNumber(value: number, decimals = 0): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export const Backdrop: React.FC<{ colors: Colors; children: React.ReactNode; durationFrames: number }> = ({ colors, children, durationFrames }) => {
  const frame = useCurrentFrame();
  const out = useOut(durationFrames);
  // A slow drift of the light keeps a still layout alive.
  const x = 50 + Math.sin(frame / 60) * 8;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at ${x}% 30%, ${colors.bg} 0%, ${colors.bg2} 85%)` }}>
      <AbsoluteFill style={{ opacity: out }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

/** A short accent bar that grows in (above titles). */
export const AccentBar: React.FC<{ colors: Colors; delay?: number; width?: number }> = ({ colors, delay = 0, width = 120 }) => {
  const { unit } = useUnit();
  const grow = useIn(delay);
  return <div style={{ width: interpolate(grow, [0, 1], [0, width * unit]), height: 6 * unit, borderRadius: 3 * unit, background: colors.accent }} />;
};
