// Cover loop for "How to make faceless YouTube Shorts": a vertical Short
// builds itself layer by layer (script, voice, visuals, captions) while the
// step list beside it ticks off. The title, step list and phone frame are on
// screen from frame 0; only the layers inside the phone build and fade.
// Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

export const FACELESS_FPS = 30;
export const FACELESS_FRAMES = 300; // 10s loop

const MONO = "JetBrains Mono, monospace";
const STEPS = [
  { label: "Script", at: 20 },
  { label: "Voice", at: 70 },
  { label: "Visuals", at: 120 },
  { label: "Captions", at: 170 },
];
const SCRIPT = ["In 1932, Australia", "declared war on emus.", "The emus won."];
const WORDS = ["In", "1932,", "Australia", "declared", "war", "on", "emus."];
const BARS = [0.35, 0.8, 0.55, 1, 0.45, 0.9, 0.6, 0.3, 0.75, 0.95, 0.5, 0.7, 0.4, 0.85, 0.6, 0.35, 0.65, 0.9, 0.45, 0.7];

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 40% 60% at 78% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
    </>
  );
}

function Check({ on }: { on: number }): React.ReactElement {
  return (
    <span
      style={{
        width: 30,
        height: 30,
        borderRadius: 999,
        border: `2px solid ${on > 0.5 ? C.accent : C.borderStrong}`,
        background: on > 0.5 ? C.accent : "transparent",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: C.accentInk,
        fontFamily: BODY,
        fontWeight: 700,
        fontSize: 17,
        transform: `scale(${1 + Math.sin(Math.min(on, 1) * Math.PI) * 0.12})`,
      }}
    >
      {on > 0.5 ? "✓" : ""}
    </span>
  );
}

/** Where the build cycle starts: the loop opens on the finished Short (also the poster), fades, then rebuilds. */
const START = 230;

export const FacelessCover: React.FC = () => {
  const frame = (useCurrentFrame() + START) % FACELESS_FRAMES;
  const fadeOut = interpolate(frame, [FACELESS_FRAMES - 24, FACELESS_FRAMES - 4], [1, 0], clamp);
  const built = (start: number, len = 18): number => interpolate(frame, [start, start + len], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const layer = (start: number, len = 18): number => built(start, len) * fadeOut;

  const script = layer(STEPS[0].at);
  const voice = layer(STEPS[1].at);
  const visuals = layer(STEPS[2].at, 26);
  const captions = layer(STEPS[3].at);
  const wordsShown = Math.floor(interpolate(frame, [STEPS[3].at, STEPS[3].at + 52], [0, WORDS.length], clamp));

  return (
    <AbsoluteFill>
      <Backdrop />

      {/* title */}
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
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
          How-to · YouTube Shorts
        </span>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 62, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
          How to make <span style={{ color: C.accent }}>faceless</span> YouTube Shorts
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text2 }}>Script, voice, visuals and captions, step by step.</div>
      </div>

      {/* steps */}
      <div style={{ position: "absolute", left: 610, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 }}>
        {STEPS.map((s, i) => {
          const on = interpolate(frame, [s.at + 10, s.at + 20], [0, 1], clamp) * fadeOut;
          return (
            <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Check on={on} />
              <span style={{ fontFamily: MONO, fontSize: 15, color: C.text3 }}>{String(i + 1).padStart(2, "0")}</span>
              <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 22, color: on > 0.5 ? C.text : C.text3 }}>{s.label}</span>
            </div>
          );
        })}
      </div>

      {/* phone */}
      <div style={{ position: "absolute", left: 880, top: 70, width: 326, height: 580, borderRadius: 34, border: `2px solid ${C.borderStrong}`, background: "#08080C", overflow: "hidden", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
        {/* visuals: an open plain at dusk, the sun sinking as the camera drifts */}
        <div style={{ position: "absolute", inset: 0, opacity: visuals }}>
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${C.elevated} 0%, ${C.goldMuted} 58%, ${C.goldWash} 59%, ${C.surface} 100%)` }} />
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: `${interpolate(frame, [STEPS[2].at, FACELESS_FRAMES], [44, 48], clamp)}%`,
              width: 120,
              height: 120,
              marginLeft: -60,
              borderRadius: 999,
              background: `radial-gradient(circle, ${C.accent} 0%, ${C.goldMuted} 60%, transparent 72%)`,
            }}
          />
          <div style={{ position: "absolute", left: 0, right: 0, top: "59%", bottom: 0, background: `linear-gradient(180deg, ${C.surface}, ${C.bg})` }} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} style={{ position: "absolute", left: 0, right: 0, top: `${62 + i * 6}%`, height: 1, background: C.border }} />
          ))}
        </div>

        {/* script */}
        <div style={{ position: "absolute", left: 24, right: 24, top: 40, opacity: script * (1 - built(STEPS[2].at, 26)), display: "flex", flexDirection: "column", gap: 10 }}>
          <span style={{ fontFamily: MONO, fontSize: 13, letterSpacing: "0.08em", color: C.text3 }}>SCENE 1 · HOOK</span>
          {SCRIPT.map((l) => (
            <span key={l} style={{ fontFamily: BODY, fontWeight: 600, fontSize: 21, lineHeight: 1.3, color: C.text }}>
              {l}
            </span>
          ))}
        </div>

        {/* voice */}
        <div style={{ position: "absolute", left: 24, right: 24, bottom: 34, height: 44, display: "flex", alignItems: "center", gap: 5, opacity: voice }}>
          {BARS.map((h, i) => {
            const wave = 0.55 + 0.45 * Math.sin(frame / 4 + i * 0.9);
            return <span key={i} style={{ flex: 1, height: `${Math.max(12, h * wave * 100)}%`, borderRadius: 3, background: C.accent, opacity: 0.85 }} />;
          })}
        </div>

        {/* captions */}
        <div style={{ position: "absolute", left: 18, right: 18, top: "30%", textAlign: "center", opacity: captions, fontFamily: DISPLAY, fontWeight: 700, fontSize: 34, lineHeight: 1.15, color: C.text, textShadow: "0 3px 0 #000, 0 0 12px rgba(0,0,0,0.8)" }}>
          {WORDS.slice(Math.max(0, wordsShown - 3), Math.max(1, wordsShown)).map((w, i, arr) => (
            <span key={w} style={{ color: i === arr.length - 1 ? C.accent : C.text }}>
              {w}{" "}
            </span>
          ))}
        </div>

        <span style={{ position: "absolute", right: 14, top: 14, padding: "3px 8px", borderRadius: 6, background: "rgba(8,8,12,0.8)", fontFamily: MONO, fontSize: 13, color: C.text2 }}>9:16</span>
      </div>
    </AbsoluteFill>
  );
};
