// Motion graphics for the 2026-11-21 set (render.sh nov-21):
//  - BestRedditCover / BestFacelessCover: cover loops for the ranked "best X"
//    posts. The ranked list is on screen from frame 0; a highlight walks from
//    row to row and back to #1, so the loop never blinks. Names and tags come
//    from lib/content/best-lists.ts, so a cover can't disagree with its post.
//  - FruitDramaCover: cover loop for "How to Make AI Fruit Drama Videos". The
//    cast and the episode's three beats are on screen from frame 0; a playhead
//    runs the 30-second episode once per loop and the beat it's in lights up.
//  - The /alternatives/arcads social card reuses AlternativesOg (index.tsx).
// Relative imports only (this bundle has no "@/" alias).
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BEST_FACELESS, BEST_REDDIT_STORY, BEST_UGC, type BestList } from "../../lib/content/best-lists";
import { Backdrop, Eyebrow, Title } from "./Oct29Covers";
import { BODY, C, DISPLAY, FRUIT } from "./theme";

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = (x: number): number => x * x * (3 - 2 * x);

/* ── Ranked list covers ──────────────────────────────────────────────── */

export const BEST_LIST_FPS = 30;
const STEP = 45; // 1.5s per row

export function bestListFrames(list: BestList): number {
  return STEP * list.picks.length;
}

export function BestListCover({ list, title, accent, blurb }: { list: BestList; title: string; accent: string; blurb: string }): React.ReactElement {
  const frame = useCurrentFrame();
  const picks = list.picks;
  const active = Math.floor(frame / STEP) % picks.length;
  const t = frame - active * STEP;
  // #1 starts lit at frame 0 (and ends lit), so the loop point is seamless.
  const level = (i: number): number => {
    if (i !== active) return 0;
    if (i === 0) return ease(interpolate(t, [STEP - 10, STEP], [1, 0], CLAMP));
    return ease(interpolate(t, [0, 10, STEP - 10, STEP], [0, 1, 1, 0], CLAMP));
  };
  const lastFade = active === picks.length - 1 ? ease(interpolate(t, [STEP - 10, STEP], [0, 1], CLAMP)) : 0;
  const dense = picks.length > 5;
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>Ranked · 2026</Eyebrow>
        <Title text={title} accent={accent} size={58} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>{blurb}</div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, width: 560, display: "flex", flexDirection: "column", justifyContent: "center", gap: dense ? 10 : 12 }}>
        {picks.map((p, i) => {
          const on = i === 0 ? Math.max(level(0), lastFade) : level(i);
          const top = i === 0;
          return (
            <div
              key={p.slug}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: dense ? "11px 22px" : "14px 22px",
                borderRadius: 16,
                background: top ? C.goldWash : C.surface,
                border: `1px solid ${top ? C.goldMuted : on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.35})` : C.border}`,
                boxShadow: on > 0.01 ? `0 0 ${36 * on}px rgba(229,184,58,${0.12 * on})` : "none",
                transform: `translateX(${-10 * on}px)`,
              }}
            >
              <span style={{ width: 40, fontFamily: MONO, fontWeight: 700, fontSize: 20, color: top || on > 0.5 ? C.accent : C.text3 }}>#{i + 1}</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1 }}>
                <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: dense ? 25 : 28, letterSpacing: "-0.02em", color: C.text }}>{p.name}</span>
                <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text2 }}>{p.tag}</span>
              </div>
              {top ? (
                <span style={{ padding: "5px 12px", borderRadius: 999, background: C.accent, color: C.accentInk, fontFamily: BODY, fontWeight: 600, fontSize: 14 }}>Top pick</span>
              ) : null}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

export const BEST_REDDIT_FRAMES = bestListFrames(BEST_REDDIT_STORY);
export const BestRedditCover: React.FC = () => (
  <BestListCover
    list={BEST_REDDIT_STORY}
    title="Best Reddit story video generators"
    accent="Reddit story"
    blurb={`${BEST_REDDIT_STORY.picks.length} tools compared on price, gameplay, voices and where they post.`}
  />
);

export const BEST_FACELESS_FRAMES = bestListFrames(BEST_FACELESS);
export const BestFacelessCover: React.FC = () => (
  <BestListCover
    list={BEST_FACELESS}
    title="Best faceless video generators"
    accent="faceless"
    blurb={`${BEST_FACELESS.picks.length} tools compared on price, visuals, autopilot and where they post.`}
  />
);

/* ── AI fruit drama cover ────────────────────────────────────────────── */

export const FRUIT_FPS = 30;
const EPISODE_SECONDS = 30;
const SPEED = 3; // the 30-second episode plays in 10 seconds
export const FRUIT_FRAMES = (EPISODE_SECONDS / SPEED) * FRUIT_FPS;

// Mirrors the cast sheet and the three beats in content/blog/ai-fruit-drama.mdx.
const CAST = [
  { name: "Bree", fruit: "Strawberry", color: FRUIT.strawberry, leaf: true },
  { name: "Dex", fruit: "Avocado", color: FRUIT.avocado, leaf: false },
  { name: "Lemmy", fruit: "Lemon", color: FRUIT.lemon, leaf: false },
  { name: "Prue", fruit: "Plum", color: FRUIT.plum, leaf: true },
];
const BEATS = [
  { label: "Cold open", from: 0, to: 3, line: "“Who is ‘Lime’, Dex? And why is she texting you at 2 a.m.?”" },
  { label: "Build", from: 3, to: 20, line: "“Fine. I’ve been seeing her since the fruit bowl party.”" },
  { label: "Cliffhanger", from: 20, to: 30, line: "“Then you should know… Grandma Prue just changed her will.”" },
];

function Fruit({ color, leaf, size }: { color: string; leaf: boolean; size: number }): React.ReactElement {
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: "50% 50% 46% 46%", background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.35), ${color} 45%)` }} />
      {leaf ? <div style={{ position: "absolute", left: size * 0.38, top: -size * 0.12, width: size * 0.26, height: size * 0.2, borderRadius: "50% 50% 0 50%", background: FRUIT.leaf }} /> : null}
      <div style={{ position: "absolute", left: size * 0.3, top: size * 0.42, width: size * 0.09, height: size * 0.09, borderRadius: 99, background: C.bg }} />
      <div style={{ position: "absolute", left: size * 0.6, top: size * 0.42, width: size * 0.09, height: size * 0.09, borderRadius: 99, background: C.bg }} />
    </div>
  );
}

