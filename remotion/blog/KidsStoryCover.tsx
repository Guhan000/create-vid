// Cover loop for "How to Start a Kids Story YouTube Channel" and the OG card
// for the Bedtime Story Generator. The cover: the post's example episode (Moss
// the snail climbing a sunflower to see the stars) plays in a 16:9 TV frame
// while the four setup steps from the post tick off on the left. Frame 0
// already shows the title, every step (unticked), the scene and the snail; the
// snail climbs and comes back down and the ticks fade out together at the end,
// so the loop point never jumps. Relative imports only.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { AGE_BY_ID, EXAMPLE_STORY, EXAMPLE_STORY_AGE, readAloudSeconds } from "../../lib/content/bedtime-stories";
import { clock } from "../../lib/content/speech-time";
import { BODY, C, DISPLAY } from "./theme";

export const KIDS_STORY_FPS = 30;
export const KIDS_STORY_FRAMES = 270;

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const STEPS = ["One age group", "A cast you can reuse", "Made for kids: on", "Every scene checked"];
const TICK_AT = [36, 78, 120, 162];
const FADE_FROM = KIDS_STORY_FRAMES - 24;

// Fixed star field (x, y in the TV frame, twinkle phase).
const STARS = Array.from({ length: 26 }, (_, i) => ({ x: (i * 97) % 560 + 20, y: ((i * 53) % 170) + 14, r: i % 5 === 0 ? 2.4 : 1.4, phase: (i * 0.7) % (Math.PI * 2) }));

function Badge({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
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
      {children}
    </span>
  );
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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 40% 60% at 74% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
    </>
  );
}

/** The night garden: stars, moon, sunflower and a snail `climb` (0–1) of the way up the stem. */
function NightGarden({ frame, climb }: { frame: number; climb: number }): React.ReactElement {
  const stemTop = 92;
  const stemBottom = 330;
  const snailY = stemBottom - 34 - climb * (stemBottom - stemTop - 70);
  return (
    <svg viewBox="0 0 600 338" width="100%" height="100%" style={{ display: "block" }}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0B0B18" />
          <stop offset="100%" stopColor="#1A1626" />
        </linearGradient>
      </defs>
      <rect width="600" height="338" fill="url(#sky)" />
      {STARS.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={C.text} opacity={0.35 + 0.55 * (0.5 + 0.5 * Math.sin((frame / KIDS_STORY_FRAMES) * Math.PI * 4 + s.phase))} />
      ))}
      <circle cx="500" cy="70" r="30" fill={C.accent} opacity="0.9" />
      <circle cx="514" cy="62" r="28" fill="#0E0D1B" />
      {/* hills */}
      <path d="M0 300 Q 150 262 300 292 T 600 284 L600 338 L0 338 Z" fill="#141220" />
      {/* stem and leaves */}
      <path d={`M300 ${stemBottom} C 296 260, 306 180, 300 ${stemTop}`} stroke="#3E5A34" strokeWidth="9" fill="none" strokeLinecap="round" />
      <ellipse cx="276" cy="250" rx="28" ry="11" fill="#4B6B3E" transform="rotate(-24 276 250)" />
      <ellipse cx="324" cy="196" rx="28" ry="11" fill="#4B6B3E" transform="rotate(22 324 196)" />
      {/* flower head */}
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return <ellipse key={i} cx={300 + Math.cos(a) * 30} cy={stemTop - 6 + Math.sin(a) * 30} rx="15" ry="7" fill={C.accent} transform={`rotate(${(a * 180) / Math.PI} ${300 + Math.cos(a) * 30} ${stemTop - 6 + Math.sin(a) * 30})`} />;
      })}
      <circle cx="300" cy={stemTop - 6} r="21" fill="#5A3B1C" />
      {/* the snail */}
      <g transform={`translate(${310} ${snailY})`}>
        <path d="M-4 18 Q 10 22 26 18 Q 32 16 30 8 L 26 4" stroke="#C9B79A" strokeWidth="7" fill="none" strokeLinecap="round" />
        <circle cx="10" cy="6" r="13" fill="#B4703A" />
        <circle cx="10" cy="6" r="7" fill="none" stroke="#7C4520" strokeWidth="3" />
        <line x1="27" y1="4" x2="31" y2="-6" stroke="#C9B79A" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="31.5" cy="-7" r="2.2" fill="#C9B79A" />
      </g>
    </svg>
  );
}

