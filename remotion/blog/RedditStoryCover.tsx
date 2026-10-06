// Blog cover for "How to make Reddit story videos": the four layers of the
// format building up inside a phone. Rendered once to a small MP4 + poster
// (see remotion/blog/render.sh), never on Lambda. Relative imports only.
import { DEFAULT_POST } from "../../app/components/tools/reddit-post/presets";
import { RedditPostCard } from "../../app/components/tools/reddit-post/RedditPostCard";
import { loadFont as loadBody } from "@remotion/google-fonts/HankenGrotesk";
import { loadFont as loadDisplay } from "@remotion/google-fonts/SpaceGrotesk";
import {
  AbsoluteFill,
  Easing,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const display = loadDisplay("normal", { weights: ["700"], subsets: ["latin"] }).fontFamily;
const body = loadBody("normal", { weights: ["500", "600"], subsets: ["latin"] }).fontFamily;

// Brand tokens (mirror of app/globals.css; Remotion has no CSS variables).
const C = {
  bg: "#06060A",
  surface: "#0D0D12",
  elevated: "#14141A",
  border: "rgba(255,255,255,0.09)",
  borderStrong: "rgba(255,255,255,0.18)",
  text: "#F0F1F3",
  text2: "#B7BBC2",
  text3: "#898E97",
  accent: "#E5B83A",
  goldMuted: "rgba(201,162,39,0.38)",
  goldWash: "rgba(229,184,58,0.12)",
};

/** URL, or a file name in the render's --public-dir (see render.sh). */
export type RedditStoryCoverProps = { gameplaySrc: string };

export const COVER_FPS = 30;
export const COVER_FRAMES = 240; // 8s loop

/** Frame windows for each layer. */
const CARD_IN = 8;
const CARD_OUT = 96;
const CAPTIONS_FROM = 100;
const FADE_FROM = 222;

const STORY = "For six months I thought she was just really into baking. Then a stranger knocked at 2am.";
const WORDS = STORY.split(" ");
const WORD_FRAMES = Math.floor((FADE_FROM - CAPTIONS_FROM) / WORDS.length);

const STEPS = [
  { n: "1", title: "Post", meta: "The hook, on screen first", from: 0, to: CARD_OUT },
  { n: "2", title: "Voice", meta: "AI narration reads it", from: 30, to: FADE_FROM },
  { n: "3", title: "Captions", meta: "Word by word, center screen", from: CAPTIONS_FROM, to: FADE_FROM },
  { n: "4", title: "Gameplay", meta: "Keeps eyes on screen", from: 0, to: FADE_FROM },
];

function Step({ step, frame, index }: { step: (typeof STEPS)[number]; frame: number; index: number }): React.ReactElement {
  const enter = interpolate(frame, [4 + index * 6, 20 + index * 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.quad) });
  const on = frame >= step.from && frame < step.to && frame >= 20 + index * 6;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 18,
        padding: "16px 20px",
        borderRadius: 14,
        border: `1px solid ${on ? C.goldMuted : C.border}`,
        background: on ? C.goldWash : C.surface,
        opacity: enter,
        transform: `translateX(${(1 - enter) * -16}px)`,
      }}
    >
      <span
        style={{
          width: 36,
          height: 36,
          borderRadius: 999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "JetBrains Mono, monospace",
          fontWeight: 700,
          fontSize: 16,
          background: on ? C.accent : C.elevated,
          color: on ? "#17130A" : C.text2,
          border: `1px solid ${on ? "transparent" : C.borderStrong}`,
        }}
      >
        {step.n}
      </span>
      <div>
        <div style={{ fontFamily: body, fontWeight: 600, fontSize: 22, color: C.text }}>{step.title}</div>
        <div style={{ fontFamily: body, fontWeight: 500, fontSize: 16, color: C.text3 }}>{step.meta}</div>
      </div>
    </div>
  );
}

