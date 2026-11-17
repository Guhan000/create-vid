// Motion graphics for the second 2026-11-17 set (render.sh nov-17b):
//  - ReframeCover: cover loop for "How to Convert Horizontal Video to
//    Vertical". A 16:9 shot with the 9:16 window a crop keeps; the window
//    pans across the frame and back (a sine, so frame 0 = the last frame:
//    centered), and the phone beside it shows what the window sees.
//  - YppCover: cover loop for "YouTube Monetization Requirements". The two
//    tiers' numbers are on screen from frame 0; a highlight walks from row to
//    row, so the loop never blinks. Numbers from lib/content.
//  - AspectRatioOg: OG card for the Aspect Ratio Calculator.
// Relative imports only (this bundle has no "@/" alias).
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { cropPlan, fitPlan, pct } from "../../lib/content/aspect-ratios";
import { THRESHOLDS } from "../../lib/content/shorts-pay";
import { YPP } from "../../lib/content/youtube-pay";
import { Backdrop, Eyebrow, Title } from "./Oct29Covers";
import { Backdrop as OgBackdrop, OgCopy, type Nov14OgProps } from "./Nov14Covers";
import { BODY, C, DISPLAY } from "./theme";

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = (x: number): number => x * x * (3 - 2 * x);
const n = (x: number): string => x.toLocaleString("en-US");

const HD = { w: 1920, h: 1080 };
const VERTICAL = { w: 1080, h: 1920 };
const CROP = cropPlan(HD, VERTICAL);
const FIT = fitPlan(HD, VERTICAL);
const WIN = CROP.crop.w / HD.w; // share of the frame's width the 9:16 window covers

