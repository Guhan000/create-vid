// Cover loop for "How the TikTok Algorithm Works". The three signal groups
// TikTok names light up in turn, each with its quoted examples and its weight
// as TikTok describes it (from lib/content/tiktok-algorithm.ts, so the cover
// can't disagree with the post). Bars show direction only: TikTok publishes no
// numbers, and the cover invents none. Relative imports only.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { SIGNAL_GROUPS } from "../../lib/content/tiktok-algorithm";
import { BODY, C, DISPLAY } from "./theme";

export const TIKTOK_ALGO_FPS = 30;
const SEGMENT = 96; // 3.2s per signal group
const FADE = 14;
export const TIKTOK_ALGO_FRAMES = SEGMENT * SIGNAL_GROUPS.length; // 9.6s loop

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/** Bar length per weight label: an ordering, not a measurement. */
const BAR = { Strongest: 1, "Describes the video": 0.56, "Lowest weight": 0.2 } as const;

/** How lit group i is at this frame (0..1); the last hands back to the first so the loop is seamless. */
function weight(i: number, frame: number): number {
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const half = FADE / 2;
  if (i === 0 && frame >= TIKTOK_ALGO_FRAMES - half) {
    return interpolate(frame, [TIKTOK_ALGO_FRAMES - half, TIKTOK_ALGO_FRAMES], [0, 1], CLAMP);
  }
  if (frame < start - half || frame >= end) return 0;
  if (frame < start) return interpolate(frame, [start - half, start], [0, 1], CLAMP);
  return interpolate(frame, [end - FADE, end - half], [1, 0], CLAMP);
}

function Backdrop(): React.ReactElement {
  return (
    <>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 68% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 42% 58% at 72% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
    </>
  );
}

export const TikTokAlgorithmCover: React.FC = () => {
  const frame = useCurrentFrame();
  const weights = SIGNAL_GROUPS.map((_, i) => weight(i, frame));

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* Title */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 430, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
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
          In TikTok&apos;s own words
        </span>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 62, lineHeight: 1.03, letterSpacing: "-0.03em", color: C.text }}>
          How the <span style={{ color: C.accent }}>TikTok</span>
          <br />
          algorithm works
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          Three groups of signals, ranked for every viewer. Follower count isn&apos;t one of them.
        </div>
      </div>

      {/* Signal groups */}
      <div style={{ position: "absolute", right: 84, top: 0, bottom: 0, width: 600, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
        {SIGNAL_GROUPS.map((g, i) => {
          const w = weights[i];
          return (
            <div
              key={g.id}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                padding: "20px 24px",
                borderRadius: 18,
                border: `1px solid ${w > 0.01 ? `rgba(229,184,58,${0.25 + w * 0.45})` : C.border}`,
                background: w > 0.01 ? `rgba(229,184,58,${0.03 + w * 0.06})` : "#08080C",
                boxShadow: `0 18px 44px rgba(0,0,0,0.5)${w > 0.01 ? `, 0 0 ${26 * w}px rgba(229,184,58,${0.22 * w})` : ""}`,
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 16 }}>
                <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 28, letterSpacing: "-0.02em", color: C.text }}>{g.name}</span>
                <span style={{ fontFamily: MONO, fontSize: 14, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: w > 0.5 ? C.accent : C.text3 }}>{g.weight}</span>
              </div>
              <div style={{ height: 8, borderRadius: 4, background: C.elevated, overflow: "hidden" }}>
                <div style={{ width: `${BAR[g.weight] * 100}%`, height: "100%", borderRadius: 4, background: w > 0.01 ? `rgba(229,184,58,${0.35 + w * 0.65})` : C.text3 }} />
              </div>
              <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 18, lineHeight: 1.35, color: C.text2, opacity: 0.55 + w * 0.45 }}>&ldquo;{g.quote}&rdquo;</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
