// Cover loop for "Vertical Video Size for TikTok, Reels & Shorts", plus the
// OG card for the safe zone checker. The cover shades one app's safe zone at
// a time on a 1080x1920 frame, then all three combined; every number comes
// from lib/content/video-specs.ts, so the cover can't disagree with the post
// or the tool. Relative imports only.
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import {
  COMBINED_SAFE,
  ELEMENT_PRESETS,
  FRAME,
  SAFE_PLATFORMS,
  SAFE_ZONES,
  hitsFor,
  safeRectForView,
  zonesFor,
  zonesForView,
  type Rect,
  type SafeViewId,
} from "../../lib/content/video-specs";
import { BODY, C, DISPLAY } from "./theme";

export const VIDEO_SIZE_FPS = 30;
const SEGMENT = 84; // 2.8s per view
const FADE = 14;

const MONO = loadMono("normal", { weights: ["700"], subsets: ["latin"] }).fontFamily;
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
// Channel colors from app/globals.css (--cv-channel-*).
const CHANNEL: Record<SafeViewId, string> = { tiktok: "#4CC6E6", instagram: "#D6417F", youtube: "#FF4D4D", all: C.accent };
const DANGER = "rgba(255, 138, 132, 0.30)";
const DANGER_EDGE = "rgba(255, 138, 132, 0.55)";

const VIEWS: { id: SafeViewId; name: string; length: string }[] = [
  { id: "tiktok", name: SAFE_ZONES.tiktok.name, length: "Up to 10 min" },
  { id: "instagram", name: SAFE_ZONES.instagram.name, length: "3 min (Reels)" },
  { id: "youtube", name: SAFE_ZONES.youtube.name, length: "Up to 3 min" },
  { id: "all", name: "All three", length: "3 min or less" },
];
export const VIDEO_SIZE_FRAMES = SEGMENT * VIEWS.length; // 11.2s loop

/**
 * How visible view i is at this frame (0..1). Each fades out before the next
 * fades in, and the last hands back to the first, so frame 0 and the loop
 * point match.
 */
function weight(i: number, frame: number): number {
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const half = FADE / 2;
  if (i === 0 && frame >= VIDEO_SIZE_FRAMES - half) {
    return interpolate(frame, [VIDEO_SIZE_FRAMES - half, VIDEO_SIZE_FRAMES], [0, 1], CLAMP);
  }
  if (frame < start - half || frame >= end) return 0;
  if (frame < start) return interpolate(frame, [start - half, start], [0, 1], CLAMP);
  return interpolate(frame, [end - FADE, end - half], [1, 0], CLAMP);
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

const box = (r: Rect, scale: number): React.CSSProperties => ({ position: "absolute", left: r.x * scale, top: r.y * scale, width: r.w * scale, height: r.h * scale });

/** A 9:16 phone frame `height` px tall with one view's zones, at `opacity`. */
function ZoneLayer({ view, scale, opacity }: { view: SafeViewId; scale: number; opacity: number }): React.ReactElement {
  return (
    <div style={{ position: "absolute", inset: 0, opacity }}>
      {zonesForView(view).map((z, i) => (
        <div key={i} style={{ ...box(z, scale), background: DANGER, boxShadow: `inset 0 0 0 1px ${DANGER_EDGE}` }} />
      ))}
      <div style={{ ...box(safeRectForView(view), scale), border: `3px dashed ${CHANNEL[view]}`, boxSizing: "border-box" }} />
    </div>
  );
}

function Phone({ height, children }: { height: number; children: React.ReactNode }): React.ReactElement {
  const width = (height * FRAME.w) / FRAME.h;
  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        borderRadius: 22,
        overflow: "hidden",
        border: `1px solid ${C.borderStrong}`,
        background: `linear-gradient(180deg, ${C.elevated}, #08080C)`,
        boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
      }}
    >
      {children}
    </div>
  );
}

