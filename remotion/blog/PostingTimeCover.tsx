// Cover loop for "Best Time to Post on TikTok, Reels & Shorts", plus the OG
// card for the caption generator. A week-by-hour grid highlights each app's
// start slot in turn (from lib/content/posting-times.ts, so the cover can't
// disagree with the post). The grid itself carries no fake activity data:
// only the studies' overlap slots light up. Relative imports only.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { CAPTION_STYLE_BY_ID, EXAMPLE_CAPTIONS, EXAMPLE_CAPTION_TOPIC, splitAtPreview } from "../../lib/content/captions";
import { DAYS, POSTING_PLATFORMS } from "../../lib/content/posting-times";
import { BODY, C, DISPLAY } from "./theme";

export const POSTING_TIME_FPS = 30;
const SEGMENT = 96; // 3.2s per platform
const FADE = 14;
export const POSTING_TIME_FRAMES = SEGMENT * POSTING_PLATFORMS.length; // 9.6s loop

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const CELL_W = 19;
const CELL_H = 34;
const GAP = 3;
const HOUR_TICKS = [
  { hour: 0, label: "12a" },
  { hour: 6, label: "6a" },
  { hour: 12, label: "12p" },
  { hour: 18, label: "6p" },
];

/**
 * How lit platform i is at this frame (0..1). Each fades out fully before the
 * next fades in, and the last hands back to the first, so frame 0 and the loop
 * point match.
 */
function weight(i: number, frame: number): number {
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const half = FADE / 2;
  if (i === 0 && frame >= POSTING_TIME_FRAMES - half) {
    return interpolate(frame, [POSTING_TIME_FRAMES - half, POSTING_TIME_FRAMES], [0, 1], CLAMP);
  }
  if (frame < start - half || frame >= end) return 0;
  if (frame < start) return interpolate(frame, [start - half, start], [0, 1], CLAMP);
  return interpolate(frame, [end - FADE, end - half], [1, 0], CLAMP);
}

function Backdrop(): React.ReactElement {
  return (
    <>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 68% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 42% 58% at 72% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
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

export const PostingTimeCover: React.FC = () => {
  const frame = useCurrentFrame();
  const weights = POSTING_PLATFORMS.map((_, i) => weight(i, frame));

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* Title */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 420, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>2026 studies, compared</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, lineHeight: 1.02, letterSpacing: "-0.03em", color: C.text }}>
          Best time
          <br />
          to <span style={{ color: C.accent }}>post</span>
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          Where the big studies agree on TikTok, Reels and Shorts, in your audience&apos;s local time.
        </div>
      </div>

      {/* Week × hour grid */}
      <div style={{ position: "absolute", right: 84, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <div style={{ position: "relative", padding: "22px 24px 18px", borderRadius: 22, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          {/* Hour ticks */}
          <div style={{ position: "relative", marginLeft: 52, height: 22 }}>
            {HOUR_TICKS.map((t) => (
              <span key={t.hour} style={{ position: "absolute", left: t.hour * (CELL_W + GAP), fontFamily: MONO, fontSize: 13, color: C.text3 }}>
                {t.label}
              </span>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: GAP }}>
            {DAYS.map((d) => (
              <div key={d.id} style={{ display: "flex", alignItems: "center" }}>
                <span style={{ width: 52, fontFamily: MONO, fontSize: 14, fontWeight: 700, color: C.text3 }}>{d.short}</span>
                <div style={{ display: "flex", gap: GAP }}>
                  {Array.from({ length: 24 }, (_, h) => {
                    const lit = POSTING_PLATFORMS.reduce((max, p, i) => (p.start.day === d.id && h >= p.start.from && h < p.start.to ? Math.max(max, weights[i]) : max), 0);
                    return (
                      <div
                        key={h}
                        style={{
                          width: CELL_W,
                          height: CELL_H,
                          borderRadius: 4,
                          background: lit ? `rgba(229,184,58,${0.12 + lit * 0.78})` : C.elevated,
                          border: `1px solid ${lit ? `rgba(229,184,58,${0.3 + lit * 0.5})` : C.border}`,
                          boxShadow: lit ? `0 0 ${18 * lit}px rgba(229,184,58,${0.35 * lit})` : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Platform label, one per segment */}
        <div style={{ position: "relative", height: 86 }}>
          {POSTING_PLATFORMS.map((p, i) => (
            <div
              key={p.id}
              style={{
                position: "absolute",
                inset: 0,
                opacity: weights[i],
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "0 22px",
                borderRadius: 16,
                border: `1px solid ${C.goldMuted}`,
                background: "rgba(229,184,58,0.07)",
              }}
            >
              <span style={{ fontFamily: MONO, fontSize: 14, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: C.accent, width: 170 }}>{p.name}</span>
              <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 30, letterSpacing: "-0.02em", color: C.text }}>{p.start.label}</span>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type CaptionOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the caption generator. Shows the example set with the "more" cut-off. */
export const CaptionOg: React.FC<CaptionOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const at = title.indexOf(accent);
  const captions = EXAMPLE_CAPTIONS.filter((c) => ["context", "question", "short"].includes(c.style));
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 500, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 60, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
          {title.slice(0, at)}
          <span style={{ color: C.accent }}>{accent}</span>
          {title.slice(at + accent.length)}
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 18, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 480, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
          <div style={{ padding: "14px 22px", borderBottom: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>
            Captions for: <span style={{ color: C.text2, fontWeight: 600 }}>{EXAMPLE_CAPTION_TOPIC}</span>
          </div>
          {captions.map((c, i) => {
            const { shown, hidden } = splitAtPreview(c.text, "tiktok");
            return (
              <div key={c.style} style={{ display: "flex", flexDirection: "column", gap: 10, padding: "16px 22px", borderTop: i ? `1px solid ${C.border}` : undefined }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ padding: "4px 12px", borderRadius: 999, border: `1px solid ${C.borderStrong}`, background: C.elevated, fontFamily: BODY, fontWeight: 600, fontSize: 15, color: C.text2 }}>
                    {CAPTION_STYLE_BY_ID[c.style].name}
                  </span>
                  <span style={{ fontFamily: MONO, fontSize: 14, color: C.text3 }}>{c.text.length}/2,200</span>
                </div>
                <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 18, lineHeight: 1.4, color: C.text }}>
                  {shown}
                  {hidden ? (
                    <>
                      <span style={{ margin: "0 6px", padding: "1px 6px", borderRadius: 4, border: `1px solid ${C.borderStrong}`, fontFamily: MONO, fontSize: 13, color: C.text3 }}>more</span>
                      <span style={{ color: C.text3 }}>{hidden}</span>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
