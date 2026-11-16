import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { RenderProductEndCard } from "../lib/remotion/types";

const MEDIA_LOAD_TIMEOUT_MS = 90_000;

/**
 * UGC product: 2.5D product card, used where an AI product shot failed QA.
 * The real product photo (so the label is always exact) floats in 3D: a slow
 * perspective turn, a gentle push-in and a light sweep across it, over a
 * blurred, darkened copy of itself. Deterministic: no model involved.
 */
export const ProductCard: React.FC<{ imageUrl: string; durationInFrames: number }> = ({ imageUrl, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const enter = spring({ frame, fps, config: { damping: 18, stiffness: 110, mass: 0.8 } });
  const turn = interpolate(t, [0, 1], [-14, 12]);
  const tilt = interpolate(t, [0, 1], [4, -3]);
  const push = 0.94 + 0.08 * t;
  const sweep = interpolate(t, [0, 1], [-60, 160]);
  const size = Math.round(Math.min(width, height) * (height > width ? 0.78 : 0.62));
  const image = (style: React.CSSProperties) => (
    <Img src={imageUrl} delayRenderRetries={2} delayRenderTimeoutInMilliseconds={MEDIA_LOAD_TIMEOUT_MS} style={style} />
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0b0d", overflow: "hidden" }}>
      {image({ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover",
        transform: `scale(${1.35 + 0.05 * t})`, filter: "blur(42px) brightness(0.45) saturate(1.2)" })}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", perspective: Math.round(size * 3.2) }}>
        <div
          style={{
            position: "relative",
            width: size,
            height: size,
            transform: `scale(${push * (0.9 + 0.1 * enter)}) rotateY(${turn}deg) rotateX(${tilt}deg)`,
            transformStyle: "preserve-3d",
            opacity: Math.min(1, enter * 1.4),
          }}
        >
          <div style={{ position: "absolute", left: "12%", right: "12%", bottom: "-7%", height: "10%", borderRadius: "50%",
            background: "rgba(0,0,0,0.55)", filter: "blur(18px)" }} />
          <div style={{ position: "absolute", inset: 0, borderRadius: Math.round(size * 0.06), overflow: "hidden",
            boxShadow: "0 40px 80px rgba(0,0,0,0.45)", background: "#ffffff" }}>
            {image({ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" })}
            <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen",
              background: `linear-gradient(110deg, rgba(255,255,255,0) ${sweep - 30}%, rgba(255,255,255,0.32) ${sweep}%, rgba(255,255,255,0) ${sweep + 30}%)` }} />
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * UGC product end card (optional): the product photo and its name in a card
 * that slides up over the take's last line, above the captions (which sit
 * near the bottom) and below the face. Language-neutral: only the product
 * name is shown, as the user typed it.
 */
export const ProductEndCard: React.FC<{ card: RenderProductEndCard; fontFamily: string }> = ({ card, fontFamily }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  if (frame < card.startFrame || frame >= card.endFrame) return null;
  const local = frame - card.startFrame;
  const enter = spring({ frame: local, fps, config: { damping: 15, stiffness: 120, mass: 0.7 } });
  const portrait = height > width;
  const unit = portrait ? width : height;
  const thumb = Math.round(unit * 0.2);
  const fontSize = Math.round(unit * (card.name.length > 24 ? 0.042 : 0.05));
  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 950, alignItems: "center" }}>
      <div
        style={{
          position: "absolute",
          top: portrait ? "54%" : "50%",
          display: "flex",
          alignItems: "center",
          gap: Math.round(unit * 0.035),
          maxWidth: "86%",
          padding: Math.round(unit * 0.028),
          paddingRight: Math.round(unit * 0.05),
          borderRadius: Math.round(unit * 0.045),
          background: "rgba(255,255,255,0.96)",
          boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
          transform: `translateY(${Math.round((1 - enter) * unit * 0.08)}px) scale(${0.92 + 0.08 * enter})`,
          opacity: Math.min(1, enter * 1.3),
        }}
      >
        <div style={{ width: thumb, height: thumb, flexShrink: 0, borderRadius: Math.round(unit * 0.03), overflow: "hidden", background: "#f2f2f2" }}>
          <Img src={card.imageUrl} delayRenderRetries={2} delayRenderTimeoutInMilliseconds={MEDIA_LOAD_TIMEOUT_MS}
            style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
        <div style={{ color: "#0b0b0d", fontFamily, fontWeight: 800, fontSize, lineHeight: 1.1, overflow: "hidden",
          display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>
          {card.name}
        </div>
      </div>
    </AbsoluteFill>
  );
};
