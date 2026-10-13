// Cover loop for "TikTok vs Shorts vs Reels: Who Pays More" and the OG card
// for the TikTok money calculator. A video-length timer runs from 0:30 to
// 1:30 over three paycheck cards: Shorts pays at any length, TikTok unlocks at
// one minute and overtakes it, Reels stays at zero. The dollar figures are the
// post's first PayCompare example, computed with the calculators' own files.
// Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { blendedRpm, earnings, formatRpm, formatUsd, formatViews, type AudienceMix } from "../../lib/content/shorts-pay";
import { DEFAULT_QUALIFIED_PCT, SPLIT_PRESETS, normalizeSplit, programRpm, qualifiedViews, rewards, tiktokRpm, type AudienceSplit } from "../../lib/content/tiktok-pay";
import { BODY, C, DISPLAY } from "./theme";

export const PLATFORM_PAY_FPS = 30;
export const PLATFORM_PAY_FRAMES = 300; // 10s loop

const MONO = "JetBrains Mono, monospace";
const VIEWS = 1_000_000;
// Same audience as the post's first example, in each platform's own groups.
const SPLIT: AudienceSplit = { us: 50, europe: 20, eastAsia: 0, latam: 10, other: 20 };
const MIX: AudienceMix = { top: 75, europe: 5, latam: 10, southAsia: 10 };
const TIKTOK = rewards(qualifiedViews(VIEWS, 100, DEFAULT_QUALIFIED_PCT).qualified, tiktokRpm(SPLIT)).mid;
const SHORTS = earnings(VIEWS, blendedRpm(MIX)).mid;
const MAX = Math.max(TIKTOK, SHORTS);
const whole = (n: number): string => formatUsd(n).replace(/\.\d+$/, "");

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

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function PayRow({ name, program, amount, fill, lit, locked }: { name: string; program: string; amount: string; fill: number; lit: boolean; locked?: string }): React.ReactElement {
  return (
    <div
      style={{
        padding: "18px 22px",
        borderRadius: 14,
        border: `1px solid ${lit ? C.goldMuted : C.border}`,
        background: lit ? "rgba(229,184,58,0.06)" : C.surface,
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 22, color: C.text }}>{name}</span>
          <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, color: C.text3 }}>{program}</span>
        </div>
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 30, color: lit ? C.accent : locked ? C.text3 : C.text }}>{amount}</span>
      </div>
      <div style={{ position: "relative", marginTop: 12, height: 10, borderRadius: 999, background: "#08080C", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, width: `${fill * 100}%`, borderRadius: 999, background: lit ? C.accent : C.text3 }} />
      </div>
      {locked ? <div style={{ marginTop: 8, fontFamily: BODY, fontWeight: 500, fontSize: 15, color: C.text3 }}>{locked}</div> : null}
    </div>
  );
}

/** Blog cover loop, 1280x720. Frame 0 is a complete picture (timer at 0:30, cards filled);
 * only the timer and TikTok's card change, and they reset during a short fade. */
