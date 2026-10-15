// Cover loop for "14 Faceless Christian YouTube Channel Ideas". A vertical
// video card cycles through four formats, one per viewer need from the post
// (a story, a meaning, help for today, something for the family), each with
// its real opening line and reference. The list on the left follows the card.
// Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

export const CHRISTIAN_FPS = 30;
const SEGMENT = 75; // 2.5s per format
const FADE = 12;
const CARDS = [
  { need: "What happened?", format: "Bible story", hook: "Ruth was a foreigner and a widow with nothing, and she became the great-grandmother of King David.", ref: "Ruth 4:13–17" },
  { need: "What does it mean?", format: "Verse in context", hook: "“I can do all things” was written by a man in prison, about being content with very little.", ref: "Philippians 4:11–13" },
  { need: "How do I live it today?", format: "Guided prayer", hook: "If you can't sleep tonight, pray this with me. It takes one minute.", ref: "Your own words" },
  { need: "Can my family use it?", format: "Kids' story", hook: "Zacchaeus was too short to see over the crowd, so he climbed a tree.", ref: "Luke 19:1–10" },
];
export const CHRISTIAN_FRAMES = SEGMENT * CARDS.length; // 10s loop

const MONO = "JetBrains Mono, monospace";

/**
 * Opacity of card i at this frame. The outgoing card fades out completely
 * before the next fades in, so two lines of text never overlap; the last card
 * hands back to the first, so frame 0 and the loop point match.
 */
function cardOpacity(i: number, frame: number): number {
  const half = FADE / 2;
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  const out = interpolate(frame, [end - FADE, end - half], [1, 0], clamp);
  if (frame >= start) return frame < end ? out : 0;
  if (i === 0) return 0;
  return interpolate(frame, [start - half, start], [0, 1], clamp);
}

/** The first card fading back in over the last frames of the loop. */
function wrapOpacity(frame: number): number {
  return interpolate(frame, [CHRISTIAN_FRAMES - FADE / 2, CHRISTIAN_FRAMES], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

function Backdrop(): React.ReactElement {
  return (
    <>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 65% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 40% 60% at 74% 50%, rgba(201,162,39,0.18), transparent 70%)" }} />
    </>
  );
}

export const ChristianIdeasCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / SEGMENT) % CARDS.length;
  const within = (frame % SEGMENT) / SEGMENT;
  const progress = interpolate(within, [0, 1], [0.08, 1], { easing: Easing.inOut(Easing.quad) });

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* Title and the four needs */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 560, display: "flex", flexDirection: "column", justifyContent: "center", gap: 30 }}>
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
            Ideas · Faith channels
          </span>
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 56, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
            <span style={{ color: C.accent }}>Christian</span> YouTube channel ideas
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {CARDS.map((c, i) => {
            const on = i === active;
            return (
              <div
                key={c.need}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 14,
                  padding: "10px 16px",
                  borderRadius: 12,
                  border: `1px solid ${on ? C.goldMuted : "transparent"}`,
                  background: on ? "rgba(229,184,58,0.07)" : "transparent",
                }}
              >
                <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 16, color: on ? C.accent : C.text3 }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 24, color: on ? C.text : C.text3 }}>{c.need}</span>
                <span style={{ marginLeft: "auto", fontFamily: BODY, fontWeight: 500, fontSize: 17, color: on ? C.text2 : "transparent" }}>{c.format}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* The vertical video card */}
      <div style={{ position: "absolute", right: 120, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div
          style={{
            position: "relative",
            width: 330,
            height: 586,
            borderRadius: 30,
            border: `1px solid ${C.borderStrong}`,
            background: `linear-gradient(180deg, ${C.elevated} 0%, ${C.bg} 100%)`,
            boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
            overflow: "hidden",
          }}
        >
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 90% 40% at 50% 46%, rgba(229,184,58,0.24), transparent 75%)" }} />
          <div style={{ position: "absolute", top: 20, left: 20, padding: "4px 10px", borderRadius: 999, background: "rgba(0,0,0,0.5)", fontFamily: MONO, fontSize: 13, color: C.text2 }}>60s · 9:16</div>
          {CARDS.map((c, i) => (
            <div key={c.format} style={{ position: "absolute", inset: 0, opacity: i === 0 ? Math.max(cardOpacity(0, frame), wrapOpacity(frame)) : cardOpacity(i, frame) }}>
              <div style={{ position: "absolute", top: 70, left: 24, right: 24, fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.accent }}>
                {String(i + 1).padStart(2, "0")} · {c.format}
              </div>
              <div
                style={{
                  position: "absolute",
                  left: 26,
                  right: 26,
                  top: "50%",
                  transform: "translateY(-50%)",
                  textAlign: "center",
                  fontFamily: DISPLAY,
                  fontWeight: 700,
                  fontSize: 31,
                  lineHeight: 1.15,
                  letterSpacing: "-0.02em",
                  color: C.text,
                  textShadow: "0 2px 12px rgba(0,0,0,0.6)",
                }}
              >
                {c.hook}
              </div>
              <div style={{ position: "absolute", bottom: 58, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
                <span style={{ padding: "6px 14px", borderRadius: 8, background: "rgba(0,0,0,0.6)", border: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 600, fontSize: 16, color: C.text2 }}>{c.ref}</span>
              </div>
            </div>
          ))}
          <div style={{ position: "absolute", left: 20, right: 20, bottom: 26, height: 4, borderRadius: 999, background: "rgba(255,255,255,0.12)" }}>
            <div style={{ height: "100%", width: `${progress * 100}%`, borderRadius: 999, background: C.accent }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
