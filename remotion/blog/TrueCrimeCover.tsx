// Cover loop for "How to Start a True Crime YouTube Channel": a case-file card
// that steps through the legal statuses from the post's wording table, each
// with the words to use and the word to avoid. Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

export const TRUE_CRIME_FPS = 30;
const SEGMENT = 90; // frames per status
const SWAP = 12; // frames the next card takes to slide in
const MONO = "JetBrains Mono, monospace";

const STATUSES = [
  { status: "Suspect", say: "the man police arrested", avoid: "the killer" },
  { status: "Charged", say: "charged with the robbery", avoid: "the robber" },
  { status: "Acquitted", say: "found not guilty", avoid: "got away with it" },
  { status: "Convicted", say: "convicted of the robbery", avoid: "allegedly" },
] as const;
export const TRUE_CRIME_FRAMES = SEGMENT * STATUSES.length; // 12s loop

function StatusCard({ item, y, opacity, strike }: { item: (typeof STATUSES)[number]; y: number; opacity: number; strike: number }): React.ReactElement {
  return (
    <div style={{ position: "absolute", inset: 32, display: "flex", flexDirection: "column", gap: 22, transform: `translateY(${y}px)`, opacity }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontFamily: MONO, fontSize: 15, color: C.text3, textTransform: "uppercase", letterSpacing: "0.08em" }}>Case file · Legal status</span>
        <span style={{ padding: "6px 14px", borderRadius: 999, border: `1px solid ${C.goldMuted}`, background: C.goldWash, fontFamily: BODY, fontWeight: 600, fontSize: 18, color: C.accent }}>
          {item.status}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>Say</span>
        <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 38, lineHeight: 1.12, letterSpacing: "-0.02em", color: C.text }}>&ldquo;{item.say}&rdquo;</span>
      </div>
      <div style={{ marginTop: "auto", paddingTop: 16, borderTop: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 8 }}>
        <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>Not</span>
        <span style={{ position: "relative", alignSelf: "flex-start", fontFamily: BODY, fontWeight: 600, fontSize: 26, color: C.text2 }}>
          &ldquo;{item.avoid}&rdquo;
          <span style={{ position: "absolute", left: 0, top: "52%", height: 3, width: `${strike * 100}%`, background: C.accent, borderRadius: 2 }} />
        </span>
      </div>
    </div>
  );
}

/**
 * True crime channel cover, 1280x720. Frame 0 shows the first status with its "not" word already
 * struck through; each card hands to the next with the same slide, and the last back to the first,
 * so the loop never blinks. The strike redraws on each new card only after it has settled.
 */
export const TrueCrimeCover: React.FC = () => {
  const frame = useCurrentFrame();
  const seg = Math.floor(frame / SEGMENT);
  const local = frame - seg * SEGMENT;
  const current = STATUSES[seg % STATUSES.length];
  const next = STATUSES[(seg + 1) % STATUSES.length];
  const swap = interpolate(local, [SEGMENT - SWAP, SEGMENT], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  // Card 0 starts struck (frame 0 is a complete frame); later cards draw the strike in.
  const strike = seg === 0 ? 1 : interpolate(local, [14, 34], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const nextStrike = (seg + 1) % STATUSES.length === 0 ? 1 : 0;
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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 45% 60% at 72% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 500, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <span style={{ alignSelf: "flex-start", padding: "6px 14px", borderRadius: 999, border: `1px solid ${C.borderStrong}`, background: C.surface, fontFamily: BODY, fontWeight: 500, fontSize: 18, color: C.text2 }}>
          How-to · True crime
        </span>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 60, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
          How to start a <span style={{ color: C.accent }}>true crime</span> channel
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text2 }}>
          Safe lanes, a five-question case test, real sources and the words that keep you out of trouble.
        </div>
      </div>
      <div style={{ position: "absolute", left: 680, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ position: "relative", width: 500, height: 380, borderRadius: 20, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
          <StatusCard item={current} y={-swap * 40} opacity={Math.max(0, 1 - swap * 2)} strike={strike} />
          {swap > 0.5 ? <StatusCard item={next} y={(1 - swap) * 40} opacity={swap * 2 - 1} strike={nextStrike} /> : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
