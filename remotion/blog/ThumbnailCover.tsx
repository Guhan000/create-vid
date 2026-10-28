// Cover loop for "YouTube Thumbnail Size", plus the OG card for the thumbnail
// preview tool. The cover shrinks one sample thumbnail from its upload size to
// the phone feed, the Home page and the Up next column, then grows it back;
// sizes come from lib/content/thumbnails.ts, so the cover can't disagree with
// the post or the tool. Relative imports only.
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { FILE_LIMITS, SURFACES, THUMB_FORMATS } from "../../lib/content/thumbnails";
import { BODY, C, DISPLAY } from "./theme";

export const THUMB_FPS = 30;
const HOLD = 54; // 1.8s on each size
const MOVE = 18; // 0.6s between sizes

const MONO = loadMono("normal", { weights: ["700"], subsets: ["latin"] }).fontFamily;
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const width = (id: string): number => SURFACES.find((s) => s.id === id)!.width;
const V = THUMB_FORMATS.video;

// The upload is drawn at 560 px; the rest at their real CSS widths.
const STAGES = [
  { w: 560, name: "Upload", size: `${V.recommended.w} × ${V.recommended.h}` },
  { w: width("mobile"), name: "Phone feed", size: `~${width("mobile")} px wide` },
  { w: width("home"), name: "Home page", size: `~${width("home")} px wide` },
  { w: width("upnext"), name: "Up next", size: `~${width("upnext")} px wide` },
];
const STEP = HOLD + MOVE;
export const THUMB_FRAMES = STEP * STAGES.length; // 9.6s loop

// Colors of the sample thumbnail (lib/tools/youtube-mock.ts DEMO_THUMB).
const DEMO = { from: "#0B3B4A", to: "#081521", glow: "rgba(64,196,214,0.35)", number: "#FFD43B", word: "#FFFFFF", heart: "#FF4D5E" };

/** Width at this frame: hold each stage, then ease to the next; the last eases back to the first. */
function widthAt(frame: number): { w: number; stage: number; mix: number } {
  const i = Math.floor(frame / STEP) % STAGES.length;
  const t = frame - i * STEP;
  const next = (i + 1) % STAGES.length;
  const mix = interpolate(t, [HOLD, STEP], [0, 1], { ...CLAMP, easing: (x) => x * x * (3 - 2 * x) });
  return { w: STAGES[i].w + (STAGES[next].w - STAGES[i].w) * mix, stage: i, mix };
}

function Heart({ size }: { size: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.1 5.3 3 1.7-1.9 3.2-3 5.3-3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill={DEMO.heart} />
    </svg>
  );
}

/** The sample thumbnail at `w` px wide, with its length badge. */
export function DemoThumbnail({ w, radius = 14 }: { w: number; radius?: number }): React.ReactElement {
  const h = (w * 9) / 16;
  return (
    <div
      style={{
        position: "relative",
        width: w,
        height: h,
        borderRadius: radius,
        overflow: "hidden",
        background: `radial-gradient(ellipse 60% 70% at 72% 50%, ${DEMO.glow}, transparent 70%), linear-gradient(135deg, ${DEMO.from}, ${DEMO.to})`,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: `0 ${w * 0.07}px`,
        boxSizing: "border-box",
        boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", fontFamily: DISPLAY, fontWeight: 700, lineHeight: 0.82, letterSpacing: "-0.03em" }}>
        <span style={{ color: DEMO.number, fontSize: h * 0.48 }}>3</span>
        <span style={{ color: DEMO.word, fontSize: h * 0.22 }}>HEARTS</span>
      </div>
      {/* One big heart, centred, so the length badge's corner stays clear. */}
      <Heart size={h * 0.52} />
      <span
        style={{
          position: "absolute",
          right: Math.max(4, w * 0.012),
          bottom: Math.max(4, w * 0.012),
          padding: "1px 5px",
          borderRadius: 4,
          background: "rgba(0,0,0,0.8)",
          color: "#FFFFFF",
          fontFamily: BODY,
          fontWeight: 600,
          fontSize: Math.max(12, w * 0.032),
        }}
      >
        8:42
      </span>
    </div>
  );
}

function Backdrop(): React.ReactElement {
  return (
    <>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 70% at 68% 50%, black, transparent)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 42% 58% at 70% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
    </>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }): React.ReactElement {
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

export const ThumbnailSizeCover: React.FC = () => {
  const frame = useCurrentFrame();
  const { w, stage, mix } = widthAt(frame);
  const labelOpacity = (i: number): number => (i === stage ? 1 - mix : i === (stage + 1) % STAGES.length ? mix : 0);

  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 400, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>2026 rules · Videos · Shorts</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, lineHeight: 1.02, letterSpacing: "-0.03em", color: C.text }}>
          YouTube
          <br />
          thumbnail <span style={{ color: C.accent }}>size</span>
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          Upload at {V.recommended.w} × {V.recommended.h}, up to {FILE_LIMITS.desktopMb} MB. Then check it at {width("upnext")} px, the smallest it shows.
        </div>
      </div>

      {/* The thumbnail, centred in a fixed box so it shrinks in place. */}
      <div style={{ position: "absolute", right: 80, top: 0, bottom: 0, width: 600, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28 }}>
        <div style={{ height: (560 * 9) / 16, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <DemoThumbnail w={w} radius={w < 200 ? 8 : 14} />
        </div>
        <div style={{ position: "relative", width: 360, height: 70 }}>
          {STAGES.map((s, i) => (
            <div key={s.name} style={{ position: "absolute", inset: 0, opacity: labelOpacity(i), display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
              <span style={{ fontFamily: MONO, fontSize: 14, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>{s.name}</span>
              <span style={{ fontFamily: MONO, fontSize: 28, fontWeight: 700, color: i === STAGES.length - 1 ? C.accent : C.text }}>{s.size}</span>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type ThumbnailOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the preview tool: the sample on a Home card and in Up next. */
export const ThumbnailToolOg: React.FC<ThumbnailOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const at = title.indexOf(accent);
  const lines = (widths: string[]): React.ReactElement => (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
      {widths.map((wd, i) => (
        <span key={i} style={{ height: 11, width: wd, borderRadius: 999, background: "#272727" }} />
      ))}
    </div>
  );
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 440, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 62, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
          {title.slice(0, at)}
          <span style={{ color: C.accent }}>{accent}</span>
          {title.slice(at + accent.length)}
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 19, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
      </div>
      <div
        style={{
          position: "absolute",
          right: 64,
          top: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
        }}
      >
        <div style={{ width: 460, padding: 22, borderRadius: 20, background: "#0F0F0F", border: `1px solid ${C.borderStrong}`, display: "flex", flexDirection: "column", gap: 16 }}>
          <DemoThumbnail w={416} />
          <div style={{ display: "flex", gap: 12 }}>
            <span style={{ width: 36, height: 36, borderRadius: 999, background: "#272727", flexShrink: 0 }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 19, color: "#F1F1F1", lineHeight: 1.3 }}>Why an octopus has three hearts (and blue blood)</span>
              <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, color: "#AAAAAA" }}>Deep Facts · 48K views · 2 days ago</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start", borderTop: `1px solid ${C.border}`, paddingTop: 16 }}>
            <DemoThumbnail w={168} radius={8} />
            {lines(["92%", "70%", "45%"])}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
