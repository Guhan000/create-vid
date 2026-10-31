import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { RenderHookOverlay } from "../lib/remotion/types";

/**
 * Pipeline v2 opening hook card: the video's title pops in at the top third
 * for the first ~2 seconds, then lifts away before the first cut lands.
 * Sits above the picture but below captions (captions use zIndex 1000).
 */
export const HookOverlay: React.FC<{ hook: RenderHookOverlay; fontFamily: string }> = ({
  hook,
  fontFamily,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  if (frame >= hook.endFrame) return null;

  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 140, mass: 0.7 } });
  const outStart = hook.endFrame - Math.round(fps * 0.35);
  const exit = interpolate(frame, [outStart, hook.endFrame], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const portrait = height > width;
  const fontSize = Math.round((portrait ? width : height) * (hook.text.length > 40 ? 0.058 : 0.07));

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 900, alignItems: "center" }}>
      <div
        style={{
          position: "absolute",
          top: portrait ? "17%" : "12%",
          maxWidth: "84%",
          padding: `${Math.round(fontSize * 0.32)}px ${Math.round(fontSize * 0.55)}px`,
          borderRadius: Math.round(fontSize * 0.3),
          background: "rgba(10, 10, 14, 0.78)",
          color: "#FFFFFF",
          fontFamily,
          fontWeight: 800,
          fontSize,
          lineHeight: 1.12,
          textAlign: "center",
          letterSpacing: "-0.01em",
          boxShadow: "0 12px 40px rgba(0, 0, 0, 0.35)",
          opacity: Math.min(1, enter) * (1 - exit),
          transform: `translateY(${(1 - enter) * 18 - exit * 24}px) scale(${0.92 + 0.08 * Math.min(1, enter)})`,
        }}
      >
        {hook.text}
      </div>
    </AbsoluteFill>
  );
};
