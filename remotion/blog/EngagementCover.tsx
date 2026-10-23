// Cover loop for "What Is a Good Engagement Rate?", plus the OG card for the
// engagement rate calculator. The cover divides the post's worked example (one
// TikTok, 1,000 interactions) by views, reach and followers in turn; every
// number comes from lib/content/engagement-rates.ts, so the cover can't
// disagree with the post. Relative imports only.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import {
  ENGAGEMENT_STUDIES,
  EXAMPLE,
  benchmarksFor,
  engagementRate,
  formatPublished,
  formatRate,
  sumCounts,
} from "../../lib/content/engagement-rates";
import { BODY, C, DISPLAY } from "./theme";

export const ENGAGEMENT_FPS = 30;
const SEGMENT = 96; // 3.2s per denominator
const FADE = 14;

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const TOTAL = sumCounts(EXAMPLE.counts);

const SPLITS = [
  { label: "By views", value: EXAMPLE.views, noun: "views" },
  { label: "By reach", value: EXAMPLE.reach, noun: "people reached" },
  { label: "By followers", value: EXAMPLE.followers, noun: "followers" },
];
export const ENGAGEMENT_FRAMES = SEGMENT * SPLITS.length; // 9.6s loop

/**
 * How visible split i is at this frame (0..1). Each fades out fully before
 * the next fades in, and the last hands back to the first, so frame 0 and the
 * loop point match.
 */
function weight(i: number, frame: number): number {
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const half = FADE / 2;
  if (i === 0 && frame >= ENGAGEMENT_FRAMES - half) {
    return interpolate(frame, [ENGAGEMENT_FRAMES - half, ENGAGEMENT_FRAMES], [0, 1], CLAMP);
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

/** Stacked layers that cross-fade in place. */
function Swap({ items, weights, style }: { items: React.ReactNode[]; weights: number[]; style?: React.CSSProperties }): React.ReactElement {
  return (
    <div style={{ position: "relative", ...style }}>
      {items.map((node, i) => (
        <div key={i} style={{ position: "absolute", inset: 0, opacity: weights[i], display: "flex", alignItems: "center", justifyContent: "center" }}>
          {node}
        </div>
      ))}
    </div>
  );
}

export const EngagementCover: React.FC = () => {
  const frame = useCurrentFrame();
  const weights = SPLITS.map((_, i) => weight(i, frame));

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* Title */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 440, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>2026 benchmarks</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 62, lineHeight: 1.02, letterSpacing: "-0.03em", color: C.text }}>
          What&apos;s a good
          <br />
          <span style={{ color: C.accent }}>engagement</span> rate?
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          The same video, divided three ways. Check what a benchmark divided by before you compare.
        </div>
      </div>

      {/* The fraction */}
      <div style={{ position: "absolute", right: 96, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 }}>
        <div
          style={{
            width: 560,
            padding: "34px 40px 30px",
            borderRadius: 22,
            border: `1px solid ${C.borderStrong}`,
            background: "#08080C",
            boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
          }}
        >
          <span style={{ fontFamily: MONO, fontSize: 15, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>One TikTok</span>
          <span style={{ fontFamily: MONO, fontSize: 40, fontWeight: 700, color: C.text }}>{TOTAL.toLocaleString("en-US")} interactions</span>
          <span style={{ width: "100%", height: 2, background: C.borderStrong }} />
          <Swap
            weights={weights}
            style={{ width: "100%", height: 52 }}
            items={SPLITS.map((s) => (
              <span key={s.label} style={{ fontFamily: MONO, fontSize: 40, fontWeight: 700, color: C.text2 }}>
                {s.value.toLocaleString("en-US")} {s.noun}
              </span>
            ))}
          />
          <Swap
            weights={weights}
            style={{ width: "100%", height: 128, marginTop: 6 }}
            items={SPLITS.map((s) => (
              <span key={s.label} style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 120, lineHeight: 1, letterSpacing: "-0.04em", color: C.accent }}>
                {formatRate(engagementRate(TOTAL, s.value))}
              </span>
            ))}
          />
        </div>

        {/* Which denominator is showing */}
        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          {SPLITS.map((s, i) => (
            <span
              key={s.label}
              style={{
                padding: "10px 18px",
                borderRadius: 999,
                border: `1px solid ${weights[i] > 0.5 ? C.goldMuted : C.border}`,
                background: `rgba(229,184,58,${0.12 * weights[i]})`,
                fontFamily: BODY,
                fontWeight: 600,
                fontSize: 19,
                color: weights[i] > 0.5 ? C.text : C.text3,
              }}
            >
              {s.label}
            </span>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type EngagementOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the calculator: the example by views, compared like for like with the two TikTok studies. */
export const EngagementOg: React.FC<EngagementOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const at = title.indexOf(accent);
  const rows = benchmarksFor("tiktok", "views").map((b) => {
    const yours = engagementRate(sumCounts(EXAMPLE.counts, b.counts), EXAMPLE.views) ?? 0;
    return { id: b.id, name: ENGAGEMENT_STUDIES[b.study].name, published: formatPublished(b), value: b.value, yours };
  });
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
          <div style={{ display: "flex", justifyContent: "space-between", padding: "14px 22px", borderBottom: `1px dashed ${C.borderStrong}`, fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>
            <span>TikTok · engagement rate</span>
            <span>one video</span>
          </div>
          <div style={{ padding: "18px 22px 6px" }}>
            <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 17, color: C.text2 }}>By views</div>
            <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 76, lineHeight: 1, letterSpacing: "-0.03em", color: C.accent }}>{formatRate(engagementRate(TOTAL, EXAMPLE.views))}</div>
          </div>
          {rows.map((r) => {
            const scale = Math.max(r.yours, r.value) * 1.15;
            return (
              <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: 8, padding: "14px 22px", borderTop: `1px solid ${C.border}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontFamily: BODY, fontSize: 17 }}>
                  <span style={{ fontWeight: 600, color: C.text }}>{r.name}</span>
                  <span style={{ fontFamily: MONO, color: C.text2 }}>{r.published}</span>
                </div>
                <div style={{ position: "relative", height: 10, borderRadius: 999, background: C.elevated }}>
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(r.yours / scale) * 100}%`, borderRadius: 999, background: C.accent }} />
                  <div style={{ position: "absolute", top: -4, bottom: -4, width: 3, borderRadius: 2, left: `${(r.value / scale) * 100}%`, background: C.text }} />
                </div>
                <div style={{ fontFamily: BODY, fontSize: 15, color: C.text3 }}>
                  Yours on the same count: <span style={{ fontFamily: MONO, color: C.text }}>{formatRate(r.yours)}</span> · {(r.yours / r.value).toFixed(2)}×
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
