// Cover loop for "How to Make Talking Object Videos With AI". Three real
// CreatVid 3D character renders (the showcase clips: piggy bank, cactus,
// avocado) play in phone frames, while the five beats of a talking object bit
// light up one by one on the left. Beat names come from
// lib/content/talking-objects.ts. Frame 0 is complete (title, list and all
// three phones on screen); only the highlight and the clips cycle.
// Relative imports only.
import { AbsoluteFill, OffthreadVideo, interpolate, useCurrentFrame } from "remotion";
import { PIGGY_BANK_BIT, timeBit } from "../../lib/content/talking-objects";
import { BODY, C, DISPLAY } from "./theme";

export const TALKING_OBJECTS_FPS = 30;
const PER_BEAT = 27; // 0.9s per beat
export const TALKING_OBJECTS_FRAMES = PER_BEAT * PIGGY_BANK_BIT.length; // 4.5s loop
/** The clips fade up from black in their first ~0.2s; start each past that. The shortest (cactus) is 5s, so 0.4s + 4.5s fits. */
const CLIP_OFFSET = 12;
const BEATS = timeBit(PIGGY_BANK_BIT).beats;
const sec = (v: number): string => String(Math.round(v));

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const SHOWCASE = "https://media.creatvid.com/assets/showcase";
const PHONES = [
  { src: `${SHOWCASE}/landing/use-cases/uc-coaches.mp4?v=1`, label: "Piggy bank", lift: 0 },
  { src: `${SHOWCASE}/dashboard/home/home-3d.mp4?v=1`, label: "Cactus", lift: -28 },
  { src: `${SHOWCASE}/landing/modes/modes-3d.mp4?v=1`, label: "Avocado", lift: 0 },
];
const PHONE_W = 212;
const PHONE_H = 377;

export type TalkingObjectsCoverProps = { srcs?: string[] };

/** 0..1 highlight for beat i: on from the start of its slot (so frame 0 shows the hook lit), fading out at the end. */
function beatOn(i: number, frame: number): number {
  const start = i * PER_BEAT;
  if (frame < start || frame >= start + PER_BEAT) return 0;
  return interpolate(frame, [start + PER_BEAT - 6, start + PER_BEAT], [1, 0], CLAMP);
}

export const TalkingObjectsCover: React.FC<TalkingObjectsCoverProps> = ({ srcs }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: BODY }}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 70% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 40% 60% at 72% 52%, rgba(201,162,39,0.16), transparent 70%)" }} />

      {/* Left: title + the five beats */}
      <div style={{ position: "absolute", left: 72, top: 92, width: 430, display: "flex", flexDirection: "column", gap: 22 }}>
        <span
          style={{
            alignSelf: "flex-start",
            padding: "6px 14px",
            borderRadius: 999,
            border: `1px solid ${C.borderStrong}`,
            background: C.surface,
            fontWeight: 500,
            fontSize: 18,
            color: C.text2,
          }}
        >
          How-to · 3D character
        </span>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 54, lineHeight: 1.04, letterSpacing: "-0.02em", color: C.text }}>
          Talking <span style={{ color: C.accent }}>object</span> videos
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
          {BEATS.map((b, i) => {
            const on = beatOn(i, frame);
            return (
              <div
                key={b.tag}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "9px 14px",
                  borderRadius: 10,
                  border: `1px solid ${on > 0.5 ? C.goldMuted : C.border}`,
                  background: on > 0.5 ? C.goldWash : C.surface,
                }}
              >
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 999,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: "JetBrains Mono, monospace",
                    fontSize: 14,
                    fontWeight: 700,
                    background: on > 0.5 ? C.accent : C.elevated,
                    color: on > 0.5 ? C.accentInk : C.text2,
                  }}
                >
                  {i + 1}
                </span>
                <span style={{ fontSize: 21, fontWeight: 600, color: on > 0.5 ? C.text : C.text2 }}>{b.tag}</span>
                <span style={{ marginLeft: "auto", fontFamily: "JetBrains Mono, monospace", fontSize: 16, color: on > 0.5 ? C.text2 : C.text3 }}>
                  {sec(b.start)}–{sec(b.end)}s
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: three real renders in phone frames */}
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 22 }}>
        {PHONES.map((p, i) => (
          <div key={p.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, transform: `translateY(${p.lift}px)` }}>
            <div
              style={{
                width: PHONE_W,
                height: PHONE_H,
                borderRadius: 26,
                overflow: "hidden",
                border: `2px solid ${C.borderStrong}`,
                boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
                background: C.elevated,
              }}
            >
              <OffthreadVideo src={srcs?.[i] ?? p.src} trimBefore={CLIP_OFFSET} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>
            <span style={{ fontSize: 17, fontWeight: 600, color: C.text2 }}>{p.label}</span>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
