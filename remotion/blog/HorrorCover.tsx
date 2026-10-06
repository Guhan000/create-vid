// Horror-niche graphics: the blog cover loop for "50 horror story ideas" and
// the 1200x630 OG cards for the horror pages. A dark 9:16 "Short" with fog,
// flicker and word-by-word captions, next to the title. Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

export const HORROR_FPS = 30;
export const HORROR_FRAMES = 270; // 9s loop: three hooks, 3s each

const HOOKS = [
  { n: "01", text: "The baby monitor started singing at 3am." },
  { n: "08", text: "Someone booked room 217. We only have 200 rooms." },
  { n: "41", text: "Every swing moves when I breathe out." },
];
const PER_HOOK = HORROR_FRAMES / HOOKS.length;

/** Fog, vignette and light flicker inside the phone. `frame` drives drift + flicker. */
function Atmosphere({ frame }: { frame: number }): React.ReactElement {
  // Irregular flicker: a few short dips per loop, deterministic per frame.
  const dips = [37, 41, 128, 131, 212];
  const flicker = dips.some((d) => Math.abs(frame - d) < 2) ? 0.55 : 1;
  const drift = Math.sin(frame / 40) * 30;
  return (
    <>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, #0b0d12 0%, #07080b 55%, #030304 100%)" }} />
      <AbsoluteFill
        style={{
          opacity: 0.55 * flicker,
          background: `radial-gradient(ellipse 70% 30% at ${50 + drift / 6}% 18%, rgba(190,200,215,0.20), transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          opacity: 0.7,
          background: `radial-gradient(ellipse 90% 25% at ${40 - drift / 4}% 82%, rgba(160,170,185,0.16), transparent 70%), radial-gradient(ellipse 80% 22% at ${65 + drift / 5}% 70%, rgba(160,170,185,0.12), transparent 70%)`,
        }}
      />
      {/* doorway silhouette at the end of a corridor */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "30%",
          width: 64,
          height: 132,
          marginLeft: -32,
          borderRadius: 4,
          background: `rgba(229,184,58,${0.16 * flicker})`,
          boxShadow: `0 0 60px rgba(229,184,58,${0.12 * flicker})`,
        }}
      />
      {/* figure standing in the doorway: head + shoulders */}
      <div style={{ position: "absolute", left: "50%", top: "calc(30% + 52px)", width: 16, height: 16, marginLeft: -8, borderRadius: "50%", background: "#020203" }} />
      <div style={{ position: "absolute", left: "50%", top: "calc(30% + 70px)", width: 34, height: 62, marginLeft: -17, borderRadius: "14px 14px 2px 2px", background: "#020203" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 65% at 50% 45%, transparent 40%, rgba(0,0,0,0.85) 100%)" }} />
    </>
  );
}

/** Word-by-word caption for one hook, typed over the first 60% of its window. */
function TypedHook({ text, local }: { text: string; local: number }): React.ReactElement {
  const words = text.split(" ");
  const shown = Math.min(words.length, Math.floor(interpolate(local, [4, PER_HOOK * 0.6], [0, words.length + 0.999], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const out = interpolate(local, [PER_HOOK - 10, PER_HOOK], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 22, right: 22, top: "56%", textAlign: "center", opacity: out }}>
      {words.map((w, i) => (
        <span
          key={i}
          style={{
            display: "inline-block",
            margin: "0 6px 6px",
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: 30,
            lineHeight: 1.1,
            textTransform: "uppercase",
            color: i === shown - 1 ? C.accent : "#FFFFFF",
            WebkitTextStroke: "6px #000",
            paintOrder: "stroke fill",
            opacity: i < shown ? 1 : 0,
          }}
        >
          {w}
        </span>
      ))}
    </div>
  );
}

/** The 9:16 frame. Static props render a single still (OG cards). */
export function HorrorPhone({ frame, hook, badge, width = 340 }: { frame: number; hook: string; badge: string; width?: number }): React.ReactElement {
  const height = Math.round((width * 16) / 9);
  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        borderRadius: 26,
        overflow: "hidden",
        border: `1px solid ${C.borderStrong}`,
        boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
        background: "#000",
      }}
    >
      <Atmosphere frame={frame} />
      <div
        style={{
          position: "absolute",
          top: 18,
          left: 18,
          padding: "5px 10px",
          borderRadius: 999,
          background: "rgba(6,6,10,0.8)",
          border: `1px solid ${C.borderStrong}`,
          fontFamily: "JetBrains Mono, monospace",
          fontSize: 14,
          color: C.text2,
        }}
      >
        {badge}
      </div>
      <TypedHook text={hook} local={PER_HOOK - 11} />
    </div>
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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 45% 60% at 72% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
    </>
  );
}

function TitleBlock({ eyebrow, title, accent, subtitle, size }: { eyebrow: string; title: string; accent: string; subtitle: string; size: number }): React.ReactElement {
  const at = title.indexOf(accent);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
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
        {eyebrow}
      </span>
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: size, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
        {at < 0 ? (
          title
        ) : (
          <>
            {title.slice(0, at)}
            <span style={{ color: C.accent }}>{accent}</span>
            {title.slice(at + accent.length)}
          </>
        )}
      </div>
      <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: Math.round(size * 0.32), lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
    </div>
  );
}

/** Blog cover loop, 1280x720. */
export const HorrorIdeasCover: React.FC = () => {
  const frame = useCurrentFrame();
  const idx = Math.min(HOOKS.length - 1, Math.floor(frame / PER_HOOK));
  const local = frame - idx * PER_HOOK;
  const hook = HOOKS[idx];
  const enter = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.quad) });
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 560, display: "flex", alignItems: "center", opacity: enter }}>
        <TitleBlock eyebrow="Ideas · Horror" title="50 horror story ideas" accent="50" subtitle="Each with an opening line for TikTok and Shorts." size={76} />
      </div>
      <div style={{ position: "absolute", left: 760, top: (720 - 640) / 2 }}>
        <div style={{ position: "relative", width: 360, height: 640, borderRadius: 28, overflow: "hidden", border: `1px solid ${C.borderStrong}`, boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <Atmosphere frame={frame} />
          <div
            style={{
              position: "absolute",
              top: 18,
              left: 18,
              padding: "5px 10px",
              borderRadius: 999,
              background: "rgba(6,6,10,0.8)",
              border: `1px solid ${C.borderStrong}`,
              fontFamily: "JetBrains Mono, monospace",
              fontSize: 14,
              color: C.text2,
            }}
          >
            Idea #{hook.n}
          </div>
          <TypedHook text={hook.text} local={local} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type HorrorOgProps = { eyebrow: string; title: string; accent: string; subtitle: string; hook: string; badge: string };

/** 1200x630 OG card (render as a still). */
export const HorrorOg: React.FC<HorrorOgProps> = ({ eyebrow, title, accent, subtitle, hook, badge }) => (
  <AbsoluteFill>
    <Backdrop />
    <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 640, display: "flex", alignItems: "center" }}>
      <TitleBlock eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={68} />
    </div>
    <div style={{ position: "absolute", right: 90, top: 40 }}>
      <HorrorPhone frame={60} hook={hook} badge={badge} width={310} />
    </div>
  </AbsoluteFill>
);