export const KidsStoryCover: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeOut = interpolate(frame, [FADE_FROM, KIDS_STORY_FRAMES], [1, 0], CLAMP);
  // Up for most of the loop, eased back down at the end, so frame 0 and the last frame match.
  const climb = interpolate(frame, [0, 190, KIDS_STORY_FRAMES], [0, 1, 0], { ...CLAMP, easing: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t) });

  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 480, display: "flex", flexDirection: "column", justifyContent: "center", gap: 30 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Badge>How-to · Kids&apos; channels</Badge>
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 56, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
            How to start a <span style={{ color: C.accent }}>kids&apos; story</span> channel
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {STEPS.map((s, i) => {
            const on = interpolate(frame, [TICK_AT[i], TICK_AT[i] + 8], [0, 1], CLAMP) * fadeOut;
            return (
              <div key={s} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span
                  style={{
                    position: "relative",
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    border: `1.5px solid ${on > 0.5 ? C.accent : C.borderStrong}`,
                    background: C.surface,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <span style={{ position: "absolute", inset: 3, borderRadius: 5, background: C.accent, opacity: on, transform: `scale(${0.6 + 0.4 * on})` }} />
                  <svg width="16" height="16" viewBox="0 0 16 16" style={{ position: "relative", opacity: on }}>
                    <path d="M3 8.5 L6.5 12 L13 4.5" stroke={C.accentInk} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 22, color: on > 0.5 ? C.text : C.text2 }}>{s}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* The TV */}
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
        <div style={{ width: 600, height: 338, borderRadius: 16, overflow: "hidden", border: `1px solid ${C.borderStrong}`, boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <NightGarden frame={frame} climb={climb} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 15, color: C.text3 }}>
          <span>The Snail Who Wanted to See the Stars</span>
          <span>16:9 · 90s</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type BedtimeOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the Bedtime Story Generator: the tool's example story, as a page. */
export const BedtimeStoryOg: React.FC<BedtimeOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const at = title.indexOf(accent);
  const paras = [EXAMPLE_STORY.paragraphs[0], EXAMPLE_STORY.paragraphs[EXAMPLE_STORY.paragraphs.length - 1]];
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 500, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Badge>{eyebrow}</Badge>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
          {title.slice(0, at)}
          <span style={{ color: C.accent }}>{accent}</span>
          {title.slice(at + accent.length)}
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 480, padding: 30, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 14, borderBottom: `1px solid ${C.border}`, fontFamily: MONO, fontSize: 14, letterSpacing: "0.06em", textTransform: "uppercase", color: C.text3 }}>
            <span>{AGE_BY_ID[EXAMPLE_STORY_AGE].label}</span>
            <span>{clock(readAloudSeconds(EXAMPLE_STORY))} read aloud</span>
          </div>
          <div style={{ marginTop: 18, fontFamily: DISPLAY, fontWeight: 700, fontSize: 28, lineHeight: 1.15, letterSpacing: "-0.02em", color: C.text }}>{EXAMPLE_STORY.title}</div>
          <div style={{ marginTop: 14, fontFamily: BODY, fontWeight: 500, fontSize: 17, lineHeight: 1.5, color: C.text2 }}>{paras[0]}</div>
          <div style={{ margin: "12px 0", textAlign: "center", fontFamily: MONO, fontSize: 15, color: C.text3 }}>· · ·</div>
          <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 17, lineHeight: 1.5, fontStyle: "italic", color: C.text2 }}>{paras[1]}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