export const PlatformPayCover: React.FC = () => {
  const frame = useCurrentFrame();
  const seconds = interpolate(frame, [20, 200], [30, 90], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const unlockAt = interpolate(60, [30, 90], [20, 200]); // frame where the timer passes 1:00
  const tiktokProgress = interpolate(frame, [unlockAt, unlockAt + 45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const fade = interpolate(frame, [PLATFORM_PAY_FRAMES - 16, PLATFORM_PAY_FRAMES - 2], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const unlocked = seconds >= 60;
  const tiktokNow = TIKTOK * tiktokProgress;
  const tiktokLeads = unlocked && tiktokNow > SHORTS;

  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 470, display: "flex", alignItems: "center" }}>
        <Title eyebrow="Money · Short-form" title="TikTok vs Shorts vs Reels: who pays more?" accent="pays more" subtitle="One video, three paychecks. The answer turns on its length." size={58} />
      </div>
      <div style={{ position: "absolute", left: 640, right: 72, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
        {/* the timer: video length, with the one-minute line */}
        <div style={{ padding: "16px 22px", borderRadius: 14, border: `1px solid ${C.borderStrong}`, background: "#08080C" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontFamily: MONO, fontSize: 15, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>
            <span>Video length · {formatViews(VIEWS)} views</span>
            <span style={{ fontSize: 30, letterSpacing: 0, color: C.text, opacity: fade }}>{clock(seconds)}</span>
          </div>
          <div style={{ position: "relative", marginTop: 12, height: 8, borderRadius: 999, background: C.elevated }}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(seconds / 90) * 100 * fade}%`, borderRadius: 999, background: C.text2 }} />
            <div style={{ position: "absolute", left: `${(60 / 90) * 100}%`, top: -6, bottom: -6, width: 2, background: C.accent }} />
          </div>
          <div style={{ position: "relative", height: 20, marginTop: 6 }}>
            <span style={{ position: "absolute", left: `${(60 / 90) * 100}%`, transform: "translateX(-50%)", fontFamily: MONO, fontSize: 14, color: C.accent }}>1:00</span>
          </div>
        </div>
        <div style={{ opacity: fade, display: "flex", flexDirection: "column", gap: 14 }}>
          <PayRow name="TikTok" program="Creator Rewards" amount={whole(unlocked ? tiktokNow : 0)} fill={unlocked ? tiktokNow / MAX : 0} lit={tiktokLeads} locked={unlocked ? undefined : "Under 1 minute: not paid"} />
          <PayRow name="YouTube Shorts" program="Shorts feed ads" amount={whole(SHORTS)} fill={SHORTS / MAX} lit={!tiktokLeads} />
          <PayRow name="Instagram Reels" program="Invite-only bonuses" amount="$0" fill={0} lit={false} locked="No per-view pay" />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ── OG card for the TikTok money calculator ─────────────────────────── */

export type TikTokCalcOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card (render as a still): the calculator's statement for 1M views, US + Europe. */
export const TikTokCalcOg: React.FC<TikTokCalcOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const split = SPLIT_PRESETS[1].split;
  const funnel = qualifiedViews(VIEWS, 80, DEFAULT_QUALIFIED_PCT);
  const rpm = tiktokRpm(split);
  const total = rewards(funnel.qualified, rpm).mid;
  const rows = [
    { label: "Total views", value: formatViews(VIEWS) },
    { label: "On videos over 1 min", value: formatViews(funnel.longViews) },
    { label: "Qualified", value: formatViews(funnel.qualified) },
    { label: "From program countries", value: formatViews(funnel.qualified * (1 - normalizeSplit(split).other / 100)) },
    { label: "RPM, program countries", value: formatRpm(programRpm(split)), strong: true },
  ];
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 560, display: "flex", alignItems: "center" }}>
        <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={64} />
      </div>
      <div style={{ position: "absolute", right: 70, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 420, padding: 30, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 14, borderBottom: `2px dashed ${C.borderStrong}`, fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>
            <span>Creator Rewards</span>
            <span>Per month</span>
          </div>
          <div style={{ marginTop: 20, fontFamily: BODY, fontWeight: 500, fontSize: 18, color: C.text2 }}>You&apos;d likely earn</div>
          <div style={{ marginTop: 4, fontFamily: DISPLAY, fontWeight: 700, fontSize: 84, lineHeight: 1, letterSpacing: "-0.03em", color: C.accent }}>{whole(total)}</div>
          <div style={{ marginTop: 20, paddingTop: 14, borderTop: `2px dashed ${C.borderStrong}`, display: "flex", flexDirection: "column", gap: 9 }}>
            {rows.map((r) => (
              <div key={r.label} style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <span style={{ fontFamily: BODY, fontWeight: r.strong ? 600 : 500, fontSize: 17, color: r.strong ? C.text : C.text2, whiteSpace: "nowrap" }}>{r.label}</span>
                <span style={{ flex: 1, borderBottom: `2px dotted ${C.borderStrong}`, marginBottom: 5 }} />
                <span style={{ fontFamily: MONO, fontWeight: r.strong ? 700 : 500, fontSize: 17, color: C.text }}>{r.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