export const FruitDramaCover: React.FC = () => {
  const frame = useCurrentFrame();
  const second = (frame / FRUIT_FPS) * SPEED; // 0 → 30 across the loop
  const current = BEATS.findIndex((b) => second >= b.from && second < b.to);
  const beat = BEATS[current < 0 ? 0 : current];
  const BAR_W = 600;
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 440, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>How-to · 2026</Eyebrow>
        <Title text="How to make AI fruit drama videos" accent="fruit drama" size={58} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          A cast that stays the same, one twist per episode, and a cliffhanger every time.
        </div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, width: BAR_W, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          {CAST.map((c) => (
            <div key={c.name} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, width: 130 }}>
              <Fruit color={c.color} leaf={c.leaf} size={74} />
              <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 22, color: C.text }}>{c.name}</span>
              <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, color: C.text3, marginTop: -6 }}>{c.fruit}</span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ position: "relative", display: "flex", gap: 6, height: 54 }}>
            {BEATS.map((b, i) => {
              const on = i === current;
              return (
                <div
                  key={b.label}
                  style={{
                    flex: b.to - b.from,
                    minWidth: 96,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    padding: "0 14px",
                    borderRadius: 12,
                    background: on ? C.goldWash : C.surface,
                    border: `1px solid ${on ? C.goldMuted : C.border}`,
                  }}
                >
                  <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 13, letterSpacing: "0.06em", textTransform: "uppercase", color: on ? C.accent : C.text2 }}>{b.label}</span>
                  <span style={{ fontFamily: MONO, fontSize: 12, color: C.text3 }}>
                    {b.from}–{b.to}s
                  </span>
                </div>
              );
            })}
          </div>
          <div style={{ position: "relative", height: 4, borderRadius: 999, background: C.elevated }}>
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(second / EPISODE_SECONDS) * 100}%`, borderRadius: 999, background: C.accent }} />
          </div>
        </div>
        <div style={{ minHeight: 96, padding: "16px 22px", borderRadius: 16, background: C.surface, border: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 600, fontSize: 21, lineHeight: 1.35, color: C.text }}>
          {beat.line}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const BEST_UGC_FRAMES = bestListFrames(BEST_UGC);
export const BestUgcCover: React.FC = () => (
  <BestListCover
    list={BEST_UGC}
    title="Best AI UGC video generators"
    accent="AI UGC"
    blurb={`${BEST_UGC.picks.length} tools compared on product-in-hand ads, actors, price and where they post.`}
  />
);

/* ── AI short film cover ─────────────────────────────────────────────── */

// The shot list from content/blog/how-to-make-an-ai-short-film.mdx (shots 1, 2, 4, 6).
const SHOTS = [
  { n: 1, framing: "Wide", seconds: "0–4 s", line: "Fridge light on the last slice" },
  { n: 2, framing: "Close-up", seconds: "4–9 s", line: "“She’ll never know.”" },
  { n: 4, framing: "Doorway", seconds: "15–22 s", line: "“Subject failed again.”" },
  { n: 6, framing: "Reaction", seconds: "27–30 s", line: "“It’s a dog toy.”" },
];
export const SHORT_FILM_FPS = 30;
const SHOT_STEP = 54; // 1.8s per shot
export const SHORT_FILM_FRAMES = SHOT_STEP * SHOTS.length;

export const ShortFilmCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / SHOT_STEP) % SHOTS.length;
  const t = frame - active * SHOT_STEP;
  // Shot 1 starts lit at frame 0 and the last shot hands back to it, so the loop is seamless.
  const level = (i: number): number => {
    if (i !== active) return 0;
    if (i === 0) return ease(interpolate(t, [SHOT_STEP - 10, SHOT_STEP], [1, 0], CLAMP));
    return ease(interpolate(t, [0, 10, SHOT_STEP - 10, SHOT_STEP], [0, 1, 1, 0], CLAMP));
  };
  const lastFade = active === SHOTS.length - 1 ? ease(interpolate(t, [SHOT_STEP - 10, SHOT_STEP], [0, 1], CLAMP)) : 0;
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 460, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>Step by step · 2026</Eyebrow>
        <Title text="How to make an AI short film" accent="AI short film" size={60} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          One scene, a script written as shots, a cast that stays the same.
        </div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, width: 560, display: "flex", flexDirection: "column", justifyContent: "center", gap: 12 }}>
        {SHOTS.map((s, i) => {
          const on = i === 0 ? Math.max(level(0), lastFade) : level(i);
          return (
            <div
              key={s.n}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "16px 22px",
                borderRadius: 16,
                background: C.surface,
                border: `1px solid ${on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.35})` : C.border}`,
                boxShadow: on > 0.01 ? `0 0 ${36 * on}px rgba(229,184,58,${0.12 * on})` : "none",
                transform: `translateX(${-10 * on}px)`,
              }}
            >
              <div style={{ width: 92, height: 52, borderRadius: 8, border: `1px solid ${on > 0.5 ? C.goldMuted : C.borderStrong}`, background: C.elevated, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 18, color: on > 0.5 ? C.accent : C.text3 }}>#{s.n}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
                <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 13, letterSpacing: "0.06em", textTransform: "uppercase", color: on > 0.5 ? C.accent : C.text2 }}>
                  {s.framing} · {s.seconds}
                </span>
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 21, color: C.text }}>{s.line}</span>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ── Best AI video models cover ──────────────────────────────────────── */

