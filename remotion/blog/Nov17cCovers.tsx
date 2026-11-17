// OG cards for the second November 17 pair (render.sh nov-17c):
// - ReelsPlatformOg: /for/instagram-reels. The page's three samples in phones,
//   with a schedule card that mirrors what CreatVid sends to Instagram (time,
//   share to Feed, the AI info label via is_ai_generated). No Instagram logo.
// - AiFinanceOg: /videos/ai-finance. The piggy bank sample beside the worked
//   example from the page's script ($60,000 × 6% = $3,600, + $1,800 match).
// Posters are the web-copy posters render.sh nov-17c cuts just before these
// stills, read through --public-dir. Relative imports only.
import { AbsoluteFill, staticFile } from "remotion";
import { Backdrop, OgCopy, Phone, type Nov14OgProps } from "./Nov14Covers";
import { BODY, C } from "./theme";

const MONO = "JetBrains Mono, monospace";

const REELS_POSTERS = [
  { path: "for/instagram-reels/motivation-reel.webp", label: "Faceless" },
  { path: "for/instagram-reels/knight-dragon.webp", label: "AI Film" },
  { path: "for/instagram-reels/dragon-egg.webp", label: "AI Clip" },
];

function Card({ title, rows, style }: { title: string; rows: [string, string, boolean?][]; style: React.CSSProperties }): React.ReactElement {
  return (
    <div
      style={{
        position: "absolute",
        padding: "14px 16px",
        borderRadius: 14,
        border: `1px solid ${C.goldMuted}`,
        background: "rgba(6,6,10,0.92)",
        boxShadow: "0 18px 44px rgba(0,0,0,0.6)",
        fontFamily: BODY,
        ...style,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 15, color: C.text }}>
        <span style={{ width: 8, height: 8, borderRadius: 999, background: C.success }} />
        {title}
      </div>
      {rows.map(([k, v, gold]) => (
        <div key={k} style={{ marginTop: 8, display: "flex", justifyContent: "space-between", gap: 16, fontSize: 14 }}>
          <span style={{ color: C.text3 }}>{k}</span>
          <span style={{ fontFamily: MONO, color: gold ? C.accent : C.text2 }}>{v}</span>
        </div>
      ))}
    </div>
  );
}

export const ReelsPlatformOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="74% 50%" />
    <OgCopy {...props} width={470} />
    <div style={{ position: "absolute", right: 60, top: 0, bottom: 130, display: "flex", alignItems: "center", gap: 14 }}>
      {REELS_POSTERS.map((p, i) => (
        <div key={p.path} style={{ transform: `translateY(${i === 1 ? -26 : 26}px)` }}>
          <Phone src={staticFile(p.path)} w={i === 1 ? 168 : 138} h={i === 1 ? 299 : 245} gold={i === 1} label={p.label} />
        </div>
      ))}
    </div>
    <Card
      title="Scheduled to Instagram"
      rows={[
        ["When", "Fri 12:00 PM ET"],
        ["Format", "Reel · 9:16"],
        ["Share to Feed", "On"],
        ["AI info", "Labeled", true],
      ]}
      style={{ right: 228, bottom: 26, width: 300 }}
    />
  </AbsoluteFill>
);

export const AiFinanceOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="76% 50%" />
    <OgCopy {...props} width={500} />
    <div style={{ position: "absolute", right: 300, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
      <Phone src={staticFile("niche/ai-finance/piggy-bank-pay-yourself-first.webp")} w={180} h={320} gold label="3D Character" />
    </div>
    {/* The worked example from the page's script, as it reads on screen. */}
    <Card
      title="The 401(k) match, in dollars"
      rows={[
        ["Salary", "$60,000"],
        ["You put in 6%", "$3,600"],
        ["Employer adds 50%", "+$1,800", true],
        ["Per month", "≈ $150"],
      ]}
      style={{ right: 56, top: 220, width: 268 }}
    />
  </AbsoluteFill>
);
