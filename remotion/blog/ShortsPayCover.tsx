// Shorts-money graphics: the cover loop for "How much does YouTube pay for
// Shorts" and the 1200x630 OG cards for the post and the calculator. A
// payout statement: engaged views tick up, the dollars follow, then the
// region lines print. Numbers come from lib/content/shorts-pay.ts, the same
// file the calculator uses. Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { MIX_PRESETS, REGIONS, blendedRpm, formatRpm, formatUsd, normalizeMix } from "../../lib/content/shorts-pay";
import { BODY, C, DISPLAY } from "./theme";

export const SHORTS_PAY_FPS = 30;
export const SHORTS_PAY_FRAMES = 270; // 9s loop

const MONO = "JetBrains Mono, monospace";
const VIEWS = 1_000_000;
const MIX = MIX_PRESETS[1].mix;
const RPM = blendedRpm(MIX).mid;
const NORM = normalizeMix(MIX);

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

function Row({ label, value, opacity, strong }: { label: string; value: string; opacity: number; strong?: boolean }): React.ReactElement {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 10, opacity, transform: `translateY(${(1 - opacity) * 8}px)` }}>
      <span style={{ fontFamily: BODY, fontWeight: strong ? 600 : 500, fontSize: 17, color: strong ? C.text : C.text2, whiteSpace: "nowrap" }}>{label}</span>
      <span style={{ flex: 1, borderBottom: `2px dotted ${C.borderStrong}`, marginBottom: 5 }} />
      <span style={{ fontFamily: MONO, fontWeight: strong ? 700 : 500, fontSize: 17, color: C.text }}>{value}</span>
    </div>
  );
}

/** The statement card. `progress` 0→1 drives the counters, `rows` 0→1 prints the lines. */
function Statement({ progress, rows, fade = 1, width = 440 }: { progress: number; rows: number; fade?: number; width?: number }): React.ReactElement {
  const views = Math.round(VIEWS * progress);
  const lines: { label: string; value: string; strong?: boolean }[] = [
    ...REGIONS.slice(0, 3).map((r) => ({ label: r.label.replace(", Germany", ""), value: formatUsd(((VIEWS * NORM[r.id]) / 100 / 1000) * r.rpm.mid) })),
    { label: "Blended RPM", value: formatRpm(RPM), strong: true },
  ];
  return (
    <div
      style={{
        width,
        padding: 30,
        borderRadius: 18,
        border: `1px solid ${C.borderStrong}`,
        background: "#08080C",
        boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 14, borderBottom: `2px dashed ${C.borderStrong}`, fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>
        <span>Shorts feed ads</span>
        <span>Per month</span>
      </div>
      <div style={{ opacity: fade }}>
      <div style={{ marginTop: 22, fontFamily: MONO, fontSize: 18, color: C.text2 }}>{views.toLocaleString("en-US")} engaged views</div>
      <div style={{ marginTop: 6, fontFamily: DISPLAY, fontWeight: 700, fontSize: 88, lineHeight: 1, letterSpacing: "-0.03em", color: C.accent }}>
        {formatUsd(VIEWS / 1000 * RPM * progress).replace(/\.\d+$/, "")}
      </div>
      <div style={{ marginTop: 22, paddingTop: 14, borderTop: `2px dashed ${C.borderStrong}`, display: "flex", flexDirection: "column", gap: 10 }}>
        {lines.map((l, i) => (
          <Row key={l.label} label={l.label} value={l.value} strong={l.strong} opacity={interpolate(rows, [i / lines.length, (i + 1) / lines.length], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
        ))}
      </div>
      </div>
    </div>
  );
}

/** Blog cover loop, 1280x720. Title and card never leave the frame (frame 0 doubles as the
 * first paint); only the figures inside the card reset at the loop point. */
export const ShortsPayCover: React.FC = () => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [12, 120], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const rows = interpolate(frame, [120, 190], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fade = interpolate(frame, [SHORTS_PAY_FRAMES - 16, SHORTS_PAY_FRAMES - 2], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 560, display: "flex", alignItems: "center" }}>
        <Title eyebrow="Money · YouTube Shorts" title="How much YouTube pays for Shorts" accent="pays" subtitle="Per 1,000 views, per million, and why the range is so wide." size={68} />
      </div>
      <div style={{ position: "absolute", left: 740, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <Statement progress={progress} rows={rows} fade={fade} />
      </div>
    </AbsoluteFill>
  );
};

export type ShortsPayOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card (render as a still). */
export const ShortsPayOg: React.FC<ShortsPayOgProps> = ({ eyebrow, title, accent, subtitle }) => (
  <AbsoluteFill>
    <Backdrop />
    <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 580, display: "flex", alignItems: "center" }}>
      <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={64} />
    </div>
    <div style={{ position: "absolute", right: 70, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
      <Statement progress={1} rows={1} width={420} />
    </div>
  </AbsoluteFill>
);
