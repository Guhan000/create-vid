// Cover loop for "120 Would You Rather Questions, Sorted by Mood", plus the OG
// cards for the Would You Rather Generator and the would you rather video page.
// The card is drawn from the same layout numbers as the tool's 1080 × 1920
// download (WYR_CARD), and every question comes from
// lib/content/would-you-rather.ts, so the art can't disagree with the pages.
// Relative imports only.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import {
  EXAMPLE_WYR_SET,
  WYR_CARD,
  WYR_CATEGORY_BY_ID,
  WYR_COLORS,
  WYR_FONT,
  WYR_QUESTION_TOTAL,
  wyrFontSize,
  wyrOption,
  wyrText,
  type WyrQuestion,
} from "../../lib/content/would-you-rather";
import { BODY, C, DISPLAY } from "./theme";

export const WYR_FPS = 30;
const SEGMENT = 96; // 3.2s per question
const FADE = 14;

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Three questions from the post, one each from three lists. */
const PICKS: WyrQuestion[] = [WYR_CATEGORY_BY_ID.funny.questions[1], WYR_CATEGORY_BY_ID.superpowers.questions[0], WYR_CATEGORY_BY_ID.food.questions[4]];

export const WYR_FRAMES = SEGMENT * PICKS.length; // 9.6s loop

