// Timeline / steps: a line draws down, each step lights up in turn.
import { interpolate } from "remotion";
import type { TimelineProps } from "../../../lib/engine/templates";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";
import { AccentBar, Backdrop, useIn, useProgress, useUnit, type TemplateFrame } from "./shared";

const Step: React.FC<{ label: string; text: string; delay: number; colors: TemplateFrame<TimelineProps>["colors"] }> = ({ label, text, delay, colors }) => {
  const { unit } = useUnit();
  const show = useIn(delay);
  return (
    <div style={{ display: "flex", gap: 34 * unit, alignItems: "flex-start", opacity: interpolate(show, [0, 1], [0.15, 1]) }}>
      <div style={{ flex: "none", width: 36 * unit, height: 36 * unit, borderRadius: 18 * unit, marginTop: 8 * unit, background: colors.accent, transform: `scale(${show})`, boxShadow: `0 0 0 ${10 * unit}px ${colors.bg2}` }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 6 * unit, transform: `translateX(${interpolate(show, [0, 1], [30 * unit, 0])}px)` }}>
        <div style={{ fontFamily: BODY_FONT, fontWeight: 700, fontSize: 34 * unit, letterSpacing: 2 * unit, textTransform: "uppercase", color: colors.accent }}>{label}</div>
        <div style={{ fontFamily: BODY_FONT, fontWeight: 700, fontSize: 48 * unit, lineHeight: 1.2, color: colors.ink }}>{text}</div>
      </div>
    </div>
  );
};

export const Timeline: React.FC<TemplateFrame<TimelineProps>> = ({ props, colors, durationFrames }) => {
  const { unit } = useUnit();
  const n = props.steps.length;
  const every = Math.max(8, Math.floor((durationFrames * 0.6) / n));
  const line = useProgress(6, 6 + every * n);
  const title = useIn(0);
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", padding: "0 9%", gap: 40 * unit }}>
        {props.title ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 * unit, opacity: title }}>
            <AccentBar colors={colors} />
            <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 66 * unit, lineHeight: 1.1, color: colors.ink }}>{props.title}</div>
          </div>
        ) : null}
        <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 54 * unit }}>
          <div style={{ position: "absolute", left: 16 * unit, top: 20 * unit, width: 4 * unit, height: `calc(${line * 100}% - ${40 * unit}px)`, background: colors.line }} />
          {props.steps.map((s, i) => (
            <Step key={i} label={s.label} text={s.text} delay={8 + i * every} colors={colors} />
          ))}
        </div>
      </div>
    </Backdrop>
  );
};
