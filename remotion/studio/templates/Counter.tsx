// Split-screen counter (sample v1): one or two panels, each number rising,
// a caption under them.
import { interpolate } from "remotion";
import { suffixText, type CounterPanel, type CounterProps } from "../../../lib/engine/templates";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";
import { Backdrop, formatNumber, useIn, useProgress, useUnit, type TemplateFrame } from "./shared";

const Panel: React.FC<{ panel: CounterPanel; delay: number; colors: TemplateFrame<CounterProps>["colors"]; accent: boolean; durationFrames: number }> = ({ panel, delay, colors, accent, durationFrames }) => {
  const { unit } = useUnit();
  const enter = useIn(delay);
  const count = useProgress(delay + 2, delay + Math.min(durationFrames * 0.5, 50));
  const decimals = Number.isInteger(panel.value) ? 0 : 1;
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 * unit, background: accent ? colors.panel : "transparent", borderBottom: `${4 * unit}px solid ${colors.accent}`, opacity: enter }}>
      <div style={{ fontFamily: BODY_FONT, fontWeight: 700, fontSize: 46 * unit, letterSpacing: 3 * unit, textTransform: "uppercase", color: colors.sub }}>{panel.label}</div>
      <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 190 * unit, lineHeight: 1, color: accent ? colors.accent : colors.ink, fontVariantNumeric: "tabular-nums", transform: `scale(${interpolate(enter, [0, 1], [0.9, 1])})` }}>
        {panel.prefix ?? ""}
        {formatNumber(panel.value * count, decimals)}
        {panel.suffix ? <span style={{ fontSize: 80 * unit, whiteSpace: "pre" }}>{suffixText(panel.suffix)}</span> : null}
      </div>
    </div>
  );
};

export const Counter: React.FC<TemplateFrame<CounterProps>> = ({ props, colors, durationFrames }) => {
  const { unit, portrait } = useUnit();
  const caption = useIn(Math.min(durationFrames * 0.5, 45));
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: portrait ? "column" : "row" }}>
          {props.panels.map((p, i) => (
            <Panel key={i} panel={p} delay={i * 12} colors={colors} accent={i === props.panels.length - 1} durationFrames={durationFrames} />
          ))}
        </div>
        {props.caption ? (
          <div style={{ padding: `${40 * unit}px 8%`, textAlign: "center", fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 56 * unit, color: colors.ink, opacity: caption }}>{props.caption}</div>
        ) : null}
      </div>
    </Backdrop>
  );
};
