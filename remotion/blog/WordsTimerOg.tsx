// OG card for the Words to Minutes Calculator: the tool's own example script,
// timed line by line at the Shorts narrator pace, computed with the same file
// the tool uses. Relative imports only.
import { AbsoluteFill } from "remotion";
import { EXAMPLE_TEXT, NARRATOR_WPM, clock, timeScript } from "../../lib/content/speech-time";
import { BODY, C, DISPLAY } from "./theme";

const MONO = "JetBrains Mono, monospace";

export type WordsTimerOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

export const WordsTimerOg: React.FC<WordsTimerOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const timing = timeScript(EXAMPLE_TEXT, NARRATOR_WPM);
  const lines = timing.lines.filter((l) => l.words > 0).slice(0, 4);
  const at = title.indexOf(accent);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 65% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 45% 60% at 74% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />

      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 520, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <span
          style={{
            alignSelf: "flex-start",
            padding: "6px 14px",
            borderRadius: 999,
            border: `1px solid ${C.borderStrong}`,
            background: C.surface,
            fontFamily: BODY,
            fontWeight: 500,
            fontSize: 18,
            color: C.text2,
          }}
        >
          {eyebrow}
        </span>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
          {title.slice(0, at)}
          <span style={{ color: C.accent }}>{accent}</span>
          {title.slice(at + accent.length)}
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
      </div>

      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 470, padding: 28, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 14, borderBottom: `2px dashed ${C.borderStrong}`, fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>
            <span>Speaking time</span>
            <span>at {NARRATOR_WPM} wpm</span>
          </div>
          <div style={{ marginTop: 18, display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
            <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 88, lineHeight: 1, letterSpacing: "-0.03em", color: C.accent }}>{clock(timing.seconds)}</span>
            <span style={{ paddingBottom: 8, fontFamily: MONO, fontSize: 16, color: C.text3 }}>{timing.words} spoken words</span>
          </div>
          <div style={{ marginTop: 18, borderTop: `2px dashed ${C.borderStrong}` }}>
            {lines.map((l, i) => (
              <div key={l.start} style={{ display: "flex", gap: 16, padding: "11px 0", borderTop: i ? `1px solid ${C.border}` : undefined }}>
                <span style={{ width: 96, flexShrink: 0, fontFamily: MONO, fontSize: 15, color: C.text3 }}>
                  {clock(l.start)}–{clock(l.end)}
                </span>
                <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, lineHeight: 1.35, color: C.text2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
