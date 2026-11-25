// Motion graphics for the 2026-11-25 set (render.sh nov-25):
//  - AiIncomeCover: cover loop for "How to Make Money With AI Videos". The
//    seven routes are on screen from frame 0, ordered by the audience each
//    needs; a highlight walks down the list and back to the first row, so the
//    loop never blinks. Names and tags come from lib/content/ai-video-income.ts,
//    so the cover can't disagree with the post. The routes that need no
//    audience stay gold throughout.
// Relative imports only (this bundle has no "@/" alias).
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { ROUTES } from "../../lib/content/ai-video-income";
import { Backdrop, Eyebrow, Title } from "./Oct29Covers";
import { BODY, C, DISPLAY } from "./theme";

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = (x: number): number => x * x * (3 - 2 * x);

export const AI_INCOME_FPS = 30;
const STEP = 40; // 1.33s per row
export const AI_INCOME_FRAMES = STEP * ROUTES.length;

export const AiIncomeCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / STEP) % ROUTES.length;
  const t = frame - active * STEP;
  // Row 1 starts lit at frame 0 and the last row hands back to it, so the loop point never blinks.
  const level = (i: number): number => {
    if (i !== active) return 0;
    if (i === 0) return ease(interpolate(t, [STEP - 10, STEP], [1, 0], CLAMP));
    return ease(interpolate(t, [0, 10, STEP - 10, STEP], [0, 1, 1, 0], CLAMP));
  };
  const lastFade = active === ROUTES.length - 1 ? ease(interpolate(t, [STEP - 10, STEP], [0, 1], CLAMP)) : 0;
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>Money · 2026</Eyebrow>
        <Title text="How to make money with AI videos" accent="money" size={60} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          {ROUTES.length} ways that pay, from the ones that need no audience to the platform payouts.
        </div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, width: 560, display: "flex", flexDirection: "column", justifyContent: "center", gap: 9 }}>
        {ROUTES.map((r, i) => {
          const on = i === 0 ? Math.max(level(0), lastFade) : level(i);
          const gold = Boolean(r.noAudience);
          return (
            <div
              key={r.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                padding: "10px 20px",
                borderRadius: 14,
                background: gold ? C.goldWash : C.surface,
                border: `1px solid ${gold ? C.goldMuted : on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.35})` : C.border}`,
                boxShadow: on > 0.01 ? `0 0 ${36 * on}px rgba(229,184,58,${0.12 * on})` : "none",
                transform: `translateX(${-10 * on}px)`,
              }}
            >
              <span style={{ width: 34, fontFamily: MONO, fontWeight: 700, fontSize: 18, color: gold || on > 0.5 ? C.accent : C.text3 }}>{String(i + 1).padStart(2, "0")}</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1 }}>
                <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 23, letterSpacing: "-0.02em", color: C.text }}>{r.name}</span>
                <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, color: gold ? C.accent : C.text2 }}>{r.tag}</span>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
