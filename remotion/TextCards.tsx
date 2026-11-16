import { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { RenderTextCard } from "../lib/remotion/types";
import { loadCaptionFont, loadLatinCaptionFont } from "./caption-font";

const LATIN_STACK = "Inter, system-ui, -apple-system, sans-serif";

/**
 * AI Film quality v2 (A4): text the film needs read, drawn crisply by
 * Remotion instead of by the image or video model (which garbles text).
 * - "message": a phone-notification card near the top, over one shot.
 * - "end": closing text over the dimmed, frozen last frame, never over black.
 * Sits above the picture and the hook card, below captions (zIndex 1000).
 */
export const TextCards: React.FC<{ cards: RenderTextCard[]; locale?: string }> = ({ cards, locale }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const [handle] = useState(() => (cards.length ? delayRender("Load text card fonts") : null));
  const [scriptFont, setScriptFont] = useState<string | null>(null);

  useEffect(() => {
    if (handle === null) return;
    let active = true;
    const text = cards.map((card) => card.text).join(" ");
    // Font problems must never cancel a paid render: fall back to system fonts.
    Promise.all([
      locale ? loadCaptionFont(locale, text).catch(() => null) : Promise.resolve(null),
      loadLatinCaptionFont("Inter", 800, text).catch(() => undefined),
    ]).then(([font]) => {
      if (active) setScriptFont(font);
      continueRender(handle);
    });
    return () => {
      active = false;
    };
  }, [handle, cards, locale]);

  const fontFamily = scriptFont ? `"${scriptFont}", ${LATIN_STACK}` : LATIN_STACK;
  const portrait = height > width;
  const base = Math.min(width, height);
  const visible = cards.filter((card) => frame >= card.startFrame && frame < card.endFrame);
  if (!visible.length) return null;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 950 }}>
      {visible.map((card) => {
        const closing = card.kind === "end" || card.kind === "endOverlay";
        const fadeFrames = Math.max(1, Math.round(fps * (closing ? 0.4 : 0.2)));
        const enter = interpolate(frame, [card.startFrame, card.startFrame + fadeFrames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        // Closing text stays until the film's last frame.
        const exit = closing
          ? 0
          : interpolate(frame, [card.endFrame - fadeFrames, card.endFrame], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const opacity = enter * (1 - exit);
        if (card.kind === "endOverlay") {
          // v3: closing text over the still-playing final clip. A bottom-weighted
          // gradient keeps the picture visible; the text sits above the caption band.
          const rise = interpolate(frame, [card.startFrame, card.startFrame + Math.round(fps * 0.5)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const fontSize = Math.round(base * (card.text.length > 60 ? 0.058 : card.text.length > 30 ? 0.066 : 0.078));
          return (
            <AbsoluteFill key={`endOverlay-${card.startFrame}`} style={{ alignItems: "center" }}>
              <AbsoluteFill style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0) 35%, rgba(0,0,0,0.55) 62%, rgba(0,0,0,0.82) 100%)", opacity: enter }} />
              <div style={{
                position: "absolute", top: portrait ? "56%" : "50%", maxWidth: "84%", color: "#FFFFFF", fontFamily, fontWeight: 800, fontSize,
                lineHeight: 1.16, textAlign: "center", letterSpacing: "-0.015em", textShadow: "0 6px 28px rgba(0, 0, 0, 0.7)",
                opacity: rise, transform: `translateY(${(1 - rise) * 22}px)`, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
              }}>
                {card.text}
              </div>
            </AbsoluteFill>
          );
        }
        if (card.kind === "end") {
          const fontSize = Math.round(base * (card.text.length > 60 ? 0.056 : 0.066));
          return (
            <AbsoluteFill key={`end-${card.startFrame}`}
              style={{ backgroundColor: `rgba(0, 0, 0, ${0.62 * enter})`, alignItems: "center", justifyContent: "center" }}>
              <div style={{
                maxWidth: "84%", color: "#FFFFFF", fontFamily, fontWeight: 800, fontSize, lineHeight: 1.2,
                textAlign: "center", letterSpacing: "-0.01em", textShadow: "0 4px 24px rgba(0, 0, 0, 0.6)",
                opacity, transform: `translateY(${(1 - enter) * 16}px)`, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
              }}>
                {card.text}
              </div>
            </AbsoluteFill>
          );
        }
        const fontSize = Math.round(base * 0.046);
        return (
          <AbsoluteFill key={`message-${card.startFrame}`} style={{ alignItems: "center" }}>
            <div style={{
              position: "absolute", top: portrait ? "13%" : "9%", maxWidth: "84%",
              padding: `${Math.round(fontSize * 0.55)}px ${Math.round(fontSize * 0.75)}px`,
              borderRadius: Math.round(fontSize * 0.7), background: "rgba(250, 250, 252, 0.96)", color: "#111114",
              fontFamily, fontWeight: 600, fontSize, lineHeight: 1.25, textAlign: "left",
              boxShadow: "0 14px 44px rgba(0, 0, 0, 0.35)", opacity,
              transform: `translateY(${(1 - enter) * -20 - exit * 12}px)`, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
            }}>
              {card.text}
            </div>
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
};
