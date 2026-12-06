// Title card: a short title, chapter or time jump.
import { interpolate } from "remotion";
import type { TitleProps } from "../../../lib/engine/templates";
import { DISPLAY_FONT, BODY_FONT } from "../fonts";
import { AccentBar, Backdrop, useIn, useUnit, type TemplateFrame } from "./shared";

export const Title: React.FC<TemplateFrame<TitleProps>> = ({ props, colors, durationFrames }) => {
  const { unit } = useUnit();
  const enter = useIn(4);
  const kicker = useIn(0);
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", padding: "0 10%", gap: 30 * unit }}>
        {props.kicker ? (
          <div style={{ fontFamily: BODY_FONT, fontWeight: 700, fontSize: 34 * unit, letterSpacing: 6 * unit, textTransform: "uppercase", color: colors.accent, opacity: kicker }}>{props.kicker}</div>
        ) : (
          <AccentBar colors={colors} />
        )}
        <div
          style={{
            fontFamily: DISPLAY_FONT,
            fontWeight: 700,
            fontSize: (props.text.length > 36 ? 76 : 104) * unit,
            lineHeight: 1.06,
            textAlign: "center",
            color: colors.ink,
            opacity: enter,
            transform: `translateY(${interpolate(enter, [0, 1], [30 * unit, 0])}px)`,
          }}
        >
          {props.text}
        </div>
      </div>
    </Backdrop>
  );
};
