// A vs B: two sides slide in, the points follow, "VS" in the middle.
import { interpolate } from "remotion";
import type { VersusProps, VersusSide } from "../../../lib/engine/templates";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";
import { Backdrop, useIn, useUnit, type TemplateFrame } from "./shared";

const Side: React.FC<{ side: VersusSide; from: -1 | 1; colors: TemplateFrame<VersusProps>["colors"]; accent: boolean }> = ({ side, from, colors, accent }) => {
  const { unit } = useUnit();
  const enter = useIn(4);
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22 * unit, padding: 36 * unit, borderRadius: 28 * unit, background: colors.panel, opacity: enter, transform: `translateX(${interpolate(enter, [0, 1], [from * 80 * unit, 0])}px)` }}>
      <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 58 * unit, color: accent ? colors.accent : colors.ink }}>{side.label}</div>
      {side.points.map((p, i) => (
        <Point key={i} text={p} delay={14 + i * 8} colors={colors} />
      ))}
    </div>
  );
};

const Point: React.FC<{ text: string; delay: number; colors: TemplateFrame<VersusProps>["colors"] }> = ({ text, delay, colors }) => {
  const { unit } = useUnit();
  const show = useIn(delay);
  return (
    <div style={{ display: "flex", gap: 14 * unit, alignItems: "baseline", opacity: show, fontFamily: BODY_FONT, fontWeight: 600, fontSize: 36 * unit, lineHeight: 1.25, color: colors.sub }}>
      <span style={{ width: 12 * unit, height: 12 * unit, borderRadius: 6 * unit, background: colors.accent, flex: "none", transform: `translateY(${-6 * unit}px)` }} />
      <span>{text}</span>
    </div>
  );
};

export const Versus: React.FC<TemplateFrame<VersusProps>> = ({ props, colors, durationFrames }) => {
  const { unit, portrait } = useUnit();
  const vs = useIn(10, 240);
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", padding: "0 6%", gap: 34 * unit }}>
        {props.title ? <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 62 * unit, textAlign: "center", color: colors.ink }}>{props.title}</div> : null}
        <div style={{ display: "flex", flexDirection: portrait ? "column" : "row", alignItems: "stretch", gap: 24 * unit, position: "relative" }}>
          <Side side={props.left} from={-1} colors={colors} accent={false} />
          <div style={{ alignSelf: "center", fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 64 * unit, color: colors.accent, transform: `scale(${vs})` }}>VS</div>
          <Side side={props.right} from={1} colors={colors} accent />
        </div>
      </div>
    </Backdrop>
  );
};
