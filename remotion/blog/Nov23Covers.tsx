// Assets for the November 23 set (render.sh nov-23). No clips are rendered or
// generated: the brainrot card reuses the posters of samples already on R2.
// - BrainrotOg: OG card for /videos/brainrot, with the four samples the page
//   shows (fruit drama, koi-to-dragon, talking piggy bank, story over parkour).
// - FilmScriptOg: OG card for /tools/short-film-script-generator. The script
//   card is the tool's built-in example (EXAMPLE_SCRIPT in
//   lib/content/film-scripts.ts, which this bundle can't import because of its
//   "@/" imports); keep the two in step if the example changes.
// - FacelessEarningsCover: cover loop for "How Much Do Faceless YouTube
//   Channels Make?". Rates and costs are computed from the same data files as
//   the post's blocks; frame 0 is complete and the loop point never blinks.
// Relative imports only (this bundle has no "@/" alias).
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { estimateVideoCredits } from "../../lib/billing/credits";
import { MIX_PRESETS as SHORTS_MIXES, blendedRpm, type Rpm } from "../../lib/content/shorts-pay";
import { DEFAULT_QUALIFIED_PCT, SPLIT_PRESETS, tiktokRpm } from "../../lib/content/tiktok-pay";
import { MIX_PRESETS as LONG_MIXES, NICHE_BY_ID, channelRpm } from "../../lib/content/youtube-pay";
import { STARTER_PLAN } from "../../lib/content/video-costs";
import { Backdrop as OgBackdrop, OgCopy, PosterRow, type Nov14OgProps } from "./Nov14Covers";
import { Backdrop, Eyebrow, Title } from "./Oct29Covers";
import { BODY, C, DISPLAY } from "./theme";

const MEDIA = "https://media.creatvid.com/assets/tools-assets";
const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = (x: number): number => x * x * (3 - 2 * x);

/* ── Brainrot niche OG ───────────────────────────────────────────────── */

const BRAINROT_POSTERS = [
  { src: `${MEDIA}/blog/ai-fruit-drama/fruit-drama-episode-1.webp`, label: "Fruit drama" },
  { src: `${MEDIA}/niche/ai-animal/koi-dragon.webp`, label: "Transformation" },
  { src: `${MEDIA}/for/tiktok/3d-piggy-bank.webp`, label: "Talking object" },
  { src: `${MEDIA}/for/tiktok/gameplay-reddit-story.webp`, label: "Split-screen" },
];

export const BrainrotOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <OgBackdrop at="76% 50%" />
    <OgCopy {...props} width={440} />
    <PosterRow posters={BRAINROT_POSTERS} />
  </AbsoluteFill>
);

/* ── Short film script generator OG ──────────────────────────────────── */

const SCRIPT_SHOTS = [
  { n: 1, time: "0–5s", framing: "Wide", action: "A sunny Austin lot. The taco truck has a line; the burger truck has none.", line: null },
  { n: 2, time: "5–11s", framing: "Close-up", action: "Rosa frowns at a review on her phone.", line: { who: "Rosa", text: "One star. ‘Ruined all other tacos.’", fit: "6/7 words" } },
  { n: 3, time: "11–18s", framing: "Over the shoulder", action: "The reviewer's photo: a red ball cap.", line: { who: "Rosa", text: "Marcus.", fit: "1/8 words" } },
];

export const FilmScriptOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <OgBackdrop at="74% 50%" />
    <OgCopy {...props} width={450} />
    <div
      style={{
        position: "absolute",
        right: 56,
        top: 70,
        width: 560,
        padding: "22px 24px",
        borderRadius: 18,
        border: `1px solid ${C.borderStrong}`,
        background: "rgba(10,10,14,0.94)",
        boxShadow: "0 24px 60px rgba(0,0,0,0.6)",
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 30, letterSpacing: "-0.02em", color: C.text }}>One Star</span>
        <span style={{ fontFamily: MONO, fontSize: 14, color: C.text3 }}>30s · 5 shots · Cinematic</span>
      </div>
      {/* The shot strip: width = seconds, gold where someone speaks. */}
      <div style={{ display: "flex", gap: 3, height: 9, borderRadius: 99, overflow: "hidden" }}>
        {[5, 6, 7, 6, 6].map((s, i) => (
          <span key={i} style={{ width: `${(s / 30) * 100}%`, background: i === 0 ? C.borderStrong : C.accent }} />
        ))}
      </div>
      {SCRIPT_SHOTS.map((s) => (
        <div key={s.n} style={{ display: "flex", gap: 16, padding: "12px 14px", borderRadius: 12, border: `1px solid ${C.border}`, background: C.surface }}>
          <div style={{ width: 86, flexShrink: 0, display: "flex", flexDirection: "column", gap: 3 }}>
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 13, color: C.accent }}>SHOT {s.n}</span>
            <span style={{ fontFamily: MONO, fontSize: 13, color: C.text3 }}>{s.time}</span>
            <span style={{ fontFamily: BODY, fontSize: 13, color: C.text3 }}>{s.framing}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
            <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, lineHeight: 1.35, color: C.text }}>{s.action}</span>
            {s.line ? (
              <span style={{ padding: "6px 10px", borderRadius: 8, border: `1px solid ${C.goldMuted}`, background: C.goldWash, fontFamily: BODY, fontSize: 15, color: C.text }}>
                <span style={{ fontWeight: 600, color: C.text2 }}>{s.line.who}: </span>“{s.line.text}”<span style={{ fontFamily: MONO, fontSize: 12, color: C.text3, whiteSpace: "nowrap" }}> · {s.line.fit}</span>
              </span>
            ) : (
              <span style={{ fontFamily: BODY, fontSize: 13, color: C.text3 }}>No dialogue · sizzling grill, chatter</span>
            )}
          </div>
        </div>
      ))}
    </div>
  </AbsoluteFill>
);

