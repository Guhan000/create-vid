// Motivation graphics: the cover loop for "50 motivational video ideas", the
// 1200x630 OG card for the motivation niche page and the OG card for the
// Shorts script generator. The cover crosses out a poster slogan and swaps in
// a specific opening line (the rewrites from the post). The script card shows
// the generator's example from lib/content/shorts-script.ts, and the channel
// ideas card the first example concept from lib/content/channel-ideas.ts.
// MotivationOg is also the OG card for other niche pages (history, facts).
// Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { EXAMPLE_INTERESTS, EXAMPLE_RESULT, FORMAT_BY_ID } from "../../lib/content/channel-ideas";
import { EXAMPLE_SCRIPT, EXAMPLE_SCRIPT_LENGTH, EXAMPLE_SCRIPT_TOPIC, beatTimings } from "../../lib/content/shorts-script";
import { BODY, C, DISPLAY } from "./theme";

export const MOTIVATION_FPS = 30;
const SEGMENT = 120; // frames per rewrite
const SWAP = 12; // frames the next pair takes to slide in
const MONO = "JetBrains Mono, monospace";

// Same rewrites as the HookFix block in the post.
const REWRITES = [
  { before: "Never give up on your dreams.", after: "You've opened that project folder three times this month and closed it every time." },
  { before: "Discipline is the key to success.", after: "Monday you felt like it. Thursday we find out if you're disciplined." },
  { before: "Believe in yourself.", after: "You don't have to believe in yourself today. Just do ten minutes." },
];
export const MOTIVATION_FRAMES = SEGMENT * REWRITES.length; // 12s loop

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

