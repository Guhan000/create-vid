// Assets for the November 27 set (render.sh nov-27). No clips are rendered
// or generated: the fantasy card reuses the posters of samples already on R2.
// - AiFantasyOg: OG card for /videos/ai-fantasy with the three samples the
//   page shows (knight and dragon, dragon egg, koi to dragon).
// - FantasyIdeasCover: cover loop for "40 Fantasy Story Ideas". The premise
//   formula (want, rule, cost) is on screen from frame 0 with the first
//   card lit; the highlight walks across the three cards and hands back to
//   the first, so the loop never blinks.
// - AutomationCover: cover loop for "YouTube Automation". The ten steps of a
//   video with their verdicts come from lib/content/youtube-automation.ts,
//   so the cover can't disagree with the post; same walking highlight.
// Relative imports only (this bundle has no "@/" alias).
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { STEPS, VERDICT_LABEL, type AutomationStep } from "../../lib/content/youtube-automation";
import { Backdrop as OgBackdrop, OgCopy, PosterRow, type Nov14OgProps } from "./Nov14Covers";
import { Backdrop, Eyebrow, Title } from "./Oct29Covers";
import { BODY, C, DISPLAY } from "./theme";

const MEDIA = "https://media.creatvid.com/assets/tools-assets";
const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = (x: number): number => x * x * (3 - 2 * x);

/** Highlight level of row `i` when one row at a time is lit for `step` frames, row 0 lit at frame 0 and again at the loop point. */
function walk(frame: number, count: number, step: number): (i: number) => number {
  const active = Math.floor(frame / step) % count;
  const t = frame - active * step;
  return (i: number): number => {
    if (i === 0 && active === count - 1) return ease(interpolate(t, [step - 10, step], [0, 1], CLAMP));
    if (i !== active) return 0;
    if (i === 0) return ease(interpolate(t, [step - 10, step], [1, 0], CLAMP));
    return ease(interpolate(t, [0, 10, step - 10, step], [0, 1, 1, 0], CLAMP));
  };
}

/* ── AI fantasy niche OG ─────────────────────────────────────────────── */

const FANTASY_POSTERS = [
  { src: `${MEDIA}/for/instagram-reels/knight-dragon.webp`, label: "Battle scene" },
  { src: `${MEDIA}/for/instagram-reels/dragon-egg.webp`, label: "Creature reveal" },
  { src: `${MEDIA}/niche/ai-animal/koi-dragon.webp`, label: "Transformation" },
];

export const AiFantasyOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <OgBackdrop at="76% 50%" />
    <OgCopy {...props} width={480} />
    <PosterRow posters={FANTASY_POSTERS} />
  </AbsoluteFill>
);

/* ── Fantasy story ideas cover ───────────────────────────────────────── */

const FORMULA = [
  { part: "A want", text: "A baker wants to keep her shop open." },
  { part: "One impossible rule", text: "Bread baked at midnight gives a customer back one lost memory." },
  { part: "A cost", text: "Every loaf takes one of her own memories." },
];

export const FANTASY_FPS = 30;
const FANTASY_STEP = 50;
export const FANTASY_FRAMES = FANTASY_STEP * FORMULA.length;

export const FantasyIdeasCover: React.FC = () => {
  const level = walk(useCurrentFrame(), FORMULA.length, FANTASY_STEP);
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 480, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>Ideas · 2026</Eyebrow>
        <Title text="40 fantasy story ideas" accent="fantasy" size={64} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          Eight lanes, from dark fantasy to cozy. Every idea built from a want, a rule and a cost, with its opening line.
        </div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, width: 560, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
        {FORMULA.map((f, i) => {
          const on = level(i);
          return (
            <div
              key={f.part}
              style={{
                display: "flex",
                gap: 18,
                padding: "20px 24px",
                borderRadius: 16,
                background: C.surface,
                border: `1px solid ${on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.4})` : C.border}`,
                boxShadow: on > 0.01 ? `0 0 ${40 * on}px rgba(229,184,58,${0.14 * on})` : "none",
                transform: `translateX(${-10 * on}px)`,
              }}
            >
              <span style={{ width: 30, fontFamily: MONO, fontWeight: 700, fontSize: 24, color: on > 0.5 ? C.accent : C.text3 }}>{i + 1}</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 25, letterSpacing: "-0.02em", color: C.text }}>{f.part}</span>
                <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 19, lineHeight: 1.35, color: C.text2 }}>{f.text}</span>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ── YouTube automation cover ────────────────────────────────────────── */

export const AUTOMATION_FPS = 30;
const AUTOMATION_STEP = 30;
export const AUTOMATION_FRAMES = AUTOMATION_STEP * STEPS.length;

const CHIP: Record<AutomationStep["verdict"], { bg: string; border: string; color: string }> = {
  automate: { bg: C.goldWash, border: C.goldMuted, color: C.accent },
  assist: { bg: C.surface, border: C.borderStrong, color: C.text },
  you: { bg: "transparent", border: C.border, color: C.text2 },
};

export const AutomationCover: React.FC = () => {
  const level = walk(useCurrentFrame(), STEPS.length, AUTOMATION_STEP);
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>How-to · 2026</Eyebrow>
        <Title text="YouTube automation, honestly" accent="automation" size={60} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          What it is, whether it&apos;s legit, and which of the {STEPS.length} steps of a video you can hand off.
        </div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, width: 580, display: "flex", flexDirection: "column", justifyContent: "center", gap: 7 }}>
        {STEPS.map((s, i) => {
          const on = level(i);
          const chip = CHIP[s.verdict];
          return (
            <div
              key={s.step}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "8px 18px",
                borderRadius: 12,
                background: C.surface,
                border: `1px solid ${on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.35})` : C.border}`,
                boxShadow: on > 0.01 ? `0 0 ${30 * on}px rgba(229,184,58,${0.12 * on})` : "none",
                transform: `translateX(${-8 * on}px)`,
              }}
            >
              <span style={{ width: 28, fontFamily: MONO, fontWeight: 700, fontSize: 16, color: on > 0.5 ? C.accent : C.text3 }}>{String(i + 1).padStart(2, "0")}</span>
              <span style={{ flex: 1, fontFamily: DISPLAY, fontWeight: 700, fontSize: 20, letterSpacing: "-0.01em", color: C.text }}>{s.step}</span>
              <span style={{ padding: "4px 12px", borderRadius: 99, border: `1px solid ${chip.border}`, background: chip.bg, fontFamily: BODY, fontWeight: 600, fontSize: 14, color: chip.color }}>
                {VERDICT_LABEL[s.verdict]}
              </span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
