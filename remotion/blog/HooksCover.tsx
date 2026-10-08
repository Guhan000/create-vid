// Hook graphics: the cover loop for "Viral hooks for Shorts" and the 1200x630
// OG card for the hook generator. A hook card swaps through opening lines,
// each tagged with its pattern, while a 3-second bar fills underneath. The
// tool card shows the generator's example set from lib/content/hooks.ts.
// Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { EXAMPLE_HOOKS, EXAMPLE_TOPIC, PATTERN_BY_ID } from "../../lib/content/hooks";
import { BODY, C, DISPLAY } from "./theme";

export const HOOKS_FPS = 30;
const SEGMENT = 72; // frames per hook
const SWAP = 10; // frames the next hook takes to slide in
const MONO = "JetBrains Mono, monospace";

// Lines from the post (different patterns, different niches).
const COVER_HOOKS = [
  { pattern: "Cold open", line: "At seventeen thousand feet, the cockpit window blew out." },
  { pattern: "Myth vs fact", line: "Napoleon wasn't short. A unit mix-up did that to him." },
  { pattern: "Specific number", line: "The shortest war on record lasted about thirty-eight minutes." },
  { pattern: "Contrarian", line: "Stop putting oil in your pasta water. It does nothing." },
];
export const HOOKS_FRAMES = SEGMENT * COVER_HOOKS.length; // 9.6s loop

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

function Title({ eyebrow, title, accent, subtitle, size }: { eyebrow: string; title: string; accent: string; subtitle: string; size: number }): React.ReactElement {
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
        {title.slice(0, at)}
        <span style={{ color: C.accent }}>{accent}</span>
        {title.slice(at + accent.length)}
      </div>
      <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: Math.round(size * 0.3), lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <span
      style={{
        alignSelf: "flex-start",
        padding: "5px 12px",
        borderRadius: 999,
        border: `1px solid ${C.borderStrong}`,
        background: C.elevated,
        fontFamily: BODY,
        fontWeight: 600,
        fontSize: 16,
        color: C.text2,
      }}
    >
      {children}
    </span>
  );
}

function HookText({ hook, y, opacity }: { hook: (typeof COVER_HOOKS)[number]; y: number; opacity: number }): React.ReactElement {
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", gap: 18, transform: `translateY(${y}px)`, opacity }}>
      <Chip>{hook.pattern}</Chip>
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 38, lineHeight: 1.15, letterSpacing: "-0.02em", color: C.text }}>{hook.line}</div>
    </div>
  );
}

/** Blog cover loop, 1280x720. Title and card never move; frame 0 shows the first hook at rest, and
 * the last hook hands back to it with the same slide every other swap uses, so the loop is seamless. */
export const HooksCover: React.FC = () => {
  const frame = useCurrentFrame();
  const seg = Math.floor(frame / SEGMENT);
  const local = frame - seg * SEGMENT;
  const current = COVER_HOOKS[seg % COVER_HOOKS.length];
  const next = COVER_HOOKS[(seg + 1) % COVER_HOOKS.length];
  const swap = interpolate(local, [SEGMENT - SWAP, SEGMENT], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  // 0 → 3s bar fills over the segment, minus the swap.
  const fill = interpolate(local, [4, SEGMENT - SWAP], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const seconds = (fill * 3).toFixed(1);

  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 520, display: "flex", alignItems: "center" }}>
        <Title eyebrow="Ideas · Shorts & TikTok" title="Viral hooks for Shorts" accent="hooks" subtitle="8 patterns, 48 examples, and how to fix a hook that isn't working." size={72} />
      </div>
      <div style={{ position: "absolute", left: 680, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div
          style={{
            width: 500,
            padding: 34,
            borderRadius: 20,
            border: `1px solid ${C.borderStrong}`,
            background: "#08080C",
            boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 14, borderBottom: `2px dashed ${C.borderStrong}`, fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>
            <span>Opening line</span>
            <span>0:00 – 0:03</span>
          </div>
          <div style={{ position: "relative", height: 210, marginTop: 26, overflow: "hidden" }}>
            {/* outgoing line clears in the first half of the swap, the next arrives in the second */}
            <HookText hook={current} y={-swap * 40} opacity={Math.max(0, 1 - swap * 2)} />
            {swap > 0.5 ? <HookText hook={next} y={(1 - swap) * 40} opacity={swap * 2 - 1} /> : null}
          </div>
          <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ position: "relative", flex: 1, height: 8, borderRadius: 999, background: C.elevated }}>
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${fill * 100}%`, borderRadius: 999, background: C.accent }} />
            </div>
            <span style={{ width: 48, textAlign: "right", fontFamily: MONO, fontSize: 16, color: C.text2 }}>{seconds}s</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type HooksOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the hook generator (render as a still). Shows the tool's example set. */
export const HooksOg: React.FC<HooksOgProps> = ({ eyebrow, title, accent, subtitle }) => (
  <AbsoluteFill>
    <Backdrop />
    <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 520, display: "flex", alignItems: "center" }}>
      <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={64} />
    </div>
    <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
      <div style={{ width: 470, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
        <div style={{ padding: "14px 22px", borderBottom: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>
          Hooks for: <span style={{ color: C.text2, fontWeight: 600 }}>{EXAMPLE_TOPIC}</span>
        </div>
        {EXAMPLE_HOOKS.slice(0, 3).map((h, i) => (
          <div key={h.pattern} style={{ display: "flex", flexDirection: "column", gap: 10, padding: "18px 22px", borderTop: i ? `1px solid ${C.border}` : undefined }}>
            <Chip>{PATTERN_BY_ID[h.pattern].name}</Chip>
            <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 20, lineHeight: 1.35, color: C.text }}>{h.line}</div>
          </div>
        ))}
      </div>
    </div>
  </AbsoluteFill>
);