function Label({ children }: { children: React.ReactNode }): React.ReactElement {
  return <div style={{ fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>{children}</div>;
}

/** One rewrite at a given point of its own timeline (0 = slogan only). */
function Rewrite({ pair, local, y, opacity }: { pair: (typeof REWRITES)[number]; local: number; y: number; opacity: number }): React.ReactElement {
  const strike = interpolate(local, [18, 34], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const reveal = interpolate(local, [36, 52], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", gap: 22, transform: `translateY(${y}px)`, opacity }}>
      <Label>Poster line</Label>
      <div style={{ position: "relative", alignSelf: "flex-start", fontFamily: DISPLAY, fontWeight: 700, fontSize: 30, lineHeight: 1.2, color: strike > 0.5 ? C.text3 : C.text2 }}>
        {pair.before}
        <div style={{ position: "absolute", left: 0, top: "54%", height: 3, width: `${strike * 100}%`, background: C.accent, borderRadius: 2 }} />
      </div>
      <div style={{ opacity: reveal, transform: `translateY(${(1 - reveal) * 14}px)`, display: "flex", flexDirection: "column", gap: 12, marginTop: 6 }}>
        <Label>Opening line</Label>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 34, lineHeight: 1.18, letterSpacing: "-0.02em", color: C.text }}>{pair.after}</div>
      </div>
    </div>
  );
}

/** Blog cover loop, 1280x720. Title and card never move; frame 0 shows the first slogan at rest, and the
 * last pair hands back to it with the same slide every other swap uses, so the loop is seamless. */
export const MotivationCover: React.FC = () => {
  const frame = useCurrentFrame();
  const seg = Math.floor(frame / SEGMENT);
  const local = frame - seg * SEGMENT;
  const current = REWRITES[seg % REWRITES.length];
  const next = REWRITES[(seg + 1) % REWRITES.length];
  const swap = interpolate(local, [SEGMENT - SWAP, SEGMENT], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });

  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 500, display: "flex", alignItems: "center" }}>
        <Title eyebrow="Ideas · Shorts & TikTok" title="50 motivational video ideas" accent="motivational" subtitle="Each with an opening line that sounds like a person, not a poster." size={66} />
      </div>
      <div style={{ position: "absolute", left: 660, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 530, padding: 36, borderRadius: 20, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <div style={{ position: "relative", height: 330, overflow: "hidden" }}>
            {/* outgoing pair clears in the first half of the swap, the next arrives in the second */}
            <Rewrite pair={current} local={local} y={-swap * 40} opacity={Math.max(0, 1 - swap * 2)} />
            {swap > 0.5 ? <Rewrite pair={next} local={0} y={(1 - swap) * 40} opacity={swap * 2 - 1} /> : null}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type MotivationOgProps = { eyebrow: string; title: string; accent: string; subtitle: string; hook: string; badge: string };

/** 1200x630 OG card for the motivation niche page (render as a still). A 9:16 frame with a punch caption. */
export const MotivationOg: React.FC<MotivationOgProps> = ({ eyebrow, title, accent, subtitle, hook, badge }) => (
  <AbsoluteFill>
    <Backdrop />
    <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 600, display: "flex", alignItems: "center" }}>
      <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={64} />
    </div>
    <div style={{ position: "absolute", right: 100, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
      <div
        style={{
          position: "relative",
          width: 300,
          height: 534,
          borderRadius: 28,
          border: `1px solid ${C.borderStrong}`,
          background: `linear-gradient(180deg, ${C.elevated} 0%, ${C.bg} 100%)`,
          boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 90% 45% at 50% 50%, rgba(229,184,58,0.28), transparent 75%)" }} />
        <div style={{ position: "absolute", top: 18, left: 18, padding: "4px 10px", borderRadius: 999, background: "rgba(0,0,0,0.5)", fontFamily: MONO, fontSize: 13, color: C.text2 }}>{badge}</div>
        <div
          style={{
            position: "absolute",
            left: 22,
            right: 22,
            top: "50%",
            transform: "translateY(-50%)",
            textAlign: "center",
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: 34,
            lineHeight: 1.12,
            letterSpacing: "-0.02em",
            color: C.text,
            textShadow: "0 2px 12px rgba(0,0,0,0.6)",
          }}
        >
          {hook}
        </div>
      </div>
    </div>
  </AbsoluteFill>
);

export type ScriptOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the Shorts script generator (render as a still). Shows the tool's example script. */
export const ScriptOg: React.FC<ScriptOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const times = beatTimings(EXAMPLE_SCRIPT.beats, EXAMPLE_SCRIPT_LENGTH);
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 520, display: "flex", alignItems: "center" }}>
        <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={60} />
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 480, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
          <div style={{ padding: "14px 22px", borderBottom: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>
            Script for: <span style={{ color: C.text2, fontWeight: 600 }}>{EXAMPLE_SCRIPT_TOPIC}</span>
          </div>
          {EXAMPLE_SCRIPT.beats.slice(0, 3).map((b, i) => (
            <div key={b.label} style={{ display: "flex", gap: 16, padding: "16px 22px", borderTop: i ? `1px solid ${C.border}` : undefined }}>
              <div style={{ width: 104, flexShrink: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                <span style={{ fontFamily: MONO, fontSize: 14, color: C.text3 }}>
                  0:{String(times[i].start).padStart(2, "0")}–{String(times[i].end).padStart(2, "0")}
                </span>
                <span style={{ alignSelf: "flex-start", padding: "3px 10px", borderRadius: 999, border: `1px solid ${C.borderStrong}`, background: C.elevated, fontFamily: BODY, fontWeight: 600, fontSize: 14, color: C.text2 }}>
                  {b.label}
                </span>
              </div>
              <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 18, lineHeight: 1.35, color: C.text, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{b.line}</div>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type ChannelIdeasOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the faceless channel idea generator (render as a still). Shows the tool's first example concept. */
export const ChannelIdeasOg: React.FC<ChannelIdeasOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const concept = EXAMPLE_RESULT.concepts[0];
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 520, display: "flex", alignItems: "center" }}>
        <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={58} />
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 480, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
          <div style={{ padding: "14px 22px", borderBottom: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            Ideas for: <span style={{ color: C.text2, fontWeight: 600 }}>{EXAMPLE_INTERESTS}</span>
          </div>
          <div style={{ padding: "18px 22px", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 26, letterSpacing: "-0.01em", color: C.text }}>{concept.niche}</div>
            <div style={{ display: "flex", gap: 8 }}>
              {concept.names.map((name) => (
                <span key={name} style={{ padding: "4px 12px", borderRadius: 999, border: `1px solid ${C.borderStrong}`, background: C.elevated, fontFamily: BODY, fontWeight: 600, fontSize: 15, color: C.text }}>
                  {name}
                </span>
              ))}
            </div>
            <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, color: C.text3 }}>
              {FORMAT_BY_ID[concept.format].name} · {concept.style} · {concept.voice.split(" - ")[0]}
            </div>
          </div>
          {concept.videos.slice(0, 3).map((v, i) => (
            <div key={v.title} style={{ display: "flex", gap: 14, padding: "13px 22px", borderTop: `1px solid ${C.border}` }}>
              <span style={{ fontFamily: MONO, fontSize: 14, color: C.text3, paddingTop: 2 }}>{String(i + 1).padStart(2, "0")}</span>
              <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 17, lineHeight: 1.35, color: C.text }}>{v.title}</span>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
