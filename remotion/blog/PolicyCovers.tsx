// Graphics for the 2026-10-11 pages: the cover loop for "Does YouTube monetize
// AI videos?" and the 1200x630 OG cards for the Shorts title generator and the
// fake text message generator. Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { ChatScreen, SCREEN_HEIGHT, SCREEN_WIDTH } from "../../app/components/tools/fake-text/ChatScreen";
import { DEFAULT_CHAT } from "../../app/components/tools/fake-text/presets";
import { POLICY_SECTIONS } from "../../lib/content/ai-monetization";
import { EXAMPLE_TITLES, EXAMPLE_TITLE_TOPIC, STYLE_BY_ID } from "../../lib/content/titles";
import { BODY, C, DISPLAY } from "./theme";

export const POLICY_FPS = 30;
const MONO = "JetBrains Mono, monospace";
const PASS = "#5FE27A";
const FAIL = "#FF8A84";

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

/* ── AI monetization cover ───────────────────────────────────────────── */

type Channel = { name: string; titles: string[]; varied: boolean; fails: number[]; verdict: string };

const CHANNELS: Channel[] = [
  {
    name: "Channel B · six ideas",
    titles: ["Older than trees", "Eyes that can't move", "What a bee sees", "Not at the moon", "Crows remember", "Bats can see"],
    varied: true,
    fails: [],
    verdict: "Can earn",
  },
  {
    name: "Channel A · one template",
    titles: ["5 shark facts", "5 owl facts", "5 bee facts", "5 wolf facts", "5 crow facts", "5 bat facts"],
    varied: false,
    fails: [0],
    verdict: "Won't earn",
  },
];

const TILE_TONES = ["#1b2b4d", "#2e1c4a", "#3d2712", "#123a33", "#1b2b4d", "#2e1c4a"];
const SEG = 180; // frames per channel
const HOLD = 20; // complete result stays up before the swap
const SWAP = 16;
const TICK = 18; // frames between rule checks
const TICKS_START = HOLD + SWAP;
const VERDICT_AT = TICKS_START + TICK * POLICY_SECTIONS.length;
export const POLICY_COVER_FRAMES = SEG * CHANNELS.length; // 12s loop

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

function Tiles({ channel, opacity }: { channel: Channel; opacity: number }): React.ReactElement {
  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8, opacity }}>
      {channel.titles.map((t, i) => (
        <div key={t} style={{ display: "flex", flexDirection: "column", borderRadius: 8, overflow: "hidden", border: `1px solid ${C.border}`, background: "#08080C" }}>
          <div style={{ flex: 1, background: channel.varied ? `linear-gradient(165deg, ${TILE_TONES[i]}, #08080C)` : C.elevated }} />
          <div style={{ padding: "5px 6px", fontFamily: BODY, fontWeight: 600, fontSize: 11, lineHeight: 1.2, color: C.text }}>{t}</div>
        </div>
      ))}
    </div>
  );
}

function Mark({ pass, scale }: { pass: boolean; scale: number }): React.ReactElement {
  const color = pass ? PASS : FAIL;
  return (
    <span
      style={{
        width: 26,
        height: 26,
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: `1.5px solid ${color}`,
        background: pass ? "rgba(95,226,122,0.12)" : "rgba(255,138,132,0.12)",
        transform: `scale(${scale})`,
        opacity: scale,
      }}
    >
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
        {pass ? (
          <path d="M2 6.5 4.8 9 10 3" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M3 3l6 6M9 3l-6 6" stroke={color} strokeWidth="2" strokeLinecap="round" />
        )}
      </svg>
    </span>
  );
}

/** Blog cover loop, 1280x720. Frame 0 shows Channel B fully reviewed; each segment swaps to the other
 * channel, checks the four rules one by one and lands on a verdict, ending where the next one starts. */
