// OG cards for the November 11 tools: the YouTube Money Calculator (its
// statement for a mostly-US education channel at 100K views, same math as the
// tool) and the AI Story Generator (its own example story). Relative imports
// only.
import { AbsoluteFill } from "remotion";
import { formatRpm, formatUsd } from "../../lib/content/shorts-pay";
import { EXAMPLE_STORY, GENRE_BY_ID, EXAMPLE_GENRE, storyWords } from "../../lib/content/stories";
import { MIX_PRESETS, NICHE_BY_ID, channelRpm, earnings } from "../../lib/content/youtube-pay";
import { BODY, C, DISPLAY } from "./theme";

const MONO = "JetBrains Mono, monospace";

export type ToolOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

function Backdrop(): React.ReactElement {
  return (
    <>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 65% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 45% 60% at 74% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
    </>
  );
}

function Copy({ eyebrow, title, accent, subtitle }: ToolOgProps): React.ReactElement {
  const at = title.indexOf(accent);
  return (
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
        {at >= 0 ? (
          <>
            {title.slice(0, at)}
            <span style={{ color: C.accent }}>{accent}</span>
            {title.slice(at + accent.length)}
          </>
        ) : (
          title
        )}
      </div>
      <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }): React.ReactElement {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 10, padding: "9px 0" }}>
      <span style={{ fontFamily: BODY, fontWeight: strong ? 600 : 500, fontSize: 17, color: strong ? C.text : C.text2, whiteSpace: "nowrap" }}>{label}</span>
      <span style={{ flex: 1, marginBottom: 4, borderBottom: `2px dotted ${C.borderStrong}` }} />
      <span style={{ fontFamily: MONO, fontWeight: strong ? 700 : 500, fontSize: 17, color: C.text }}>{value}</span>
    </div>
  );
}

const VIEWS = 100_000;

export const YouTubeMoneyOg: React.FC<ToolOgProps> = (props) => {
  const niche = NICHE_BY_ID.education;
  const rpm = channelRpm(niche, MIX_PRESETS[0].mix);
  const month = earnings(VIEWS, rpm);
  return (
    <AbsoluteFill>
      <Backdrop />
      <Copy {...props} />
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 470, padding: 28, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 14, borderBottom: `2px dashed ${C.borderStrong}`, fontFamily: MONO, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>
            <span>Long-form ads</span>
            <span>100K views / mo</span>
          </div>
          <div style={{ marginTop: 18, fontFamily: BODY, fontWeight: 500, fontSize: 17, color: C.text2 }}>You&apos;d likely earn</div>
          <div style={{ marginTop: 4, fontFamily: DISPLAY, fontWeight: 700, fontSize: 88, lineHeight: 1, letterSpacing: "-0.03em", color: C.accent }}>{formatUsd(month.mid)}</div>
          <div style={{ marginTop: 18, borderTop: `2px dashed ${C.borderStrong}`, paddingTop: 6 }}>
            <Row label="Niche" value="Education" />
            <Row label="Viewers" value="Mostly US" />
            <Row label="Per 1M views" value={formatUsd(rpm.mid * 1000)} />
            <Row label="RPM" value={formatRpm(rpm.mid)} strong />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const StoryToolOg: React.FC<ToolOgProps> = (props) => {
  const lines = EXAMPLE_STORY.paragraphs.slice(0, 2);
  return (
    <AbsoluteFill>
      <Backdrop />
      <Copy {...props} />
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 470, padding: 30, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 14, letterSpacing: "0.1em", textTransform: "uppercase", color: C.accent }}>{GENRE_BY_ID[EXAMPLE_GENRE].label} · Twist ending</div>
          <div style={{ marginTop: 10, fontFamily: DISPLAY, fontWeight: 700, fontSize: 44, lineHeight: 1.05, letterSpacing: "-0.02em", color: C.text }}>{EXAMPLE_STORY.title}</div>
          <div style={{ marginTop: 8, fontFamily: MONO, fontSize: 14, color: C.text3 }}>{storyWords(EXAMPLE_STORY)} words · flash fiction</div>
          <div style={{ marginTop: 18, paddingTop: 16, borderTop: `2px dashed ${C.borderStrong}`, display: "flex", flexDirection: "column", gap: 12 }}>
            {lines.map((l, i) => (
              <p key={i} style={{ margin: 0, fontFamily: BODY, fontWeight: 500, fontSize: 17, lineHeight: 1.5, color: C.text2, display: "-webkit-box", WebkitLineClamp: i === 0 ? 4 : 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {l}
              </p>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
