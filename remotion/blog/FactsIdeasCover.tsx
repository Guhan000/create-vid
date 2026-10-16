// Cover loop for "40 Fun Facts Video Ideas, Each With Its Source". The eight
// lanes from the post sit on the left; a vertical video card cycles through
// four of them, each with its real opening line and the source line it rests
// on, and the matching lane lights up. Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

export const FACTS_IDEAS_FPS = 30;
const SEGMENT = 84; // 2.8s per fact
const FADE = 12;
const LANES = ["Space", "Animals", "The human body", "Food", "Word origins", "Geography", "Everyday objects", "Numbers and scale"];
const CARDS = [
  { lane: "Space", hook: "Earth is closest to the Sun in early January.", source: "Perihelion: 2–5 January" },
  { lane: "Animals", hook: "Your cat can't taste sugar.", source: "Li et al., PLoS Genetics, 2005" },
  { lane: "Word origins", hook: "The word “muscle” means “little mouse”.", source: "Latin musculus · Etymonline" },
  { lane: "Geography", hook: "Reno, Nevada is farther west than Los Angeles.", source: "119.8°W vs 118.2°W" },
];
export const FACTS_IDEAS_FRAMES = SEGMENT * CARDS.length; // 11.2s loop

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/**
 * Opacity of card i at this frame. The outgoing card fades out completely
 * before the next fades in, so two lines of text never overlap; the last card
 * hands back to the first, so frame 0 and the loop point match.
 */
function cardOpacity(i: number, frame: number): number {
  const half = FADE / 2;
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const out = interpolate(frame, [end - FADE, end - half], [1, 0], CLAMP);
  if (frame >= start) return frame < end ? out : 0;
  if (i === 0) return 0;
  return interpolate(frame, [start - half, start], [0, 1], CLAMP);
}

/** The first card fading back in over the last frames of the loop. */
function wrapOpacity(frame: number): number {
  return interpolate(frame, [FACTS_IDEAS_FRAMES - FADE / 2, FACTS_IDEAS_FRAMES], [0, 1], CLAMP);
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

export const FactsIdeasCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / SEGMENT) % CARDS.length;
  const within = (frame % SEGMENT) / SEGMENT;
  const progress = interpolate(within, [0, 1], [0.08, 1], { easing: Easing.inOut(Easing.quad) });

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* Title and the eight lanes */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 600, display: "flex", flexDirection: "column", justifyContent: "center", gap: 32 }}>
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
            Ideas · Facts channels
          </span>
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 58, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
            40 <span style={{ color: C.accent }}>fun facts</span> video ideas
          </div>
          <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, color: C.text2 }}>Eight lanes. Every idea with its source.</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {LANES.map((lane, i) => {
            const on = lane === CARDS[active].lane;
            return (
              <div
                key={lane}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 12,
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: `1px solid ${on ? C.goldMuted : C.border}`,
                  background: on ? "rgba(229,184,58,0.07)" : C.surface,
                }}
              >
                <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: on ? C.accent : C.text3 }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 20, color: on ? C.text : C.text3 }}>{lane}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* The vertical video card */}
      <div style={{ position: "absolute", right: 110, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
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
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 90% 40% at 50% 44%, rgba(229,184,58,0.22), transparent 75%)" }} />
          <div style={{ position: "absolute", top: 20, left: 20, padding: "4px 10px", borderRadius: 999, background: "rgba(0,0,0,0.5)", fontFamily: MONO, fontSize: 13, color: C.text2 }}>30s · 9:16</div>
          {CARDS.map((c, i) => (
            <div key={c.lane} style={{ position: "absolute", inset: 0, opacity: i === 0 ? Math.max(cardOpacity(0, frame), wrapOpacity(frame)) : cardOpacity(i, frame) }}>
              <div style={{ position: "absolute", top: 70, left: 24, right: 24, fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.accent }}>
                {c.lane}
              </div>
              <div
                style={{
                  position: "absolute",
                  left: 26,
                  right: 26,
                  top: "46%",
                  transform: "translateY(-50%)",
                  textAlign: "center",
                  fontFamily: DISPLAY,
                  fontWeight: 700,
                  fontSize: 34,
                  lineHeight: 1.14,
                  letterSpacing: "-0.02em",
                  color: C.text,
                  textShadow: "0 2px 12px rgba(0,0,0,0.6)",
                }}
              >
                {c.hook}
              </div>
              <div style={{ position: "absolute", bottom: 56, left: 22, right: 22 }}>
                <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(0,0,0,0.6)", border: `1px solid ${C.border}` }}>
                  <div style={{ fontFamily: MONO, fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>Fact to check</div>
                  <div style={{ marginTop: 4, fontFamily: BODY, fontWeight: 600, fontSize: 16, color: C.text2 }}>{c.source}</div>
                </div>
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
