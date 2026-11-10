// Motion graphics for the 2026-11-10 pages:
//  - RedditIdeasCover: cover loop for "48 Reddit Story Ideas". Four story
//    cards (one per format, copied from the post) are all on screen from
//    frame 0; a highlight walks from card to card, so the loop never blinks.
//  - The /compare/creatvid-vs-crayo and /alternatives/crayo social cards reuse
//    VsOg and AlternativesOg from Oct29Covers with Crayo data (see index.tsx).
// Relative imports only (this bundle has no "@/" alias).
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Backdrop, Eyebrow, Title } from "./Oct29Covers";
import { BODY, C } from "./theme";

const MONO = loadMono("normal", { weights: ["700"], subsets: ["latin"] }).fontFamily;
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = (x: number): number => x * x * (3 - 2 * x);

export const REDDIT_IDEAS_FPS = 30;
const STEP = 66; // 2.2s per card

// Opening lines copied from content/blog/reddit-story-ideas.mdx (#1, #8, #25, #44).
const CARDS = [
  { format: "AITA", hook: "AITA for skipping my sister's wedding after I found out I was the babysitter?", game: "Subway Surfer" },
  { format: "Petty revenge", hook: "Someone kept stealing my lunch, so I made it the hottest chili in Texas.", game: "GTA 5" },
  { format: "TIFU", hook: "Today I hit reply-all on a message about my boss. It went to 900 people.", game: "Temple Run" },
  { format: "Confession", hook: "I won $40,000 on a scratch-off before I met my husband. He still doesn't know.", game: "Temple Run" },
];

export const REDDIT_IDEAS_FRAMES = STEP * CARDS.length; // 8.8s loop

function StoryCard({ format, hook, game, on }: { format: string; hook: string; game: string; on: number }): React.ReactElement {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "16px 22px",
        borderRadius: 18,
        background: C.surface,
        border: `1px solid ${on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.35})` : C.border}`,
        boxShadow: on > 0.01 ? `0 0 ${40 * on}px rgba(229,184,58,${0.12 * on})` : "none",
        transform: `translateX(${-10 * on}px)`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 26, height: 26, borderRadius: 999, background: on > 0.5 ? C.accent : C.elevated, border: `1px solid ${C.borderStrong}` }} />
          <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: on > 0.5 ? C.accent : C.text2 }}>
            {format}
          </span>
        </span>
        <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, color: C.text3 }}>Best over {game}</span>
      </div>
      <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 19, lineHeight: 1.32, color: C.text }}>&ldquo;{hook}&rdquo;</span>
      <div style={{ height: 4, borderRadius: 999, background: C.elevated, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${on * 100}%`, background: C.accent, borderRadius: 999 }} />
      </div>
    </div>
  );
}

export const RedditIdeasCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / STEP) % CARDS.length;
  const t = frame - active * STEP;
  // Rises over 0.4s, holds, fades over the last 0.4s: frame 0 and the last frame show no highlight.
  const level = (i: number): number => (i === active ? ease(interpolate(t, [0, 12, STEP - 12, STEP], [0, 1, 1, 0], CLAMP)) : 0);
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 420, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>48 original ideas · With hooks</Eyebrow>
        <Title text="Reddit story ideas" accent="Reddit story" size={66} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          AITA, petty revenge, TIFU and confessions, each with an opening line and the gameplay that suits it.
        </div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 96, bottom: 96, width: 640, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
        {CARDS.map((c, i) => (
          <StoryCard key={c.format} format={c.format} hook={c.hook} game={c.game} on={level(i)} />
        ))}
      </div>
    </AbsoluteFill>
  );
};