/** Host in the middle, guest on the right, a lamp on the left: something to lose in every crop. */
function WideScene(): React.ReactElement {
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.elevated}, ${C.bg})` }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: "68%", height: 2, background: C.borderStrong }} />
      <div style={{ position: "absolute", left: "14%", top: "30%", width: "4%", height: "38%", borderRadius: 6, background: C.borderStrong }} />
      <div style={{ position: "absolute", left: "11.5%", top: "24%", width: "9%", height: "10%", borderRadius: "50% 50% 8px 8px", background: "rgba(229,184,58,0.35)" }} />
      <div style={{ position: "absolute", left: "50%", top: "22%", width: "6%", height: "20%", transform: "translateX(-50%)", borderRadius: "50%", background: C.accent }} />
      <div style={{ position: "absolute", left: "50%", top: "44%", width: "11%", height: "36%", transform: "translateX(-50%)", borderRadius: "999px 999px 0 0", background: "rgba(229,184,58,0.8)" }} />
      <div style={{ position: "absolute", left: "80%", top: "26%", width: "5.5%", height: "18%", transform: "translateX(-50%)", borderRadius: "50%", background: C.text2 }} />
      <div style={{ position: "absolute", left: "80%", top: "46%", width: "10%", height: "34%", transform: "translateX(-50%)", borderRadius: "999px 999px 0 0", background: C.text3 }} />
    </AbsoluteFill>
  );
}

/* ── Reframe cover ───────────────────────────────────────────────────── */

export const REFRAME_FPS = 30;
export const REFRAME_FRAMES = 240; // 8s loop

export const ReframeCover: React.FC = () => {
  const frame = useCurrentFrame();
  // Center → right → center → left → center.
  const center = (1 - WIN) / 2;
  const left = center + Math.sin((frame / REFRAME_FRAMES) * Math.PI * 2) * center * 0.92;
  const FRAME_W = 440;
  const FRAME_H = (FRAME_W * 9) / 16;
  const PHONE_H = 320;
  const PHONE_W = (PHONE_H * 9) / 16;
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 400, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>16:9 → 9:16 · Step by step</Eyebrow>
        <Title text="Horizontal video to vertical" accent="vertical" size={60} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          Crop, reframe, fit or stack, in CapCut, Premiere, Final Cut, Resolve and ffmpeg.
        </div>
      </div>
      <div style={{ position: "absolute", right: 70, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ position: "relative", width: FRAME_W, height: FRAME_H, borderRadius: 14, overflow: "hidden", border: `1px solid ${C.borderStrong}` }}>
            <WideScene />
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: left * FRAME_W,
                width: WIN * FRAME_W,
                border: `3px solid ${C.accent}`,
                boxShadow: "0 0 0 9999px rgba(6,6,10,0.62)",
              }}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 15, color: C.text3 }}>
            <span>1920 × 1080</span>
            <span style={{ color: C.accent }}>keeps {pct(CROP.kept)}</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
          <div style={{ position: "relative", width: PHONE_W, height: PHONE_H, borderRadius: 18, overflow: "hidden", border: `2px solid ${C.goldMuted}`, boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
            <div style={{ position: "absolute", top: 0, bottom: 0, width: PHONE_W / WIN, left: (-left / WIN) * PHONE_W }}>
              <WideScene />
            </div>
          </div>
          <span style={{ fontFamily: MONO, fontSize: 15, color: C.text3 }}>1080 × 1920</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── YPP cover ───────────────────────────────────────────────────────── */

export const YPP_FPS = 30;
const STEP = 60; // 2s per row

const ads2027 = THRESHOLDS.find((t) => t.id === "ads2027")!;
const ads = THRESHOLDS.find((t) => t.id === "ads")!;
const fan = THRESHOLDS.find((t) => t.id === "expanded")!;

const ROWS = [
  { tier: "Fan funding", value: `${n(YPP.fanSubs)} subs`, detail: `+ ${n(YPP.fanWatchHours)} hours or ${fan.views90d / 1_000_000}M Shorts views` },
  { tier: "Ad revenue", value: `${n(YPP.subs)} subs`, detail: `+ ${n(YPP.watchHours)} hours or ${ads.views90d / 1_000_000}M Shorts views` },
  { tier: "New from Feb 1, 2027", value: `${n(YPP.watchHours2027)} hours`, detail: `or ${ads2027.views90d / 1_000_000}M Shorts views, still ${n(YPP.subs)} subs` },
];

export const YPP_FRAMES = STEP * ROWS.length; // 6s loop

export const YppCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / STEP) % ROWS.length;
  const t = frame - active * STEP;
  const level = (i: number): number => (i === active ? ease(interpolate(t, [0, 12, STEP - 12, STEP], [0, 1, 1, 0], CLAMP)) : 0);
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 440, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>YouTube Partner Program · 2026–2027</Eyebrow>
        <Title text="YouTube monetization requirements" accent="monetization" size={60} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>Both tiers, what counts, how to apply, and the bar that doubles for new channels in February.</div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, width: 600, display: "flex", flexDirection: "column", justifyContent: "center", gap: 16 }}>
        {ROWS.map((r, i) => {
          const on = level(i);
          const gold = i === 2;
          return (
            <div
              key={r.tier}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                padding: "20px 26px",
                borderRadius: 18,
                background: C.surface,
                border: `1px solid ${on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.35})` : gold ? C.goldMuted : C.border}`,
                boxShadow: on > 0.01 ? `0 0 ${40 * on}px rgba(229,184,58,${0.12 * on})` : "none",
                transform: `translateX(${-10 * on}px)`,
              }}
            >
              <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: gold || on > 0.5 ? C.accent : C.text2 }}>{r.tier}</span>
              <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 40, letterSpacing: "-0.02em", color: C.text }}>{r.value}</span>
              <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 18, color: C.text2 }}>{r.detail}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ── Aspect ratio calculator OG ──────────────────────────────────────── */

export const AspectRatioOg: React.FC<Nov14OgProps> = (props) => {
  const FRAME_W = 340;
  const FRAME_H = (FRAME_W * 9) / 16;
  const PHONE_H = 270;
  const PHONE_W = (PHONE_H * 9) / 16;
  const center = (1 - WIN) / 2;
  return (
    <AbsoluteFill>
      <OgBackdrop at="74% 50%" />
      <OgCopy {...props} width={460} />
      <div style={{ position: "absolute", right: 60, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 26 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ position: "relative", width: FRAME_W, height: FRAME_H, borderRadius: 12, overflow: "hidden", border: `1px solid ${C.borderStrong}` }}>
            <WideScene />
            <div style={{ position: "absolute", top: 0, bottom: 0, left: center * FRAME_W, width: WIN * FRAME_W, border: `3px solid ${C.accent}`, boxShadow: "0 0 0 9999px rgba(6,6,10,0.62)" }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, fontFamily: MONO, fontSize: 15 }}>
            <span style={{ color: C.text2 }}>1920 × 1080 · 16:9</span>
            <span style={{ color: C.accent }}>Crop keeps {pct(CROP.kept)}</span>
            <span style={{ color: C.text3 }}>Fit fills {pct(FIT.screen)}</span>
          </div>
        </div>
        <div style={{ position: "relative", width: PHONE_W, height: PHONE_H, borderRadius: 16, overflow: "hidden", border: `2px solid ${C.goldMuted}`, boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <div style={{ position: "absolute", top: 0, bottom: 0, width: PHONE_W / WIN, left: (-center / WIN) * PHONE_W }}>
            <WideScene />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
