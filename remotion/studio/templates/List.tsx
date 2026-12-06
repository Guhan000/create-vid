// List / top N: items arrive one by one; a countdown numbers them N → 1.
import { interpolate } from "remotion";
import type { ListProps } from "../../../lib/engine/templates";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";
import { AccentBar, Backdrop, useIn, useUnit, type TemplateFrame } from "./shared";

const Item: React.FC<{ n: number; text: string; delay: number; colors: TemplateFrame<ListProps>["colors"]; size: number }> = ({ n, text, delay, colors, size }) => {
  const { unit } = useUnit();
  const enter = useIn(delay);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 28 * unit, opacity: enter, transform: `translateX(${interpolate(enter, [0, 1], [-50 * unit, 0])}px)` }}>
      <div style={{ flex: "none", width: 84 * unit, height: 84 * unit, borderRadius: 42 * unit, background: colors.accent, color: colors.accentInk, display: "grid", placeItems: "center", fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 44 * unit }}>{n}</div>
      <div style={{ fontFamily: BODY_FONT, fontWeight: 700, fontSize: size * unit, lineHeight: 1.18, color: colors.ink }}>{text}</div>
    </div>
  );
};

export const List: React.FC<TemplateFrame<ListProps>> = ({ props, colors, durationFrames }) => {
  const { unit } = useUnit();
  const title = useIn(0);
  const n = props.items.length;
  // Items arrive over the first 60% of the card.
  const every = Math.max(6, Math.floor((durationFrames * 0.6) / n));
  const size = n > 5 ? 46 : 54;
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", padding: "0 9%", gap: 34 * unit }}>
        {props.title ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 * unit, marginBottom: 16 * unit, opacity: title }}>
            <AccentBar colors={colors} />
            <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 70 * unit, lineHeight: 1.08, color: colors.ink }}>{props.title}</div>
          </div>
        ) : null}
        {props.items.map((text, i) => (
          <Item key={i} n={props.countdown ? n - i : i + 1} text={text} delay={8 + i * every} colors={colors} size={size} />
        ))}
      </div>
    </Backdrop>
  );
};
