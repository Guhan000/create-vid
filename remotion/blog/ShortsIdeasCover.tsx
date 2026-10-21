// Cover loop for "50 YouTube Shorts Ideas for Any Niche", plus the OG cards for
// the video ideas and hashtag generators. The ten formats from the post sit on
// the left; a vertical video card cycles through four ideas from four niches,
// each with its format and real opening line, and the matching format lights
// up. Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { EXAMPLE_HASHTAGS, EXAMPLE_HASHTAG_TOPIC, HASHTAG_PLATFORMS, buildPlatformSet } from "../../lib/content/hashtags";
import { EXAMPLE_IDEAS, EXAMPLE_IDEA_TOPIC, FORMAT_BY_ID, IDEA_FORMATS } from "../../lib/content/video-ideas";
import { BODY, C, DISPLAY } from "./theme";

export const SHORTS_IDEAS_FPS = 30;
const SEGMENT = 84; // 2.8s per idea
const FADE = 12;
const CARDS = [
  { format: "Beginner mistake", niche: "Cooking", hook: "Your chicken is steaming, not browning, and it's because of how full your pan is." },
  { format: "Myth vs fact", niche: "Tech", hook: "Letting your phone die before you charge it isn't helping the battery." },
  { format: "Real story", niche: "Inventions", hook: "Velcro was invented because an engineer got annoyed picking burrs off his dog." },
  { format: "POV moment", niche: "Pets", hook: "POV: it's 3 a.m. and your new cat has decided it's time to race." },
];
export const SHORTS_IDEAS_FRAMES = SEGMENT * CARDS.length; // 11.2s loop

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/**
 * Opacity of card i at this frame. The outgoing card fades out completely
 * before the next fades in, so two lines of text never overlap; the last card
 * hands back to the first, so frame 0 and the loop point match.
 */
function cardOpacity(i: number, frame: number): number {
  const half = FADE / 2;
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const out = interpolate(frame, [end - FADE, end - half], [1, 0], CLAMP);
  if (frame >= start) return frame < end ? out : 0;
  if (i === 0) return 0;
  return interpolate(frame, [start - half, start], [0, 1], CLAMP);
}

