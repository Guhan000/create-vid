// Cover loops for "Faceless YouTube channel ideas: 24 niches, scored" (a
// scorecard that fills in the four tests for the post's strongest picks) and
// "History video ideas" (ideas swapping through, each tagged with its question,
// its year and the fact to check). Values match the posts. Relative imports only.
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

export const IDEAS_FPS = 30;
const SEGMENT = 90; // frames per card
const SWAP = 12; // frames the next card takes to slide in
const MONO = "JetBrains Mono, monospace";

// The "strongest pick" from each group of the channel ideas post, with its table row.
const NICHES = [
  { name: "Mythology", format: "AI Scenes", tests: [["Depth", "Deep"], ["Audience", "Global"], ["Cost", "AI Scenes"], ["Risk", "Low"]] },
  { name: "Geography and maps", format: "Moving image", tests: [["Depth", "Deep"], ["Audience", "Global"], ["Cost", "Moving image"], ["Risk", "Low"]] },
  { name: "Word origins", format: "Moving image", tests: [["Depth", "Deep"], ["Audience", "Global"], ["Cost", "Moving image"], ["Risk", "Low"]] },
  { name: "Business case studies", format: "Stock", tests: [["Depth", "Deep"], ["Audience", "Leans US & UK"], ["Cost", "Stock"], ["Risk", "Low to medium"]] },
] as const;
export const SCORECARD_FRAMES = SEGMENT * NICHES.length; // 12s loop

// Ideas 1, 11, 31 and 40 from the history post.
const HISTORY = [
  { question: "Wait, how is that possible?", year: "1917", hook: "Two ships bumped into each other in a Canadian harbor and flattened part of a city.", check: "The Halifax Explosion, 6 December 1917" },
  { question: "Wait, at the same time?", year: "1636", hook: "Harvard was teaching students before calculus was invented.", check: "Harvard 1636; calculus from the 1660s" },
  { question: "How did they get away with it?", year: "1925", hook: "A con man sold the Eiffel Tower for scrap. Then he tried to do it again.", check: "Victor Lustig, Paris, 1925" },
  { question: "How did it survive?", year: "1991", hook: "Two hikers in the Alps found a body they thought was recent. It was 5,300 years old.", check: "Ötzi the Iceman, September 1991" },
] as const;
export const HISTORY_IDEAS_FRAMES = SEGMENT * HISTORY.length; // 12s loop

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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 45% 60% at 72% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
    </>
  );
}

function Title({ eyebrow, title, accent, subtitle }: { eyebrow: string; title: string; accent: string; subtitle: string }): React.ReactElement {
  const at = title.indexOf(accent);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <span style={{ alignSelf: "flex-start", padding: "6px 14px", borderRadius: 999, border: `1px solid ${C.borderStrong}`, background: C.surface, fontFamily: BODY, fontWeight: 500, fontSize: 18, color: C.text2 }}>
        {eyebrow}
      </span>
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
        {title.slice(0, at)}
        <span style={{ color: C.accent }}>{accent}</span>
        {title.slice(at + accent.length)}
      </div>
      <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
    </div>
  );
}

