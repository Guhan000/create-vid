// Quote card: big quote marks, the line, who said it.
import { interpolate } from "remotion";
import type { QuoteProps } from "../../../lib/engine/templates";
import { BODY_FONT, DISPLAY_FONT } from "../fonts";
import { Backdrop, useIn, useUnit, type TemplateFrame } from "./shared";

export const Quote: React.FC<TemplateFrame<QuoteProps>> = ({ props, colors, durationFrames }) => {
  const { unit } = useUnit();
  const mark = useIn(0, 220);
  const text = useIn(6);
  const author = useIn(18);
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", padding: "0 10%", gap: 18 * unit }}>
        <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: 220 * unit, lineHeight: 0.8, color: colors.accent, transform: `scale(${mark})`, transformOrigin: "left bottom", height: 130 * unit }}>“</div>
        <div style={{ fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: (props.text.length > 110 ? 58 : 76) * unit, lineHeight: 1.18, color: colors.ink, opacity: text, transform: `translateY(${interpolate(text, [0, 1], [24 * unit, 0])}px)` }}>
          {props.text}
        </div>
        {props.author ? (
          <div style={{ fontFamily: BODY_FONT, fontWeight: 700, fontSize: 40 * unit, color: colors.sub, marginTop: 20 * unit, opacity: author }}>
            {"— "}
            {props.author}
          </div>
        ) : null}
      </div>
    </Backdrop>
  );
};