export const AiPolicyCover: React.FC = () => {
  const frame = useCurrentFrame();
  const seg = Math.floor(frame / SEG);
  const local = frame - seg * SEG;
  const from = CHANNELS[seg % CHANNELS.length];
  const to = CHANNELS[(seg + 1) % CHANNELS.length];
  const swap = interpolate(local, [HOLD, HOLD + SWAP], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const shown = swap < 0.5 ? from : to;
  // Before the swap the outgoing channel's full result stays up; after it, the rules tick in.
  const reviewing = local >= HOLD + SWAP / 2;
  const verdictIn = reviewing ? interpolate(local, [VERDICT_AT, VERDICT_AT + 10], [0, 1], clamp) : 1 - interpolate(local, [HOLD, HOLD + SWAP / 2], [0, 1], clamp);

  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 500, display: "flex", alignItems: "center" }}>
        <Title
          eyebrow="Money · YouTube policy"
          title="Does YouTube monetize AI videos?"
          accent="AI videos"
          subtitle="The four rules, 11 setups rated, and what to fix before you apply."
          size={64}
        />
      </div>
      <div style={{ position: "absolute", left: 650, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 540, padding: 28, borderRadius: 20, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              paddingBottom: 12,
              borderBottom: `2px dashed ${C.borderStrong}`,
              fontFamily: MONO,
              fontSize: 13,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: C.text3,
            }}
          >
            <span>Channel review</span>
            <span>Last 6 uploads</span>
          </div>
          <div style={{ marginTop: 16, fontFamily: BODY, fontWeight: 600, fontSize: 16, color: C.text2 }}>{shown.name}</div>
          <div style={{ position: "relative", height: 132, marginTop: 10 }}>
            <Tiles channel={from} opacity={1 - swap} />
            <Tiles channel={to} opacity={swap} />
          </div>
          <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 10 }}>
            {POLICY_SECTIONS.map((p, i) => {
              const at = TICKS_START + i * TICK;
              const s = reviewing ? interpolate(local, [at, at + 8], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.6)) }) : 1 - interpolate(local, [HOLD, HOLD + SWAP / 2], [0, 1], clamp);
              const pass = !shown.fails.includes(i);
              return (
                <div key={p.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                  <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 17, color: C.text }}>{p.name}</span>
                  <Mark pass={pass} scale={Math.max(0, s)} />
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 20, display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
            <span style={{ fontFamily: MONO, fontSize: 13, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>Verdict</span>
            <span
              style={{
                padding: "6px 14px",
                borderRadius: 999,
                fontFamily: BODY,
                fontWeight: 700,
                fontSize: 16,
                color: shown.fails.length ? FAIL : PASS,
                border: `1px solid ${shown.fails.length ? "rgba(255,138,132,0.4)" : "rgba(95,226,122,0.4)"}`,
                background: shown.fails.length ? "rgba(255,138,132,0.1)" : "rgba(95,226,122,0.1)",
                opacity: verdictIn,
              }}
            >
              {shown.verdict}
            </span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── Tool OG cards ───────────────────────────────────────────────────── */

export type ToolOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the Shorts title generator. Shows the tool's example set. */
export const TitlesOg: React.FC<ToolOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const titles = EXAMPLE_TITLES.filter((t) => ["question", "number", "punchy"].includes(t.style));
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 500, display: "flex", alignItems: "center" }}>
        <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={60} />
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 480, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
          <div style={{ padding: "14px 22px", borderBottom: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>
            Titles for: <span style={{ color: C.text2, fontWeight: 600 }}>{EXAMPLE_TITLE_TOPIC}</span>
          </div>
          {titles.map((t, i) => (
            <div key={t.style} style={{ display: "flex", flexDirection: "column", gap: 10, padding: "18px 22px", borderTop: i ? `1px solid ${C.border}` : undefined }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Chip>{STYLE_BY_ID[t.style].name}</Chip>
                <span style={{ fontFamily: MONO, fontSize: 14, color: C.text3 }}>{t.title.length}/100</span>
              </div>
              <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 21, lineHeight: 1.3, color: C.text }}>{t.title}</div>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** 1200x630 OG card for the fake text message generator. Shows the default chat on a phone screen. */
export const FakeTextOg: React.FC<ToolOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const scale = 0.84;
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 560, display: "flex", alignItems: "center" }}>
        <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={60} />
      </div>
      <div style={{ position: "absolute", right: 110, top: 46, width: SCREEN_WIDTH * scale, height: SCREEN_HEIGHT * scale }}>
        <div
          style={{
            width: SCREEN_WIDTH,
            height: SCREEN_HEIGHT,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            borderRadius: 34,
            overflow: "hidden",
            border: `6px solid #1A1A20`,
            boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
          }}
        >
          <ChatScreen data={{ ...DEFAULT_CHAT, theme: "dark" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
