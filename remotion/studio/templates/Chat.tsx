// Phone chat as a full clip: a handset with the contact's name, messages
// arriving one by one (theirs left, mine right).
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ChatProps } from "../../../lib/engine/templates";
import { BODY_FONT } from "../fonts";
import { Backdrop, useIn, useUnit, type TemplateFrame } from "./shared";

export const Chat: React.FC<TemplateFrame<ChatProps>> = ({ props, colors, durationFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { unit, width } = useUnit();
  const enter = useIn(0);
  const msgs = props.messages;
  const every = msgs.length > 1 ? Math.max(8, Math.floor((durationFrames * 0.65) / msgs.length)) : 0;
  const phoneW = Math.min(width * 0.78, 820 * unit);
  return (
    <Backdrop colors={colors} durationFrames={durationFrames}>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100%" }}>
        <div
          style={{
            width: phoneW,
            minHeight: phoneW * 1.5,
            background: colors.bg2,
            border: `${12 * unit}px solid ${colors.panel}`,
            borderRadius: 64 * unit,
            boxShadow: `0 ${30 * unit}px ${90 * unit}px rgba(0,0,0,0.45)`,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            transform: `translateY(${interpolate(enter, [0, 1], [80 * unit, 0])}px)`,
            opacity: enter,
            fontFamily: BODY_FONT,
          }}
        >
          <div style={{ padding: `${46 * unit}px ${30 * unit}px ${22 * unit}px`, textAlign: "center", borderBottom: `${2 * unit}px solid ${colors.line}`, color: colors.ink, fontWeight: 700, fontSize: 38 * unit }}>{props.name ?? "Messages"}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 * unit, padding: 28 * unit }}>
            {msgs.map((m, i) => {
              const at = 8 + i * every;
              if (frame < at) return null;
              const show = spring({ frame: frame - at, fps, config: { damping: 15, stiffness: 200 } });
              return (
                <div
                  key={i}
                  style={{
                    alignSelf: m.mine ? "flex-end" : "flex-start",
                    maxWidth: "80%",
                    background: m.mine ? colors.mine : colors.theirs,
                    color: m.mine && colors.mine === "#FFFFFF" ? colors.accentInk : m.mine ? "#FFFFFF" : colors.ink,
                    fontSize: 40 * unit,
                    fontWeight: 500,
                    lineHeight: 1.3,
                    padding: `${14 * unit}px ${24 * unit}px`,
                    borderRadius: 28 * unit,
                    transform: `scale(${interpolate(show, [0, 1], [0.6, 1])})`,
                    transformOrigin: m.mine ? "right bottom" : "left bottom",
                    opacity: show,
                  }}
                >
                  {m.text}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Backdrop>
  );
};
