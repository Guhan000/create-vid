// Cover loop for "How to Make Fake Text Story Videos, Step by Step". The first
// six messages of the post's worked example build up on a phone, with a
// typing bubble before each of their replies; on the left each message's hold
// time (0.8s + words ÷ 4, the rule from the post) lights up as it lands.
// Frame 0 already shows the first message; the rest fade out together at the
// end, back to that state. Relative imports only.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

export const TEXT_STORY_FPS = 30;
const MESSAGES: { from: "me" | "them"; text: string }[] = [
  { from: "them", text: "Is this still the number for the blue house on Alder Street?" },
  { from: "me", text: "who's asking" },
  { from: "them", text: "I grew up there. We moved out in 2004" },
  { from: "them", text: "Does the third porch step still creak?" },
  { from: "me", text: "lol yes. how do you know that" },
  { from: "them", text: "I hid something under it when I was nine" },
];
const STEP = 32; // frames a message holds in the cover (sped up from the real timing)
const TYPING = 20; // typing bubble before their replies
const HOLD_END = 50;
const FADE = 14;

/** Frame each message lands on, and the typing window before it. */
const SCHEDULE = (() => {
  let at = 0;
  return MESSAGES.map((m, i) => {
    if (i === 0) return { at: 0, typingFrom: -1 };
    const typingFrom = m.from === "them" ? at + STEP : -1;
    at += STEP + (m.from === "them" ? TYPING : 0);
    return { at, typingFrom };
  });
})();
export const TEXT_STORY_FRAMES = SCHEDULE[SCHEDULE.length - 1].at + HOLD_END + FADE;

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

function holdSeconds(text: string): string {
  return (0.8 + text.split(/\s+/).length / 4).toFixed(1);
}

function TypingBubble({ frame }: { frame: number }): React.ReactElement {
  return (
    <div style={{ alignSelf: "flex-start", display: "flex", gap: 5, padding: "12px 14px", borderRadius: 18, background: C.elevated }}>
      {[0, 1, 2].map((d) => (
        <span key={d} style={{ width: 7, height: 7, borderRadius: 999, background: C.text3, opacity: 0.35 + 0.65 * Math.max(0, Math.sin(((frame - d * 4) / 30) * Math.PI * 3)) }} />
      ))}
    </div>
  );
}

export const TextStoryCover: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeOut = interpolate(frame, [TEXT_STORY_FRAMES - FADE, TEXT_STORY_FRAMES], [1, 0], CLAMP);
  const shown = SCHEDULE.filter((s) => frame >= s.at).length;
  const typing = SCHEDULE.some((s) => s.typingFrom >= 0 && frame >= s.typingFrom && frame < s.at);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 65% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 36% 60% at 76% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />

      {/* Title and hold times */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 600, display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <span
            style={{
              alignSelf: "flex-start",
              padding: "6px 14px",
              borderRadius: 999,
              border: `1px solid ${C.borderStrong}`,
              background: C.surface,
              fontFamily: BODY,
              fontWeight: 500,
              fontSize: 18,
              color: C.text2,
            }}
          >
            How-to · Story videos
          </span>
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 58, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
            How to make <span style={{ color: C.accent }}>fake text story</span> videos
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontFamily: MONO, fontSize: 15, letterSpacing: "0.02em", color: C.text3 }}>Hold = 0.8s + words ÷ 4</div>
          {MESSAGES.map((m, i) => {
            // 1 once the message has landed; fades back to 0 with the chat at the loop point
            const lit = i === 0 ? 1 : i < shown ? fadeOut : 0;
            const current = fadeOut < 0.5 ? i === 0 : i === shown - 1;
            const width = Number(holdSeconds(m.text)) * 62;
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span style={{ width: 26, fontFamily: MONO, fontWeight: 700, fontSize: 15, color: lit > 0.5 ? C.accent : C.text3 }}>{String(i + 1).padStart(2, "0")}</span>
                <div style={{ position: "relative", width, height: 14, borderRadius: 999, background: C.elevated, border: `1px solid ${C.border}`, overflow: "hidden" }}>
                  <div style={{ position: "absolute", inset: 0, background: current ? C.accent : C.goldMuted, opacity: lit }} />
                </div>
                <span style={{ fontFamily: MONO, fontSize: 15, color: lit > 0.5 ? C.text : C.text3 }}>{holdSeconds(m.text)}s</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* The phone */}
      <div style={{ position: "absolute", right: 110, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div
          style={{
            position: "relative",
            width: 330,
            height: 586,
            borderRadius: 30,
            border: `1px solid ${C.borderStrong}`,
            background: C.bg,
            boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
            overflow: "hidden",
          }}
        >
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 74, borderBottom: `1px solid ${C.border}`, background: C.surface, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", paddingBottom: 10, gap: 4 }}>
            <span style={{ width: 30, height: 30, borderRadius: 999, background: C.elevated, border: `1px solid ${C.borderStrong}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: BODY, fontWeight: 600, fontSize: 14, color: C.text2 }}>A</span>
            <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 13, color: C.text2 }}>Alder</span>
          </div>
          <div style={{ position: "absolute", left: 14, right: 14, top: 90, display: "flex", flexDirection: "column", gap: 8 }}>
            {MESSAGES.slice(0, shown).map((m, i) => {
              const s = SCHEDULE[i];
              const pop = i === 0 ? 1 : interpolate(frame, [s.at, s.at + 6], [0.6, 1], CLAMP);
              const mine = m.from === "me";
              return (
                <div
                  key={i}
                  style={{
                    alignSelf: mine ? "flex-end" : "flex-start",
                    maxWidth: "78%",
                    padding: "9px 13px",
                    borderRadius: 18,
                    background: mine ? C.accent : C.elevated,
                    color: mine ? C.accentInk : C.text,
                    fontFamily: BODY,
                    fontWeight: 500,
                    fontSize: 16,
                    lineHeight: 1.3,
                    opacity: i === 0 ? 1 : fadeOut * Math.min(1, pop + 0.4),
                    transform: `scale(${pop})`,
                    transformOrigin: mine ? "right bottom" : "left bottom",
                  }}
                >
                  {m.text}
                </div>
              );
            })}
            {typing ? <TypingBubble frame={frame} /> : null}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
