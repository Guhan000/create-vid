// Assets for the November 12 pages:
// - AiVideosCover: cover loop for "How to Make AI Videos". The six kinds of AI
//   video light up one by one on the left while a phone on the right plays a
//   real CreatVid render of that kind (the showcase clips). Frame 0 is
//   complete (title, list and the first clip on screen); only the highlight
//   and the clip change, so the loop point is just another cut.
// - AiStoryOg: OG card for /videos/ai-story, with the four real story samples
//   the page shows (horror, mystery, Bible, bedtime).
// - VideoPromptOg: OG card for the AI Video Prompt Generator, with its first
//   example prompt broken into the parts the generator writes.
// Relative imports only.
import { AbsoluteFill, Img, OffthreadVideo, Sequence, interpolate, useCurrentFrame } from "remotion";
import { EXAMPLE_PROMPTS, EXAMPLE_TARGET, TARGET_BY_ID } from "../../lib/content/video-prompts";
import { BODY, C, DISPLAY } from "./theme";

const MONO = "JetBrains Mono, monospace";
const MEDIA = "https://media.creatvid.com/assets";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export type Nov12OgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

function Backdrop({ at = "70% 50%" }: { at?: string }): React.ReactElement {
  return (
    <>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: `radial-gradient(ellipse 70% 70% at ${at}, black, transparent)`,
        }}
      />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 42% 60% at ${at}, rgba(201,162,39,0.16), transparent 70%)` }} />
    </>
  );
}

function Pill({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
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
      {children}
    </span>
  );
}

function Accented({ title, accent }: { title: string; accent: string }): React.ReactElement {
  const at = title.indexOf(accent);
  if (at < 0) return <>{title}</>;
  return (
    <>
      {title.slice(0, at)}
      <span style={{ color: C.accent }}>{accent}</span>
      {title.slice(at + accent.length)}
    </>
  );
}

function OgCopy({ eyebrow, title, accent, subtitle, width = 520 }: Nov12OgProps & { width?: number }): React.ReactElement {
  return (
    <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
      <Pill>{eyebrow}</Pill>
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 62, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
        <Accented title={title} accent={accent} />
      </div>
      <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Blog cover: How to Make AI Videos                                   */
/* ------------------------------------------------------------------ */

export const AI_VIDEOS_FPS = 30;
const PER_KIND = 45; // 1.5s per kind
/** The showcase clips fade up from black in their first ~0.2s; start each past that. */
const CLIP_OFFSET = 12;

const KINDS = [
  { name: "Narrated faceless", src: `${MEDIA}/showcase/landing/hero/hero-ai-scenes.mp4?v=1` },
  { name: "AI presenter", src: `${MEDIA}/showcase/landing/hero/hero-ugc.mp4?v=1` },
  { name: "3D character", src: `${MEDIA}/showcase/landing/hero/hero-3d.mp4?v=1` },
  { name: "Story + gameplay", src: `${MEDIA}/showcase/dashboard/home/home-gameplay.mp4?v=1` },
  { name: "AI film", src: `${MEDIA}/showcase/landing/hero/hero-ai-film.mp4?v=1` },
  { name: "AI clip", src: `${MEDIA}/showcase/landing/hero/hero-ai-clip.mp4?v=1` },
];

export const AI_VIDEOS_FRAMES = PER_KIND * KINDS.length; // 9s loop

/** 0..1 highlight for kind i: on for its whole slot (so frame 0 shows the first lit), fading out at the end. */
function kindOn(i: number, frame: number): number {
  const start = i * PER_KIND;
  if (frame < start || frame >= start + PER_KIND) return 0;
  return interpolate(frame, [start + PER_KIND - 6, start + PER_KIND], [1, 0.4], CLAMP);
}

export const AiVideosCover: React.FC = () => {
  const frame = useCurrentFrame();
  const PHONE_W = 306;
  const PHONE_H = 544;
  return (
    <AbsoluteFill style={{ fontFamily: BODY }}>
      <Backdrop at="72% 52%" />

      {/* Left: title + the six kinds */}
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 620, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 }}>
        <Pill>How-to · All six kinds</Pill>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 68, lineHeight: 1.02, letterSpacing: "-0.02em", color: C.text }}>
          How to make
          <br />
          <span style={{ color: C.accent }}>AI videos</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8 }}>
          {KINDS.map((k, i) => {
            const on = kindOn(i, frame) > 0.5;
            return (
              <div
                key={k.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "15px 16px",
                  borderRadius: 12,
                  border: `1px solid ${on ? C.goldMuted : C.border}`,
                  background: on ? C.goldWash : C.surface,
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: MONO,
                    fontSize: 14,
                    fontWeight: 700,
                    background: on ? C.accent : C.elevated,
                    color: on ? C.accentInk : C.text2,
                  }}
                >
                  {i + 1}
                </span>
                <span style={{ fontSize: 22, fontWeight: 600, color: on ? C.text : C.text2 }}>{k.name}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: a phone playing the highlighted kind */}
      <div style={{ position: "absolute", right: 110, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div
          style={{
            width: PHONE_W,
            height: PHONE_H,
            borderRadius: 32,
            overflow: "hidden",
            border: `2px solid ${C.borderStrong}`,
            boxShadow: "0 28px 70px rgba(0,0,0,0.6)",
            background: C.elevated,
            position: "relative",
          }}
        >
          {KINDS.map((k, i) => (
            <Sequence key={k.name} from={i * PER_KIND} durationInFrames={PER_KIND} layout="none">
              <OffthreadVideo src={k.src} trimBefore={CLIP_OFFSET} muted style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            </Sequence>
          ))}
          <div
            style={{
              position: "absolute",
              left: 14,
              top: 14,
              padding: "6px 12px",
              borderRadius: 999,
              background: "rgba(6,6,10,0.72)",
              border: `1px solid ${C.borderStrong}`,
              fontFamily: BODY,
              fontWeight: 600,
              fontSize: 15,
              color: C.text,
            }}
          >
            Made in CreatVid
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Niche OG: AI story video generator                                  */
/* ------------------------------------------------------------------ */

const STORY_SAMPLES = [
  { slug: "horror-story", label: "Horror" },
  { slug: "mystery", label: "Mystery" },
  { slug: "bible-stories", label: "Bible" },
  { slug: "kids-stories", label: "Bedtime" },
];

export const AiStoryOg: React.FC<Nov12OgProps> = (props) => {
  const W = 130;
  const H = 231;
  return (
    <AbsoluteFill>
      <Backdrop at="76% 50%" />
      <OgCopy {...props} width={470} />
      <div style={{ position: "absolute", right: 56, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 14 }}>
        {STORY_SAMPLES.map((s, i) => (
          <div key={s.slug} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, transform: `translateY(${i % 2 === 0 ? 18 : -18}px)` }}>
            <div
              style={{
                width: W,
                height: H,
                borderRadius: 20,
                overflow: "hidden",
                border: `2px solid ${i === 0 ? C.goldMuted : C.borderStrong}`,
                boxShadow: "0 22px 50px rgba(0,0,0,0.6)",
                background: C.elevated,
              }}
            >
              <Img src={`${MEDIA}/tools-assets/niche/${s.slug}/sample-1.webp`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 16, color: C.text2 }}>{s.label}</span>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Tool OG: AI video prompt generator                                  */
/* ------------------------------------------------------------------ */

export const VideoPromptOg: React.FC<Nov12OgProps> = (props) => {
  const example = EXAMPLE_PROMPTS[0];
  const [body, audio] = example.prompt.split(/\nAUDIO:\s*/);
  const parts = ["Camera", "Subject", "Action", "Setting", "Light", "Style", "Sound"];
  return (
    <AbsoluteFill>
      <Backdrop at="74% 50%" />
      <OgCopy {...props} />
      <div style={{ position: "absolute", right: 60, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 480, padding: 28, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: C.bg, boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 18, color: C.text }}>{example.angle}</span>
            <span style={{ padding: "4px 12px", borderRadius: 999, border: `1px solid ${C.goldMuted}`, background: C.goldWash, fontFamily: BODY, fontWeight: 600, fontSize: 14, color: C.text }}>
              {TARGET_BY_ID[EXAMPLE_TARGET].label}
            </span>
          </div>
          <p
            style={{
              margin: "14px 0 0",
              fontFamily: BODY,
              fontWeight: 500,
              fontSize: 16,
              lineHeight: 1.5,
              color: C.text2,
              display: "-webkit-box",
              WebkitLineClamp: 5,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {body}
          </p>
          {audio ? (
            <div style={{ marginTop: 14, padding: "8px 12px", borderRadius: 10, border: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 14, color: C.text2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              <span style={{ fontFamily: MONO, fontWeight: 700, color: C.accent, marginRight: 8 }}>AUDIO</span>
              {audio}
            </div>
          ) : null}
          <div style={{ marginTop: 18, paddingTop: 16, borderTop: `2px dashed ${C.borderStrong}`, display: "flex", flexWrap: "wrap", gap: 8 }}>
            {parts.map((p, i) => (
              <span
                key={p}
                style={{
                  padding: "5px 11px",
                  borderRadius: 8,
                  border: `1px solid ${i === 0 ? C.goldMuted : C.border}`,
                  background: i === 0 ? C.goldWash : C.surface,
                  fontFamily: MONO,
                  fontSize: 13,
                  color: i === 0 ? C.text : C.text2,
                }}
              >
                {String(i + 1).padStart(2, "0")} {p}
              </span>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
