// Assets for the November 29 set (render.sh nov-29). Nothing is generated:
// - RetentionOg: OG card for /tools/retention-calculator. The line, the
//   average percentage viewed and the leak come from the calculator's worked
//   example in lib/content/retention.ts, with the tool's own math.
// - RetentionCover: cover loop for "How to Increase Audience Retention". The
//   six retention-graph shapes from lib/content/retention.ts (CURVE_SHAPES)
//   are all on screen from frame 0 with the first one lit; the highlight
//   walks across them and hands back to the first, so the loop never blinks.
// Relative imports only (this bundle has no "@/" alias).
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import {
  CURVE_SHAPES,
  EXAMPLE,
  SEGMENT_FIXES,
  checkpointsFor,
  diagnose,
  formatDuration,
  formatPct,
  percentViewed,
  segmentsFor,
} from "../../lib/content/retention";
import { Backdrop as OgBackdrop, OgCopy, type Nov14OgProps } from "./Nov14Covers";
import { Backdrop, Eyebrow, Title } from "./Oct29Covers";
import { BODY, C, DISPLAY } from "./theme";

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = (x: number): number => x * x * (3 - 2 * x);

/** Highlight level of card `i` when one card at a time is lit for `step` frames, card 0 lit at frame 0 and again at the loop point. */
function walk(frame: number, count: number, step: number): (i: number) => number {
  const active = Math.floor(frame / step) % count;
  const t = frame - active * step;
  return (i: number): number => {
    if (i === 0 && active === count - 1) return ease(interpolate(t, [step - 10, step], [0, 1], CLAMP));
    if (i !== active) return 0;
    if (i === 0) return ease(interpolate(t, [step - 10, step], [1, 0], CLAMP));
    return ease(interpolate(t, [0, 10, step - 10, step], [0, 1, 1, 0], CLAMP));
  };
}

/** SVG path through evenly spaced % points (100% at the top). */
function shapePath(points: number[], w: number, h: number, top = 100): string {
  return points.map((v, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * w).toFixed(1)},${(h - (Math.min(v, top) / top) * h).toFixed(1)}`).join(" ");
}

/* ── Retention calculator OG ─────────────────────────────────────────── */

export const RetentionOg: React.FC<Nov14OgProps> = (props) => {
  const checkpoints = checkpointsFor(EXAMPLE.length, 30);
  const values = [...EXAMPLE.curve];
  const segments = segmentsFor(EXAMPLE.length, checkpoints, values);
  const leak = diagnose(segments).leak;
  const W = 520;
  const H = 230;
  const pts: [number, number][] = [[0, 100], ...checkpoints.map((c, i) => [c.at, values[i]] as [number, number])];
  const x = (t: number): number => (t / EXAMPLE.length) * W;
  const y = (v: number): number => H - (v / 100) * H;
  const d = pts.map(([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const li = leak ? segments.indexOf(leak) : -1;
  return (
    <AbsoluteFill>
      <OgBackdrop at="74% 50%" />
      <OgCopy {...props} width={470} />
      <div
        style={{
          position: "absolute",
          right: 56,
          top: 90,
          width: W + 56,
          padding: 28,
          borderRadius: 20,
          background: C.surface,
          border: `1px solid ${C.borderStrong}`,
          boxShadow: "0 24px 60px rgba(0,0,0,0.5)",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 15, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>
          <span>Audience retention</span>
          <span>{formatDuration(EXAMPLE.length)} video</span>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
          <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 72, lineHeight: 1, letterSpacing: "-0.03em", color: C.accent }}>{formatPct(percentViewed(EXAMPLE.avg, EXAMPLE.length))}</span>
          <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, color: C.text2 }}>average viewed</span>
        </div>
        <svg width={W} height={H + 8} viewBox={`0 -4 ${W} ${H + 8}`}>
          <line x1={0} x2={W} y1={y(50)} y2={y(50)} stroke={C.border} strokeDasharray="4 6" />
          <path d={`${d} L${W},${H} L0,${H} Z`} fill="rgba(229,184,58,0.10)" />
          <path d={d} fill="none" stroke={C.accent} strokeWidth={3} strokeLinejoin="round" />
          {li >= 0 ? <line x1={x(pts[li][0])} y1={y(pts[li][1])} x2={x(pts[li + 1][0])} y2={y(pts[li + 1][1])} stroke={C.text} strokeWidth={7} strokeLinecap="round" /> : null}
          {pts.map(([t, v], i) => (
            <circle key={i} cx={x(t)} cy={y(v)} r={5} fill={C.bg} stroke={C.text} strokeWidth={2} />
          ))}
        </svg>
        {leak ? (
          <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 19, color: C.text }}>
            Biggest leak: {SEGMENT_FIXES[leak.segment].name.toLowerCase()}, {formatDuration(leak.from)}–{formatDuration(leak.to)}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

/* ── Audience retention cover ────────────────────────────────────────── */

export const RETENTION_FPS = 30;
const RETENTION_STEP = 40;
export const RETENTION_FRAMES = RETENTION_STEP * CURVE_SHAPES.length;

export const RetentionCover: React.FC = () => {
  const level = walk(useCurrentFrame(), CURVE_SHAPES.length, RETENTION_STEP);
  const CW = 196;
  const CH = 92;
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 440, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>How-to · 2026</Eyebrow>
        <Title text="How to increase audience retention" accent="retention" size={58} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          Read the shape of the graph, find the second people leave, and fix that second.
        </div>
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, width: 680, display: "flex", flexWrap: "wrap", alignContent: "center", gap: 16 }}>
        {CURVE_SHAPES.map((s, i) => {
          const on = level(i);
          return (
            <div
              key={s.id}
              style={{
                width: 216,
                padding: "14px 10px 12px",
                borderRadius: 14,
                background: C.surface,
                border: `1px solid ${on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.4})` : C.border}`,
                boxShadow: on > 0.01 ? `0 0 ${36 * on}px rgba(229,184,58,${0.14 * on})` : "none",
                transform: `translateY(${-6 * on}px)`,
                display: "flex",
                flexDirection: "column",
                gap: 10,
              }}
            >
              <svg width={CW} height={CH} viewBox={`0 -4 ${CW} ${CH + 8}`}>
                <path d={`${shapePath(s.points, CW, CH)} L${CW},${CH} L0,${CH} Z`} fill={`rgba(229,184,58,${0.05 + on * 0.1})`} />
                <path d={shapePath(s.points, CW, CH)} fill="none" stroke={on > 0.5 ? C.accent : C.text2} strokeWidth={2.5} strokeLinejoin="round" />
              </svg>
              <span style={{ paddingLeft: 4, fontFamily: DISPLAY, fontWeight: 700, fontSize: 18, letterSpacing: "-0.01em", color: on > 0.5 ? C.text : C.text2 }}>{s.name}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