/** The first card fading back in over the last frames of the loop. */
function wrapOpacity(frame: number): number {
  return interpolate(frame, [SHORTS_IDEAS_FRAMES - FADE / 2, SHORTS_IDEAS_FRAMES], [0, 1], CLAMP);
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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 40% 60% at 74% 50%, rgba(201,162,39,0.18), transparent 70%)" }} />
    </>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }): React.ReactElement {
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

function Chip({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <span style={{ padding: "4px 12px", borderRadius: 999, border: `1px solid ${C.borderStrong}`, background: C.elevated, fontFamily: BODY, fontWeight: 600, fontSize: 15, color: C.text2 }}>
      {children}
    </span>
  );
}

export const ShortsIdeasCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / SEGMENT) % CARDS.length;
  const within = (frame % SEGMENT) / SEGMENT;
  const progress = interpolate(within, [0, 1], [0.08, 1], { easing: Easing.inOut(Easing.quad) });

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* Title and the ten formats */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 620, display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Eyebrow>Ideas · Any niche</Eyebrow>
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 58, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
            50 <span style={{ color: C.accent }}>YouTube Shorts</span> ideas
          </div>
          <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, color: C.text2 }}>Ten formats. Five ideas each. Every one with its first line.</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {IDEA_FORMATS.map((f, i) => {
            const on = f.name === CARDS[active].format;
            return (
              <div
                key={f.id}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 12,
                  padding: "8px 14px",
                  borderRadius: 12,
                  border: `1px solid ${on ? C.goldMuted : C.border}`,
                  background: on ? "rgba(229,184,58,0.07)" : C.surface,
                }}
              >
                <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 14, color: on ? C.accent : C.text3 }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 18, color: on ? C.text : C.text3 }}>{f.name}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* The vertical video card */}
      <div style={{ position: "absolute", right: 110, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div
          style={{
            position: "relative",
            width: 330,
            height: 586,
            borderRadius: 30,
            border: `1px solid ${C.borderStrong}`,
            background: `linear-gradient(180deg, ${C.elevated} 0%, ${C.bg} 100%)`,
            boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
            overflow: "hidden",
          }}
        >
          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 90% 40% at 50% 44%, rgba(229,184,58,0.22), transparent 75%)" }} />
          <div style={{ position: "absolute", top: 20, left: 20, padding: "4px 10px", borderRadius: 999, background: "rgba(0,0,0,0.5)", fontFamily: MONO, fontSize: 13, color: C.text2 }}>Short · 9:16</div>
          {CARDS.map((c, i) => (
            <div key={c.format} style={{ position: "absolute", inset: 0, opacity: i === 0 ? Math.max(cardOpacity(0, frame), wrapOpacity(frame)) : cardOpacity(i, frame) }}>
              <div style={{ position: "absolute", top: 70, left: 24, right: 24, fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.accent }}>
                {c.format}
              </div>
              <div
                style={{
                  position: "absolute",
                  left: 26,
                  right: 26,
                  top: "46%",
                  transform: "translateY(-50%)",
                  textAlign: "center",
                  fontFamily: DISPLAY,
                  fontWeight: 700,
                  fontSize: 30,
                  lineHeight: 1.16,
                  letterSpacing: "-0.02em",
                  color: C.text,
                  textShadow: "0 2px 12px rgba(0,0,0,0.6)",
                }}
              >
                {c.hook}
              </div>
              <div style={{ position: "absolute", bottom: 56, left: 22, right: 22 }}>
                <div style={{ padding: "10px 14px", borderRadius: 10, background: "rgba(0,0,0,0.6)", border: `1px solid ${C.border}` }}>
                  <div style={{ fontFamily: MONO, fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>Niche</div>
                  <div style={{ marginTop: 4, fontFamily: BODY, fontWeight: 600, fontSize: 16, color: C.text2 }}>{c.niche}</div>
                </div>
              </div>
            </div>
          ))}
          <div style={{ position: "absolute", left: 20, right: 20, bottom: 26, height: 4, borderRadius: 999, background: "rgba(255,255,255,0.12)" }}>
            <div style={{ height: "100%", width: `${progress * 100}%`, borderRadius: 999, background: C.accent }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type IdeasToolOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

function OgTitle({ eyebrow, title, accent, subtitle }: IdeasToolOgProps): React.ReactElement {
  const at = title.indexOf(accent);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 60, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
        {title.slice(0, at)}
        <span style={{ color: C.accent }}>{accent}</span>
        {title.slice(at + accent.length)}
      </div>
      <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 18, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
    </div>
  );
}

const PANEL: React.CSSProperties = {
  width: 480,
  borderRadius: 18,
  border: `1px solid ${C.borderStrong}`,
  background: "#08080C",
  boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
  overflow: "hidden",
};

/** 1200x630 OG card for the video ideas generator. Shows the tool's example set. */
export const VideoIdeasOg: React.FC<IdeasToolOgProps> = (props) => {
  const ideas = EXAMPLE_IDEAS.filter((i) => ["mistake", "versus", "fact"].includes(i.format));
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 500, display: "flex", alignItems: "center" }}>
        <OgTitle {...props} />
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={PANEL}>
          <div style={{ padding: "14px 22px", borderBottom: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>
            Ideas for: <span style={{ color: C.text2, fontWeight: 600 }}>{EXAMPLE_IDEA_TOPIC}</span>
          </div>
          {ideas.map((idea, i) => (
            <div key={idea.format} style={{ display: "flex", flexDirection: "column", gap: 10, padding: "16px 22px", borderTop: i ? `1px solid ${C.border}` : undefined }}>
              <div style={{ display: "flex" }}>
                <Chip>{FORMAT_BY_ID[idea.format].name}</Chip>
              </div>
              <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 20, lineHeight: 1.3, color: C.text }}>{idea.title}</div>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** 1200x630 OG card for the hashtag generator. Shows the example set per platform. */
export const HashtagOg: React.FC<IdeasToolOgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop />
    <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 500, display: "flex", alignItems: "center" }}>
      <OgTitle {...props} />
    </div>
    <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
      <div style={PANEL}>
        <div style={{ padding: "14px 22px", borderBottom: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>
          Hashtags for: <span style={{ color: C.text2, fontWeight: 600 }}>{EXAMPLE_HASHTAG_TOPIC}</span>
        </div>
        {HASHTAG_PLATFORMS.map((p, i) => {
          const set = buildPlatformSet(EXAMPLE_HASHTAGS, p.id);
          return (
            <div key={p.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: "16px 22px", borderTop: i ? `1px solid ${C.border}` : undefined }}>
              <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 16, color: C.text2 }}>{p.name}</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {set.tags.map((t, n) => (
                  <span
                    key={t}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 999,
                      border: `1px solid ${n < set.lead ? C.goldMuted : C.borderStrong}`,
                      background: n < set.lead ? C.goldWash : C.elevated,
                      fontFamily: MONO,
                      fontSize: 15,
                      color: C.text,
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </AbsoluteFill>
);
