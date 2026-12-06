// On-screen text the video models can't draw reliably (R1a · A5). The plan
// lists overlays and Remotion draws them. Three templates from the reference
// samples: the phone/chat screen, the split-screen counter and the title
// card. Plus a lower third and a caption card.
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { EdlCard, EdlOverlay } from "../../lib/engine/edl-types";
import { BODY_FONT, DISPLAY_FONT } from "./fonts";
import { PALETTE } from "./palette";

const GOLD = PALETTE.gold;

function useEnter(durationFrames: number) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 180, mass: 0.7 } });
  const exit = interpolate(frame, [durationFrames - 8, durationFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return { frame, fps, enter, exit };
}

/** Messages: one per line, or split on " | ". A leading "me:" puts it on the right. */
export function splitMessages(text: string): { text: string; mine: boolean }[] {
  return text
    .split(/\n| \| /)
    .map((m) => m.trim())
    .filter(Boolean)
    .map((m) => {
      const mine = /^(me|you|sent)\s*:/i.test(m);
      return { text: m.replace(/^(me|you|sent|them|they)\s*:\s*/i, ""), mine };
    });
}

const Chat: React.FC<{ text: string; durationFrames: number; phone: boolean }> = ({ text, durationFrames, phone }) => {
  const { frame, fps, enter, exit } = useEnter(durationFrames);
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  const msgs = splitMessages(text);
  // Messages arrive one after another over the first 60% of the overlay.
  const every = msgs.length > 1 ? Math.max(8, Math.floor((durationFrames * 0.6) / msgs.length)) : 0;
  // Phone: a handset screen in the middle. Chat: bubbles floating over the upper part of the picture.
  const panelW = phone ? Math.min(width * 0.66, 780 * unit) : Math.min(width * 0.84, 900 * unit);
  return (
    <AbsoluteFill style={{ justifyContent: phone ? "center" : "flex-start", alignItems: "center", paddingTop: phone ? 0 : height * 0.16, opacity: exit }}>
      <div
        style={{
          width: panelW,
          transform: `translateY(${interpolate(enter, [0, 1], [60 * unit, 0])}px) scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
          background: phone ? PALETTE.surface : "transparent",
          borderRadius: 56 * unit,
          border: phone ? `${10 * unit}px solid ${PALETTE.card}` : "none",
          padding: phone ? `${64 * unit}px ${26 * unit}px ${30 * unit}px` : 0,
          boxShadow: phone ? `0 ${30 * unit}px ${80 * unit}px rgba(0,0,0,0.5)` : "none",
          display: "flex",
          flexDirection: "column",
          gap: 14 * unit,
          fontFamily: BODY_FONT,
        }}
      >
        {msgs.map((m, i) => {
          const at = i * every;
          const show = spring({ frame: frame - at, fps, config: { damping: 15, stiffness: 200 } });
          if (frame < at) return null;
          return (
            <div
              key={i}
              style={{
                alignSelf: m.mine ? "flex-end" : "flex-start",
                maxWidth: "82%",
                background: m.mine ? PALETTE.messageBlue : phone ? PALETTE.card : "rgba(28,28,36,0.94)",
                color: "#fff",
                fontSize: (phone ? 40 : 46) * unit,
                boxShadow: phone ? "none" : `0 ${10 * unit}px ${30 * unit}px rgba(0,0,0,0.45)`,
                fontWeight: 500,
                lineHeight: 1.3,
                padding: `${14 * unit}px ${22 * unit}px`,
                borderRadius: 26 * unit,
                transform: `scale(${interpolate(show, [0, 1], [0.6, 1])})`,
                transformOrigin: m.mine ? "right bottom" : "left bottom",
                opacity: show,
              }}
            >
              {m.text}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** "Day 47", "$1,000,000 raised", "3/10 lives": the first number counts up, the rest is the label. */
export function parseCounter(text: string): { before: string; value: number; decimals: number; after: string; grouped: boolean } | null {
  const m = /(-?[\d][\d,]*(?:\.\d+)?)/.exec(text);
  if (!m) return null;
  const raw = m[1];
  const value = Number(raw.replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  return { before: text.slice(0, m.index).trim(), value, decimals: (raw.split(".")[1] ?? "").length, after: text.slice(m.index + raw.length).trim(), grouped: raw.includes(",") || value >= 10000 };
}

const Counter: React.FC<{ text: string; durationFrames: number }> = ({ text, durationFrames }) => {
  const { frame, enter, exit } = useEnter(durationFrames);
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  const c = parseCounter(text);
  const progress = interpolate(frame, [4, Math.min(durationFrames * 0.6, 45)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => 1 - Math.pow(1 - x, 3) });
  const shown = c ? (c.value * progress).toFixed(c.decimals) : "";
  const value = c ? (c.grouped ? Number(shown).toLocaleString("en-US", { minimumFractionDigits: c.decimals, maximumFractionDigits: c.decimals }) : shown) : text;
  return (
    // Split screen: a band across the top third, the scene still visible below.
    <AbsoluteFill style={{ opacity: exit }}>
      <div
        style={{
          height: height > width ? "30%" : "34%",
          background: "linear-gradient(180deg, rgba(6,6,10,0.94), rgba(6,6,10,0.78))",
          borderBottom: `${4 * unit}px solid ${GOLD}`,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          transform: `translateY(${interpolate(enter, [0, 1], [-40 * unit, 0])}px)`,
          fontFamily: DISPLAY_FONT,
          color: "#fff",
        }}
      >
        {c?.before ? <div style={{ fontSize: 46 * unit, fontWeight: 500, letterSpacing: 2 * unit, textTransform: "uppercase", opacity: 0.85 }}>{c.before}</div> : null}
        <div style={{ fontSize: (c ? 150 : 90) * unit, fontWeight: 700, lineHeight: 1, color: GOLD, fontVariantNumeric: "tabular-nums" }}>{value}</div>
        {c?.after ? <div style={{ fontSize: 46 * unit, fontWeight: 500, marginTop: 8 * unit, opacity: 0.9 }}>{c.after}</div> : null}
      </div>
    </AbsoluteFill>
  );
};

const Title: React.FC<{ text: string; durationFrames: number }> = ({ text, durationFrames }) => {
  const { enter, exit } = useEnter(durationFrames);
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: exit, padding: "0 8%" }}>
      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontWeight: 700,
          fontSize: (text.length > 40 ? 72 : 104) * unit,
          lineHeight: 1.05,
          textAlign: "center",
          color: "#fff",
          textShadow: `0 ${6 * unit}px ${30 * unit}px rgba(0,0,0,0.7)`,
          transform: `scale(${interpolate(enter, [0, 1], [1.12, 1])})`,
          opacity: enter,
          letterSpacing: -1 * unit,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

const LowerThird: React.FC<{ text: string; durationFrames: number }> = ({ text, durationFrames }) => {
  const { enter, exit } = useEnter(durationFrames);
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  const [name, ...rest] = text.split(/\s[—–-]\s|\n/);
  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <div
        style={{
          position: "absolute",
          left: "6%",
          // Below the captions, above the apps' bottom bars (TikTok/Reels cover ~15% of a 9:16 frame).
          bottom: height / width > 1.5 ? "16%" : height > width ? "9%" : "8%",
          transform: `translateX(${interpolate(enter, [0, 1], [-60 * unit, 0])}px)`,
          opacity: enter,
          borderLeft: `${8 * unit}px solid ${GOLD}`,
          background: "rgba(13,13,18,0.84)",
          padding: `${14 * unit}px ${26 * unit}px`,
          fontFamily: BODY_FONT,
          color: "#fff",
          maxWidth: "80%",
        }}
      >
        <div style={{ fontSize: 44 * unit, fontWeight: 700 }}>{name}</div>
        {rest.length ? <div style={{ fontSize: 30 * unit, fontWeight: 500, opacity: 0.8 }}>{rest.join(" — ")}</div> : null}
      </div>
    </AbsoluteFill>
  );
};

const CaptionCard: React.FC<{ text: string; durationFrames: number }> = ({ text, durationFrames }) => {
  const { enter, exit } = useEnter(durationFrames);
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: exit }}>
      <div
        style={{
          maxWidth: "80%",
          background: PALETTE.text,
          color: PALETTE.deep,
          borderRadius: 24 * unit,
          padding: `${26 * unit}px ${34 * unit}px`,
          fontFamily: BODY_FONT,
          fontWeight: 700,
          fontSize: 46 * unit,
          lineHeight: 1.25,
          textAlign: "center",
          boxShadow: `0 ${20 * unit}px ${60 * unit}px rgba(0,0,0,0.45)`,
          transform: `scale(${interpolate(enter, [0, 1], [0.85, 1])}) rotate(${interpolate(enter, [0, 1], [-2, 0])}deg)`,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};

export const Overlay: React.FC<{ overlay: EdlOverlay; durationFrames: number }> = ({ overlay, durationFrames }) => {
  switch (overlay.kind) {
    case "phone":
      return <Chat text={overlay.text} durationFrames={durationFrames} phone />;
    case "chat":
      return <Chat text={overlay.text} durationFrames={durationFrames} phone={false} />;
    case "counter":
      return <Counter text={overlay.text} durationFrames={durationFrames} />;
    case "title":
      return <Title text={overlay.text} durationFrames={durationFrames} />;
    case "lower_third":
      return <LowerThird text={overlay.text} durationFrames={durationFrames} />;
    case "caption_card":
      return <CaptionCard text={overlay.text} durationFrames={durationFrames} />;
  }
};

/** A full-frame text card: template beats ("Three days later") and the end card ("To be continued"). */
export const Card: React.FC<{ card: EdlCard; durationFrames: number }> = ({ card, durationFrames }) => {
  const { enter } = useEnter(durationFrames + 8);
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, ${PALETTE.card} 0%, ${PALETTE.deep} 70%)`, justifyContent: "center", alignItems: "center", padding: "0 10%" }}>
      <div style={{ width: interpolate(enter, [0, 1], [0, 120 * unit]), height: 4 * unit, background: GOLD, marginBottom: 34 * unit }} />
      <div
        style={{
          fontFamily: DISPLAY_FONT,
          fontWeight: 700,
          fontSize: (card.text.length > 30 ? 72 : 96) * unit,
          lineHeight: 1.08,
          color: "#fff",
          textAlign: "center",
          opacity: enter,
          transform: `translateY(${interpolate(enter, [0, 1], [24 * unit, 0])}px)`,
          fontStyle: card.kind === "end" ? "italic" : "normal",
        }}
      >
        {card.text}
      </div>
    </AbsoluteFill>
  );
};
