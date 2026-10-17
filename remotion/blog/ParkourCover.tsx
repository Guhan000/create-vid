// Cover loop for "How to Make Minecraft Parkour Videos in 2026". Real
// Minecraft parkour footage (the R2 gameplay clip, cut down by render.sh) plays
// inside a vertical phone frame that moves through the three layouts from the
// post: full screen with captions, split screen, and a card on top. The
// matching layout lights up on the left. Frame 0 is the complete full-screen
// layout and the card layout hands back to it. Relative imports only.
import { AbsoluteFill, Easing, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

export const PARKOUR_FPS = 30;
const SEGMENT = 96; // 3.2s per layout
const FADE = 12;
const LAYOUTS = [
  { name: "Full screen", meta: "Stories and facts" },
  { name: "Split screen", meta: "Your clip, quiz or chat on top" },
  { name: "Card on top", meta: "Post card for the first 3s" },
];
export const PARKOUR_FRAMES = SEGMENT * LAYOUTS.length; // 9.6s loop
const CAPTIONS = ["THE PARKOUR", "IS THE", "BACKGROUND"];

export type ParkourCoverProps = { gameplaySrc: string };

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const PHONE_W = 330;
const PHONE_H = 586;

/** Opacity of layout i's overlays; the last layout fades out into the first so the loop matches frame 0. */
function layoutOpacity(i: number, frame: number): number {
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const fadeIn = i === 0 ? 1 : interpolate(frame, [start - FADE / 2, start + FADE / 2], [0, 1], CLAMP);
  const fadeOut = interpolate(frame, [end - FADE / 2, end + FADE / 2], [1, 0], CLAMP);
  if (i === 0) {
    // visible at the start, and fading back in over the loop point
    const wrap = interpolate(frame, [PARKOUR_FRAMES - FADE / 2, PARKOUR_FRAMES], [0, 1], CLAMP);
    return Math.max(frame < end + FADE / 2 ? fadeOut : 0, wrap);
  }
  return Math.min(fadeIn, fadeOut);
}

export const ParkourCover: React.FC<ParkourCoverProps> = ({ gameplaySrc }) => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / SEGMENT) % LAYOUTS.length;
  const ease = { ...CLAMP, easing: Easing.inOut(Easing.cubic) };
  // the footage slides down to the bottom half for the split layout, then back
  const videoTop = interpolate(frame, [SEGMENT - 8, SEGMENT + 8, SEGMENT * 2 - 8, SEGMENT * 2 + 8], [0, 50, 50, 0], ease);
  const caption = CAPTIONS[Math.floor((frame % SEGMENT) / 24) % CAPTIONS.length];
  const src = /^https?:/.test(gameplaySrc) ? gameplaySrc : staticFile(gameplaySrc);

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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 36% 60% at 76% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />

      {/* Title and the three layouts */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 600, display: "flex", flexDirection: "column", justifyContent: "center", gap: 32 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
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
            How-to · Gameplay videos
          </span>
          <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 58, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
            How to make <span style={{ color: C.accent }}>Minecraft parkour</span> videos
          </div>
          <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, color: C.text2 }}>Footage you can use. A top layer that&apos;s yours.</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {LAYOUTS.map((l, i) => {
            const on = i === active;
            return (
              <div
                key={l.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  padding: "12px 16px",
                  borderRadius: 14,
                  border: `1px solid ${on ? C.goldMuted : C.border}`,
                  background: on ? C.goldWash : C.surface,
                }}
              >
                <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 16, color: on ? C.accent : C.text3 }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 22, color: on ? C.text : C.text2 }}>{l.name}</span>
                <span style={{ marginLeft: "auto", fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>{l.meta}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* The phone */}
      <div style={{ position: "absolute", right: 110, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div
          style={{
            position: "relative",
            width: PHONE_W,
            height: PHONE_H,
            borderRadius: 30,
            border: `1px solid ${C.borderStrong}`,
            background: C.elevated,
            boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
            overflow: "hidden",
          }}
        >
          {/* top-half content for the split layout */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: "50%",
              background: `linear-gradient(180deg, ${C.surface}, ${C.elevated})`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              opacity: layoutOpacity(1, frame),
            }}
          >
            <div style={{ fontFamily: MONO, fontSize: 13, letterSpacing: "0.08em", textTransform: "uppercase", color: C.accent }}>Would you rather</div>
            {["Read minds for a day", "Be invisible for a day"].map((t, i) => (
              <div
                key={t}
                style={{
                  width: 250,
                  padding: "10px 14px",
                  borderRadius: 12,
                  border: `1px solid ${i === 0 ? C.goldMuted : C.border}`,
                  background: i === 0 ? C.goldWash : C.bg,
                  fontFamily: BODY,
                  fontWeight: 600,
                  fontSize: 17,
                  color: C.text,
                  textAlign: "center",
                }}
              >
                {t}
              </div>
            ))}
          </div>

          {/* the parkour footage */}
          <div style={{ position: "absolute", left: 0, right: 0, top: `${videoTop}%`, bottom: 0, overflow: "hidden" }}>
            <OffthreadVideo src={src} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>

          {/* full screen: big centered captions */}
          <div style={{ position: "absolute", left: 0, right: 0, top: "42%", display: "flex", justifyContent: "center", opacity: layoutOpacity(0, frame) }}>
            <span
              style={{
                fontFamily: DISPLAY,
                fontWeight: 700,
                fontSize: 36,
                letterSpacing: "-0.01em",
                color: C.text,
                WebkitTextStroke: "1.5px #000",
                textShadow: "0 3px 0 #000, 0 0 18px rgba(0,0,0,0.6)",
              }}
            >
              {caption}
            </span>
          </div>

          {/* card on top */}
          <div style={{ position: "absolute", left: 22, right: 22, top: 78, opacity: layoutOpacity(2, frame) }}>
            <div style={{ padding: "14px 16px", borderRadius: 14, background: "#FFFFFF", boxShadow: "0 10px 30px rgba(0,0,0,0.45)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 22, height: 22, borderRadius: 999, background: C.accent }} />
                <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 13, color: C.text3 }}>r/stories · throwaway_tin_box</span>
              </div>
              <div style={{ marginTop: 8, fontFamily: BODY, fontWeight: 600, fontSize: 18, lineHeight: 1.25, color: C.bg }}>
                A stranger texted me about a box under my porch step
              </div>
            </div>
          </div>

          {/* platform buttons zone */}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "18%", background: "linear-gradient(180deg, transparent, rgba(0,0,0,0.55))" }} />
          <div style={{ position: "absolute", left: 20, top: 20, padding: "4px 10px", borderRadius: 999, background: "rgba(0,0,0,0.55)", fontFamily: MONO, fontSize: 13, color: C.text2 }}>
            {LAYOUTS[active].name}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