/** How visible question i is (0..1); the last hands back to the first, so frame 0 and the loop point match. */
function weight(i: number, frame: number): number {
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const half = FADE / 2;
  if (i === 0 && frame >= WYR_FRAMES - half) {
    return interpolate(frame, [WYR_FRAMES - half, WYR_FRAMES], [0, 1], CLAMP);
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
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 42% 58% at 72% 50%, rgba(201,162,39,0.16), transparent 70%)" }} />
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

/** The text layers of a card (no background), so questions can cross-fade over one set of colors. */
function CardText({ q, width }: { q: WyrQuestion; width: number }): React.ReactElement {
  const s = width / WYR_CARD.frame.w;
  const box = (r: { x: number; y: number; w: number; h: number }, text: string) => (
    <div
      style={{
        position: "absolute",
        left: r.x * s,
        top: r.y * s,
        width: r.w * s,
        height: r.h * s,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        fontFamily: DISPLAY,
        fontWeight: 700,
        fontSize: wyrFontSize(wyrOption(text), r) * s,
        lineHeight: WYR_FONT.lineHeight,
        color: "#FFFFFF",
        textShadow: "0 2px 8px rgba(0,0,0,0.28)",
      }}
    >
      {wyrOption(text)}
    </div>
  );
  return (
    <>
      {box(WYR_CARD.a, q.a)}
      {box(WYR_CARD.b, q.b)}
    </>
  );
}

/** A full card: colors, label, OR badge, and one or more text layers with opacities. */
function Card({ layers, width }: { layers: { q: WyrQuestion; opacity: number }[]; width: number }): React.ReactElement {
  const { frame, seam, cx, label, orRadius } = WYR_CARD;
  const s = width / frame.w;
  return (
    <div style={{ position: "relative", width, height: frame.h * s, borderRadius: 18, overflow: "hidden", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", border: `1px solid ${C.borderStrong}` }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: seam * s, background: WYR_COLORS.a }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: seam * s, background: WYR_COLORS.b }} />
      <div style={{ position: "absolute", left: 0, width: cx * 2 * s, top: label.y * s, height: label.h * s, display: "flex", justifyContent: "center" }}>
        <span
          style={{
            display: "flex",
            alignItems: "center",
            padding: `0 ${36 * s}px`,
            borderRadius: 999,
            background: "rgba(0,0,0,0.22)",
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: 38 * s,
            color: "#FFFFFF",
          }}
        >
          WOULD YOU RATHER
        </span>
      </div>
      {layers.map((l, i) => (
        <div key={i} style={{ position: "absolute", inset: 0, opacity: l.opacity }}>
          <CardText q={l.q} width={width} />
        </div>
      ))}
      <div
        style={{
          position: "absolute",
          left: (cx - orRadius) * s,
          top: (seam - orRadius) * s,
          width: orRadius * 2 * s,
          height: orRadius * 2 * s,
          borderRadius: 999,
          background: WYR_COLORS.or,
          color: WYR_COLORS.orInk,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: DISPLAY,
          fontWeight: 700,
          fontSize: 48 * s,
          boxShadow: "0 6px 18px rgba(0,0,0,0.3)",
        }}
      >
        OR
      </div>
    </div>
  );
}

function Title({ eyebrow, title, accent, subtitle, size }: { eyebrow: string; title: string; accent: string; subtitle: string; size: number }): React.ReactElement {
  const at = title.indexOf(accent);
  return (
    <>
      <Eyebrow>{eyebrow}</Eyebrow>
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: size, lineHeight: 1.03, letterSpacing: "-0.03em", color: C.text }}>
        {at < 0 ? (
          title
        ) : (
          <>
            {title.slice(0, at)}
            <span style={{ color: C.accent }}>{accent}</span>
            {title.slice(at + accent.length)}
          </>
        )}
      </div>
      <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
    </>
  );
}

export const WouldYouRatherCover: React.FC = () => {
  const frame = useCurrentFrame();
  const layers = PICKS.map((q, i) => ({ q, opacity: weight(i, frame) }));
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 96, top: 0, bottom: 0, width: 560, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Title
          eyebrow={`${WYR_QUESTION_TOTAL} questions · 10 lists`}
          title="Would you rather questions"
          accent="Would you rather"
          subtitle="Funny, hard, deep, for kids and for work. Every one balanced so the room splits."
          size={70}
        />
      </div>
      <div style={{ position: "absolute", right: 150, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <Card layers={layers} width={340} />
      </div>
    </AbsoluteFill>
  );
};

export type WyrOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

export const WyrToolOg: React.FC<WyrOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const [first, ...rest] = EXAMPLE_WYR_SET;
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={60} />
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 20 }}>
        <Card layers={[{ q: first, opacity: 1 }]} width={300} />
        <div style={{ width: 250, display: "flex", flexDirection: "column", borderRadius: 16, border: `1px solid ${C.borderStrong}`, background: "#08080C", overflow: "hidden" }}>
          <div style={{ padding: "12px 18px", borderBottom: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 15, color: C.text3 }}>
            Questions about: <span style={{ color: C.text2, fontWeight: 600 }}>space</span>
          </div>
          {rest.slice(0, 3).map((q, i) => (
            <div key={q.a} style={{ display: "flex", gap: 10, padding: "14px 18px", borderTop: i ? `1px solid ${C.border}` : undefined }}>
              <span style={{ fontFamily: MONO, fontSize: 14, fontWeight: 700, color: C.text3 }}>{String(i + 2).padStart(2, "0")}</span>
              <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, lineHeight: 1.4, color: C.text }}>{wyrText(q)}</span>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Rounds of the niche page's example script, as chips beside the card. */
const ROUNDS = ["Hook: pick fast", "Round 1 · 3, 2, 1", "Round 2 · 3, 2, 1", "Round 3 · 3, 2, 1", "Round 4", "Comment your letters"];

export const WyrNicheOg: React.FC<WyrOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const q = WYR_CATEGORY_BY_ID.superpowers.questions[0];
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 520, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Title eyebrow={eyebrow} title={title} accent={accent} subtitle={subtitle} size={60} />
      </div>
      <div style={{ position: "absolute", right: 72, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {ROUNDS.map((r, i) => (
            <span
              key={r}
              style={{
                alignSelf: "flex-end",
                padding: "8px 14px",
                borderRadius: 10,
                border: `1px solid ${i === 1 ? C.goldMuted : C.border}`,
                background: i === 1 ? C.goldWash : C.surface,
                fontFamily: BODY,
                fontWeight: 600,
                fontSize: 16,
                color: i === 1 ? C.text : C.text2,
              }}
            >
              {r}
            </span>
          ))}
        </div>
        <Card layers={[{ q, opacity: 1 }]} width={300} />
      </div>
    </AbsoluteFill>
  );
};