/* ── Faceless earnings blog cover ────────────────────────────────────── */

export const EARNINGS_FPS = 30;
const STEP = 54; // 1.8 s per row

const million = (rpm: Rpm, share = 1): Rpm => ({ low: 1000 * share * rpm.low, mid: 1000 * share * rpm.mid, high: 1000 * share * rpm.high });
const usd = (x: number): string => `$${Math.round(x).toLocaleString("en-US")}`;

const LONG_US = LONG_MIXES.find((m) => m.id === "us")!.mix;
const ROWS = [
  { label: "Long video · finance", value: million(channelRpm(NICHE_BY_ID.finance, LONG_US)), short: false },
  { label: "Long video · entertainment", value: million(channelRpm(NICHE_BY_ID.entertainment, LONG_US)), short: false },
  { label: "TikTok · over 1 minute", value: million(tiktokRpm(SPLIT_PRESETS.find((p) => p.id === "us")!.split), DEFAULT_QUALIFIED_PCT / 100), short: true },
  { label: "YouTube Shorts", value: million(blendedRpm(SHORTS_MIXES.find((m) => m.id === "us")!.mix)), short: true },
];

const SHORT_COST =
  (estimateVideoCredits({ family: "faceless", videoType: "moving", imageQuality: "low", pipelineVersion: 2, durationSeconds: 30, aspect: "9:16", hasVoiceover: true, hasMusic: true, hasCaptions: true }).total * STARTER_PLAN.monthlyPrice) /
  STARTER_PLAN.credits;

export const EARNINGS_FRAMES = STEP * ROWS.length; // 7.2 s loop

export const FacelessEarningsCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / STEP) % ROWS.length;
  const t = frame - active * STEP;
  // Every row is fully drawn at all times; only the highlight moves, so frame 0 is complete.
  const level = (i: number): number => (i === active ? ease(interpolate(t, [0, 10, STEP - 10, STEP], [0, 1, 1, 0], CLAMP)) : 0);
  const top = Math.log10(Math.max(...ROWS.map((r) => r.value.high)));
  const bottom = Math.log10(Math.min(...ROWS.map((r) => r.value.low))) - 0.15;
  const pos = (v: number): number => ((Math.log10(v) - bottom) / (top - bottom)) * 100;
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>Faceless channels · 2026 math</Eyebrow>
        <Title text="How much faceless YouTube channels make" accent="faceless" size={56} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>What 1 million views pays, next to what each video costs to make.</div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, width: 580, display: "flex", flexDirection: "column", justifyContent: "center", gap: 14 }}>
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>Per 1 million views · mostly US</span>
        {ROWS.map((r, i) => {
          const on = level(i);
          return (
            <div
              key={r.label}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                padding: "16px 22px",
                borderRadius: 16,
                background: C.surface,
                border: `1px solid ${on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.35})` : C.border}`,
                boxShadow: on > 0.01 ? `0 0 ${36 * on}px rgba(229,184,58,${0.12 * on})` : "none",
                transform: `translateX(${-10 * on}px)`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 19, color: r.short ? C.accent : C.text }}>{r.label}</span>
                <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 20, color: C.text }}>
                  {usd(r.value.low)}–{usd(r.value.high)}
                </span>
              </div>
              <div style={{ position: "relative", height: 8, borderRadius: 99, background: C.bg }}>
                <span
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: `${pos(r.value.low)}%`,
                    width: `${Math.max(2, pos(r.value.high) - pos(r.value.low))}%`,
                    borderRadius: 99,
                    background: r.short ? C.accent : C.borderStrong,
                  }}
                />
              </div>
            </div>
          );
        })}
        <div style={{ alignSelf: "flex-start", marginTop: 6, padding: "8px 14px", borderRadius: 999, border: `1px solid ${C.goldMuted}`, background: C.goldWash, fontFamily: BODY, fontWeight: 600, fontSize: 17, color: C.text }}>
          A 30-second faceless Short costs ${SHORT_COST.toFixed(2)} to make
        </div>
      </div>
    </AbsoluteFill>
  );
};
