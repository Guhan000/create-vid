// Big number: counts up, then the label says what it means.
import { interpolate } from "remotion";
import { suffixText, type StatProps } from "../../../lib/engine/templates";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";
import { Backdrop, formatNumber, useIn, useProgress, useUnit, type TemplateFrame } from "./shared";

export const Stat: React.FC<TemplateFrame<StatProps>> = ({ props, colors, durationFrames }) => {
  const { unit } = useUnit();
  const count = useProgress(4, Math.min(durationFrames * 0.55, 54));
  const label = useIn(Math.min(durationFrames * 0.45, 40));
  const value = `${props.prefix ?? ""}${formatNumber(props.value * count, props.decimals ?? 0)}`;
  const long = value.length + (props.suffix?.length ?? 0) > 9;
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", padding: "0 8%", gap: 26 * unit }}>
        <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: (long ? 150 : 220) * unit, lineHeight: 1, color: colors.accent, fontVariantNumeric: "tabular-nums", textAlign: "center" }}>
          {value}
          {props.suffix ? <span style={{ fontSize: (long ? 70 : 96) * unit, whiteSpace: "pre" }}>{suffixText(props.suffix)}</span> : null}
        </div>
        <div style={{ fontFamily: BODY_FONT, fontWeight: 700, fontSize: 54 * unit, lineHeight: 1.2, color: colors.ink, textAlign: "center", opacity: label, transform: `translateY(${interpolate(label, [0, 1], [20 * unit, 0])}px)` }}>
          {props.label}
        </div>
      </div>
    </Backdrop>
  );
};
