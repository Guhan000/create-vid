// Cover loop for "How the YouTube Shorts Algorithm Works in 2026". The four
// stages from the post sit on the left; on the right a new Short is shown to a
// small ring of viewers, some stay and some swipe, and the audience widens
// ring by ring as each stage lights up. Frame 0 is the complete "Seed" state
// and the last stage fades back to it, so the loop point doesn't blink.
// Relative imports only.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

export const SHORTS_ALGO_FPS = 30;
const SEGMENT = 84; // 2.8s per stage
const STAGES = [
  { name: "Seed", meta: "A small group sees it first" },
  { name: "Stay or swipe", meta: "Decided in the first second" },
  { name: "Watch and react", meta: "Finish, replay, share" },
  { name: "Widen or stall", meta: "More viewers like them" },
];
export const SHORTS_ALGO_FRAMES = SEGMENT * STAGES.length; // 11.2s loop

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const CX = 300;
const CY = 300;

/** Dots around a ring, evenly spaced, offset so rings don't line up. */
function ring(count: number, radius: number, offset: number): { x: number; y: number; i: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + offset;
    return { x: CX + Math.cos(a) * radius, y: CY + Math.sin(a) * radius, i };
  });
}

const RING_1 = ring(8, 92, -Math.PI / 2);
const RING_2 = ring(16, 172, -Math.PI / 2 + 0.2);
const RING_3 = ring(26, 252, -Math.PI / 2 + 0.1);
/** Which first-ring viewers swipe away (fixed, so every loop looks the same). */
const SWIPED = new Set([1, 4, 6]);

function Backdrop(): React.ReactElement {
  return (
    <>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 70% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 36% 56% at 74% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
    </>
  );
}

export const ShortsAlgorithmCover: React.FC = () => {
  const frame = useCurrentFrame();
  const stage = Math.floor(frame / SEGMENT) % STAGES.length;
  const end = SHORTS_ALGO_FRAMES;

  // 0 → 1 as each stage arrives; everything fades back to the Seed state over the last 14 frames.
  const back = interpolate(frame, [end - 14, end], [1, 0], CLAMP);
  const swipe = interpolate(frame, [SEGMENT, SEGMENT + 18], [0, 1], CLAMP) * back;
  const react = interpolate(frame, [SEGMENT * 2, SEGMENT * 2 + 18], [0, 1], CLAMP) * back;
  const widen2 = interpolate(frame, [SEGMENT * 3, SEGMENT * 3 + 16], [0, 1], CLAMP) * back;
  const widen3 = interpolate(frame, [SEGMENT * 3 + 18, SEGMENT * 3 + 36], [0, 1], CLAMP) * back;
  const pulse = 0.5 + 0.5 * Math.sin((frame / SHORTS_ALGO_FPS) * Math.PI * 2);

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* Title and the four stages */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 540, display: "flex", flexDirection: "column", justifyContent: "center", gap: 32 }}>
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
            How-to · Updated October 2026
          </span>
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 58, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
            How the <span style={{ color: C.accent }}>Shorts algorithm</span> works
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {STAGES.map((s, i) => {
            const on = i === stage;
            return (
              <div
                key={s.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  padding: "12px 16px",
                  borderRadius: 14,
                  border: `1px solid ${on ? C.goldMuted : C.border}`,
                  background: on ? C.goldWash : C.surface,
                }}
              >
                <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 16, color: on ? C.accent : C.text3 }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 22, color: on ? C.text : C.text2 }}>{s.name}</span>
                <span style={{ marginLeft: "auto", fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>{s.meta}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* The audience rings */}
      <div style={{ position: "absolute", right: 40, top: 60, width: 600, height: 600 }}>
        {[92, 172, 252].map((r, i) => (
          <div
            key={r}
            style={{
              position: "absolute",
              left: CX - r,
              top: CY - r,
              width: r * 2,
              height: r * 2,
              borderRadius: 999,
              border: `1px dashed ${i === 0 ? C.borderStrong : C.border}`,
              opacity: i === 0 ? 1 : 0.35 + 0.65 * (i === 1 ? widen2 : widen3),
            }}
          />
        ))}
        {RING_1.map((d) => {
          const gone = SWIPED.has(d.i);
          const gold = gone ? 0 : swipe;
          return (
            <Dot
              key={`a${d.i}`}
              x={d.x}
              y={d.y}
              size={18}
              color={gold > 0.5 ? C.accent : C.text}
              opacity={gone ? 1 - 0.75 * swipe : 1}
              glow={gone ? 0 : react * (0.4 + 0.6 * pulse)}
              shift={gone ? swipe * 10 : 0}
            />
          );
        })}
        {RING_2.map((d) => (
          <Dot key={`b${d.i}`} x={d.x} y={d.y} size={14} color={d.i % 5 === 2 ? C.text3 : C.accent} opacity={widen2} glow={0} shift={0} />
        ))}
        {RING_3.map((d) => (
          <Dot key={`c${d.i}`} x={d.x} y={d.y} size={11} color={d.i % 4 === 1 ? C.text3 : C.accent} opacity={widen3 * 0.85} glow={0} shift={0} />
        ))}
        {/* The Short in the middle */}
        <div
          style={{
            position: "absolute",
            left: CX - 34,
            top: CY - 60,
            width: 68,
            height: 120,
            borderRadius: 12,
            border: `1px solid ${C.goldMuted}`,
            background: `linear-gradient(180deg, ${C.elevated}, ${C.bg})`,
            boxShadow: `0 0 ${24 + react * 30}px rgba(229,184,58,${0.18 + react * 0.2})`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ width: 0, height: 0, borderTop: "11px solid transparent", borderBottom: "11px solid transparent", borderLeft: `18px solid ${C.accent}`, marginLeft: 4 }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

function Dot({ x, y, size, color, opacity, glow, shift }: { x: number; y: number; size: number; color: string; opacity: number; glow: number; shift: number }): React.ReactElement {
  return (
    <div
      style={{
        position: "absolute",
        left: x - size / 2 + shift,
        top: y - size / 2,
        width: size,
        height: size,
        borderRadius: 999,
        background: color,
        opacity,
        boxShadow: glow > 0 ? `0 0 ${10 + glow * 14}px rgba(229,184,58,${glow * 0.8})` : "none",
      }}
    />
  );
}