function Captions({ frame }: { frame: number }): React.ReactElement | null {
  if (frame < CAPTIONS_FROM || frame >= FADE_FROM) return null;
  const i = Math.min(WORDS.length - 1, Math.floor((frame - CAPTIONS_FROM) / WORD_FRAMES));
  // Show the current word with its neighbour, 2 at a time.
  const start = i - (i % 2);
  const group = WORDS.slice(start, start + 2);
  const local = frame - CAPTIONS_FROM - i * WORD_FRAMES;
  const pop = interpolate(local, [0, 4], [0.86, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.back(2)) });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: "44%", display: "flex", justifyContent: "center", gap: 10, padding: "0 16px" }}>
      {group.map((w, k) => {
        const current = start + k === i;
        return (
          <span
            key={`${start}-${k}`}
            style={{
              fontFamily: display,
              fontWeight: 700,
              fontSize: 40,
              lineHeight: 1,
              textTransform: "uppercase",
              color: current ? C.accent : "#FFFFFF",
              WebkitTextStroke: "7px #000",
              paintOrder: "stroke fill",
              transform: current ? `scale(${pop})` : "none",
              display: "inline-block",
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
}

function Waveform({ frame }: { frame: number }): React.ReactElement {
  const live = frame >= 30 && frame < FADE_FROM;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 36, display: "flex", justifyContent: "center", alignItems: "center", gap: 4, height: 28 }}>
      {Array.from({ length: 18 }, (_, k) => {
        const h = live ? 6 + Math.abs(Math.sin(frame / 3 + k * 1.3)) * 20 : 4;
        return <span key={k} style={{ width: 4, height: h, borderRadius: 4, background: "rgba(255,255,255,0.85)" }} />;
      })}
    </div>
  );
}

export const RedditStoryCover: React.FC<RedditStoryCoverProps> = ({ gameplaySrc }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame: frame - CARD_IN, fps, config: { damping: 14, stiffness: 160 } });
  const cardOut = interpolate(frame, [CARD_OUT - 8, CARD_OUT], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cardScale = 0.58 * (0.8 + 0.2 * cardIn) * (0.9 + 0.1 * cardOut);
  // Fade the whole phone overlay out at the end so the loop restarts cleanly.
  const endFade = interpolate(frame, [FADE_FROM, COVER_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const PHONE_H = 640;
  const PHONE_W = 360;

  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {/* gold grid + aura, same as the site's hero */}
      <AbsoluteFill
        style={{
          backgroundImage: "linear-gradient(rgba(201,162,39,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(201,162,39,0.05) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 65% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 45% 60% at 70% 50%, rgba(201,162,39,0.20), transparent 70%)" }} />

      {/* left: the four layers */}
      <div style={{ position: "absolute", left: 96, top: 120, width: 420, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ fontFamily: display, fontWeight: 700, fontSize: 40, lineHeight: 1.1, color: C.text, letterSpacing: "-0.02em", marginBottom: 14 }}>
          Anatomy of a
          <br />
          Reddit story video
        </div>
        {STEPS.map((s, i) => (
          <Step key={s.n} step={s} frame={frame} index={i} />
        ))}
      </div>

      {/* right: the phone */}
      <div
        style={{
          position: "absolute",
          left: 720,
          top: (720 - PHONE_H) / 2,
          width: PHONE_W,
          height: PHONE_H,
          borderRadius: 28,
          overflow: "hidden",
          border: `1px solid ${C.borderStrong}`,
          background: "#000",
          boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
        }}
      >
        <OffthreadVideo src={/^https?:/.test(gameplaySrc) ? gameplaySrc : staticFile(gameplaySrc)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.25), transparent 30%, transparent 70%, rgba(0,0,0,0.35))" }} />

        <AbsoluteFill style={{ opacity: endFade }}>
          {frame >= CARD_IN && frame < CARD_OUT ? (
            <div
              style={{
                position: "absolute",
                left: 18,
                top: 150,
                width: 560,
                transformOrigin: "top left",
                transform: `scale(${cardScale})`,
                opacity: Math.min(cardIn, cardOut),
              }}
            >
              <RedditPostCard post={{ ...DEFAULT_POST, showBody: false }} width={560} />
            </div>
          ) : null}
          <Captions frame={frame} />
          <Waveform frame={frame} />
        </AbsoluteFill>
      </div>
    </AbsoluteFill>
  );
};