/** Which card is showing and how far the swap to the next one has gone (0 → 1 over the last SWAP frames). */
function useSegment<T>(items: readonly T[]): { current: T; next: T; local: number; swap: number } {
  const frame = useCurrentFrame();
  const seg = Math.floor(frame / SEGMENT);
  const local = frame - seg * SEGMENT;
  const swap = interpolate(local, [SEGMENT - SWAP, SEGMENT], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  return { current: items[seg % items.length], next: items[(seg + 1) % items.length], local, swap };
}

function Card({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <div style={{ position: "relative", width: 500, height: 380, padding: 32, borderRadius: 20, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
      {children}
    </div>
  );
}

/** One niche's scorecard. `fill` (0 → 1) lights the four tests in turn. */
function Scorecard({ niche, fill, y, opacity }: { niche: (typeof NICHES)[number]; fill: number; y: number; opacity: number }): React.ReactElement {
  return (
    <div style={{ position: "absolute", inset: 32, display: "flex", flexDirection: "column", gap: 18, transform: `translateY(${y}px)`, opacity }}>
      <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>Niche</div>
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 34, lineHeight: 1.1, letterSpacing: "-0.02em", color: C.text, marginTop: -10 }}>{niche.name}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 6 }}>
        {niche.tests.map(([label, value], i) => {
          const on = interpolate(fill, [i * 0.22, i * 0.22 + 0.2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div key={label} style={{ display: "grid", gridTemplateColumns: "110px 1fr", alignItems: "center", gap: 16 }}>
              <span style={{ fontFamily: MONO, fontSize: 15, color: C.text3, textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</span>
              <div style={{ position: "relative", height: 40, borderRadius: 10, border: `1px solid ${C.border}`, background: C.surface, overflow: "hidden" }}>
                <div style={{ position: "absolute", inset: 0, width: `${on * 100}%`, background: C.goldWash, borderRight: on > 0 && on < 1 ? `2px solid ${C.accent}` : undefined }} />
                <span style={{ position: "absolute", left: 14, top: 0, bottom: 0, display: "flex", alignItems: "center", fontFamily: BODY, fontWeight: 600, fontSize: 18, color: C.text, opacity: on }}>
                  {value}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Channel ideas cover, 1280x720. Each niche slides in with empty bars that fill one test at a time.
 * The last niche hands back to the first with the same slide (empty bars), so the loop is seamless;
 * the poster and OG use a frame where the first card is complete.
 */
export const ScorecardCover: React.FC = () => {
  const { current, next, local, swap } = useSegment(NICHES);
  const fill = interpolate(local, [8, 60], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 500, display: "flex", alignItems: "center" }}>
        <Title eyebrow="Ideas · Faceless channels" title="24 faceless channel ideas, scored" accent="scored" subtitle="Depth, audience, cost and risk for every niche, and the ones to skip." />
      </div>
      <div style={{ position: "absolute", left: 680, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <Card>
          <Scorecard niche={current} fill={fill} y={-swap * 40} opacity={Math.max(0, 1 - swap * 2)} />
          {swap > 0.5 ? <Scorecard niche={next} fill={0} y={(1 - swap) * 40} opacity={swap * 2 - 1} /> : null}
        </Card>
      </div>
    </AbsoluteFill>
  );
};

function IdeaCard({ idea, y, opacity }: { idea: (typeof HISTORY)[number]; y: number; opacity: number }): React.ReactElement {
  return (
    <div style={{ position: "absolute", inset: 32, display: "flex", flexDirection: "column", gap: 16, transform: `translateY(${y}px)`, opacity }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ padding: "5px 12px", borderRadius: 999, border: `1px solid ${C.borderStrong}`, background: C.elevated, fontFamily: BODY, fontWeight: 600, fontSize: 16, color: C.text2 }}>{idea.question}</span>
        <span style={{ fontFamily: MONO, fontSize: 30, fontWeight: 600, color: C.accent }}>{idea.year}</span>
      </div>
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 34, lineHeight: 1.16, letterSpacing: "-0.02em", color: C.text }}>{idea.hook}</div>
      <div style={{ marginTop: "auto", paddingTop: 14, borderTop: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>
        <span style={{ color: C.text2, fontWeight: 600 }}>Fact to check: </span>
        {idea.check}
      </div>
    </div>
  );
}

/** History ideas cover, 1280x720. Frame 0 shows the first idea at rest; the last idea hands back to it with the same slide. */
export const HistoryIdeasCover: React.FC = () => {
  const { current, next, swap } = useSegment(HISTORY);
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 500, display: "flex", alignItems: "center" }}>
        <Title eyebrow="Ideas · History Shorts" title="40 history video ideas" accent="history" subtitle="Each with an opening line and the one fact to check before you post." />
      </div>
      <div style={{ position: "absolute", left: 680, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <Card>
          <IdeaCard idea={current} y={-swap * 40} opacity={Math.max(0, 1 - swap * 2)} />
          {swap > 0.5 ? <IdeaCard idea={next} y={(1 - swap) * 40} opacity={swap * 2 - 1} /> : null}
        </Card>
      </div>
    </AbsoluteFill>
  );
};