/** Stacked layers that cross-fade in place. */
function Swap({ items, weights, style }: { items: React.ReactNode[]; weights: number[]; style?: React.CSSProperties }): React.ReactElement {
  return (
    <div style={{ position: "relative", ...style }}>
      {items.map((node, i) => (
        <div key={i} style={{ position: "absolute", inset: 0, opacity: weights[i], display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {node}
        </div>
      ))}
    </div>
  );
}

export const VideoSizeCover: React.FC = () => {
  const frame = useCurrentFrame();
  const weights = VIEWS.map((_, i) => weight(i, frame));
  const PHONE_H = 560;
  const scale = PHONE_H / FRAME.h;

  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 430, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>2026 specs · TikTok · Reels · Shorts</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, lineHeight: 1.02, letterSpacing: "-0.03em", color: C.text }}>
          Vertical
          <br />
          video <span style={{ color: C.accent }}>size</span>
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          One 1080 × 1920 file for all three apps, and the {COMBINED_SAFE.w} × {COMBINED_SAFE.h} area none of them covers.
        </div>
      </div>

      <div style={{ position: "absolute", right: 90, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 36 }}>
        {/* Frame with rulers */}
        <div style={{ position: "relative", paddingLeft: 34, paddingTop: 30 }}>
          <div style={{ position: "absolute", left: 34, right: 0, top: 4, textAlign: "center", fontFamily: MONO, fontSize: 15, fontWeight: 700, color: C.text3 }}>1080</div>
          <div
            style={{
              position: "absolute",
              left: -2,
              top: 30,
              height: PHONE_H,
              width: 30,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: MONO,
              fontSize: 15,
              fontWeight: 700,
              color: C.text3,
              writingMode: "vertical-rl",
              transform: "rotate(180deg)",
            }}
          >
            1920
          </div>
          <Phone height={PHONE_H}>
            {VIEWS.map((v, i) => (
              <ZoneLayer key={v.id} view={v.id} scale={scale} opacity={weights[i]} />
            ))}
          </Phone>
        </div>

        {/* What the current view means */}
        <Swap
          weights={weights}
          style={{ width: 300, height: 300 }}
          items={VIEWS.map((v) => {
            const s = safeRectForView(v.id);
            return (
              <div key={v.id} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: BODY, fontWeight: 600, fontSize: 26, color: C.text }}>
                  <span style={{ width: 12, height: 12, borderRadius: 999, background: CHANNEL[v.id] }} />
                  {v.name}
                </span>
                {[
                  { k: "Size", v: "1080 × 1920" },
                  { k: "Safe area", v: `${s.w} × ${s.h}` },
                  { k: "Length", v: v.length },
                ].map((row) => (
                  <div key={row.k} style={{ display: "flex", flexDirection: "column", gap: 4, borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
                    <span style={{ fontFamily: MONO, fontSize: 14, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>{row.k}</span>
                    <span style={{ fontFamily: MONO, fontSize: 28, fontWeight: 700, color: row.k === "Safe area" ? C.accent : C.text }}>{row.v}</span>
                  </div>
                ))}
              </div>
            );
          })}
        />
      </div>
    </AbsoluteFill>
  );
};

export type SafeZoneOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the checker: the combined zones with a covered caption and a clear title block. */
export const SafeZoneOg: React.FC<SafeZoneOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const at = title.indexOf(accent);
  const PHONE_H = 480;
  const scale = PHONE_H / FRAME.h;
  const boxes = ELEMENT_PRESETS.filter((p) => p.id === "title" || p.id === "caption").map((p) => ({
    ...p,
    covered: SAFE_PLATFORMS.filter((pl) => hitsFor(p.rect, zonesFor(pl)).length > 0).length,
  }));
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 420, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
          {title.slice(0, at)}
          <span style={{ color: C.accent }}>{accent}</span>
          {title.slice(at + accent.length)}
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 19, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 28 }}>
        <Phone height={PHONE_H}>
          <ZoneLayer view="all" scale={scale} opacity={1} />
          {boxes.map((b) => (
            <div
              key={b.id}
              style={{
                ...box(b.rect, scale),
                borderRadius: 6,
                border: `3px solid ${b.covered ? "#FF8A84" : C.success}`,
                background: b.covered ? "rgba(255,138,132,0.22)" : "rgba(95,226,122,0.18)",
                boxSizing: "border-box",
              }}
            />
          ))}
        </Phone>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 230 }}>
          {boxes.map((b) => (
            <div key={b.id} style={{ display: "flex", flexDirection: "column", gap: 4, borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
              <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 22, color: C.text }}>{b.label}</span>
              <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 18, color: b.covered ? "#FF8A84" : C.success }}>
                {b.covered ? `Covered on ${b.covered} of 3 apps` : "Clear on all three"}
              </span>
            </div>
          ))}
          {SAFE_PLATFORMS.map((p) => (
            <span key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: BODY, fontWeight: 500, fontSize: 17, color: C.text2 }}>
              <span style={{ width: 10, height: 10, borderRadius: 999, background: CHANNEL[p.id] }} />
              {p.name}
            </span>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