// Mirrors the rank and tags in lib/content/video-models.ts (that file imports
// the app's model registry, which this bundle can't load). Update both.
const MODELS = [
  { name: "Seedance 2.0", tag: "Dialogue, cinematic motion" },
  { name: "Kling 4.0", tag: "Realistic people and physics" },
  { name: "Seedance 2.0 Fast", tag: "Seedance, faster and cheaper" },
  { name: "Wan 3", tag: "Value, sharp 1080p" },
  { name: "Grok Imagine", tag: "Playful clips, music and effects" },
  { name: "P-Video 2", tag: "Fastest and cheapest drafts" },
];
export const BEST_MODELS_FPS = 30;
export const BEST_MODELS_FRAMES = STEP * MODELS.length;

export const BestModelsCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / STEP) % MODELS.length;
  const t = frame - active * STEP;
  const level = (i: number): number => {
    if (i !== active) return 0;
    if (i === 0) return ease(interpolate(t, [STEP - 10, STEP], [1, 0], CLAMP));
    return ease(interpolate(t, [0, 10, STEP - 10, STEP], [0, 1, 1, 0], CLAMP));
  };
  const lastFade = active === MODELS.length - 1 ? ease(interpolate(t, [STEP - 10, STEP], [0, 1], CLAMP)) : 0;
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>Ranked · 2026</Eyebrow>
        <Title text="Best AI video models for Shorts" accent="AI video models" size={58} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          {MODELS.length} models compared on dialogue, realism, inputs and cost, with real clips.
        </div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, width: 560, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10 }}>
        {MODELS.map((m, i) => {
          const on = i === 0 ? Math.max(level(0), lastFade) : level(i);
          return (
            <div
              key={m.name}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "11px 22px",
                borderRadius: 16,
                background: C.surface,
                border: `1px solid ${on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.35})` : C.border}`,
                boxShadow: on > 0.01 ? `0 0 ${36 * on}px rgba(229,184,58,${0.12 * on})` : "none",
                transform: `translateX(${-10 * on}px)`,
              }}
            >
              <span style={{ width: 40, fontFamily: MONO, fontWeight: 700, fontSize: 20, color: on > 0.5 || i === 0 ? C.accent : C.text3 }}>#{i + 1}</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1 }}>
                <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 25, letterSpacing: "-0.02em", color: C.text }}>{m.name}</span>
                <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text2 }}>{m.tag}</span>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
