// Bar chart: 2-6 bars grow to their values, the biggest in the accent color.
import type { BarChartProps } from "../../../lib/engine/templates";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";
import { AccentBar, Backdrop, formatNumber, useIn, useProgress, useUnit, type TemplateFrame } from "./shared";

const Bar: React.FC<{ label: string; value: number; max: number; unitText?: string; delay: number; top: boolean; colors: TemplateFrame<BarChartProps>["colors"] }> = ({ label, value, max, unitText, delay, top, colors }) => {
  const { unit } = useUnit();
  const grow = useProgress(delay, delay + 26);
  const decimals = Number.isInteger(value) ? 0 : 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 * unit }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: BODY_FONT, fontWeight: 700, fontSize: 40 * unit, color: colors.ink }}>
        <span>{label}</span>
        <span style={{ fontVariantNumeric: "tabular-nums", color: top ? colors.accent : colors.sub }}>
          {formatNumber(value * grow, decimals)}
          {unitText ?? ""}
        </span>
      </div>
      <div style={{ height: 46 * unit, borderRadius: 12 * unit, background: colors.panel, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${(max > 0 ? value / max : 0) * 100 * grow}%`, borderRadius: 12 * unit, background: top ? colors.accent : colors.sub }} />
      </div>
    </div>
  );
};

export const BarChart: React.FC<TemplateFrame<BarChartProps>> = ({ props, colors, durationFrames }) => {
  const { unit } = useUnit();
  const title = useIn(0);
  const max = Math.max(...props.bars.map((b) => b.value));
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", padding: "0 9%", gap: 36 * unit }}>
        {props.title ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 * unit, opacity: title, marginBottom: 10 * unit }}>
            <AccentBar colors={colors} />
            <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 64 * unit, lineHeight: 1.1, color: colors.ink }}>{props.title}</div>
          </div>
        ) : null}
        {props.bars.map((b, i) => (
          <Bar key={i} label={b.label} value={b.value} max={max} unitText={props.unit} delay={8 + i * 6} top={b.value === max} colors={colors} />
        ))}
      </div>
    </Backdrop>
  );
};
