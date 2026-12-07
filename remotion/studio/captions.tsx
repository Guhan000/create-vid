// Studio captions (R1a · A5): three styles from the reference samples.
// - word-pop: 1–3 words, big, the spoken word in gold and popping in
// - phrase: up to 5 words, the spoken word on a highlight
// - subtitles: whole sentences in a box at the bottom, up to two lines
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { EdlCaptionPosition, EdlCaptionSize, EdlCaptionStyle, EdlWord } from "../../lib/engine/edl-types";
import { BODY_FONT } from "./fonts";
import { PALETTE } from "./palette";

type Chunk = { words: EdlWord[]; start: number; end: number };

const ENDS_PHRASE = /[.!?…,;:]["”')]*$/;

/** Words grouped into what is on screen at once. */
export function chunkWords(words: EdlWord[], maxWords: number, maxChars = Infinity): Chunk[] {
  const out: Chunk[] = [];
  let cur: EdlWord[] = [];
  const flush = () => {
    if (cur.length) out.push({ words: cur, start: cur[0].start, end: cur[cur.length - 1].end });
    cur = [];
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length;
    if (prev && (w.start - prev.end > 0.45 || cur.length >= maxWords || chars > maxChars)) flush();
    cur.push(w);
    if (ENDS_PHRASE.test(w.text)) flush();
  }
  flush();
  // Each chunk stays up until the next one starts (short gaps), so captions don't flicker.
  return out.map((c, i) => {
    const next = out[i + 1];
    const end = next && next.start - c.end < 0.6 ? next.start : c.end + 0.25;
    return { ...c, end };
  });
}

/** R4 · E7: the words still shown (captions can be hidden over a clip). */
export function visibleWords(words: EdlWord[], hidden?: string[]): EdlWord[] {
  if (!hidden?.length) return words;
  const off = new Set(hidden);
  return words.filter((w) => !w.clipId || !off.has(w.clipId));
}

/** R4 · E7: where captions sit. "bottom" (or none given) is where R1–R3 put them. */
export function captionPlacement(style: EdlCaptionStyle, position: EdlCaptionPosition | undefined, portrait: boolean): React.CSSProperties {
  if (position === "top") return { top: portrait ? "11%" : "8%" };
  if (position === "middle") return style === "subtitles" ? { top: "44%" } : { top: "40%" };
  return style === "subtitles" ? { bottom: portrait ? "11%" : "7%" } : { top: portrait ? "60%" : "66%" };
}

export const CAPTION_SCALE: Record<EdlCaptionSize, number> = { s: 0.8, m: 1, l: 1.2 };

export const Captions: React.FC<{ style: EdlCaptionStyle; words: EdlWord[]; position?: EdlCaptionPosition; size?: EdlCaptionSize; hidden?: string[] }> = ({ style, words: all, position, size, hidden }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const unit = (Math.min(width, height) / 1080) * CAPTION_SCALE[size ?? "m"];
  const words = visibleWords(all, hidden);
  if (style === "none" || !words.length) return null;
  const chunks = style === "word-pop" ? chunkWords(words, 3, 18) : style === "phrase" ? chunkWords(words, 5, 30) : chunkWords(words, 14, 84);
  const chunk = chunks.find((c) => t >= c.start && t < c.end);
  if (!chunk) return null;
  const portrait = height > width;

  if (style === "subtitles") {
    return (
      <div style={{ position: "absolute", left: "8%", right: "8%", ...captionPlacement(style, position, portrait), display: "flex", justifyContent: "center" }}>
        <div
          style={{
            fontFamily: BODY_FONT,
            fontWeight: 600,
            fontSize: 44 * unit,
            lineHeight: 1.25,
            color: "#fff",
            background: "rgba(0,0,0,0.62)",
            padding: `${10 * unit}px ${22 * unit}px`,
            borderRadius: 10 * unit,
            textAlign: "center",
            maxWidth: "100%",
          }}
        >
          {chunk.words.map((w) => w.text).join(" ")}
        </div>
      </div>
    );
  }

  const active = chunk.words.findIndex((w) => t >= w.start && t < w.end + 0.05);
  const pop = spring({ frame: frame - Math.round(chunk.start * fps), fps, config: { damping: 14, stiffness: 220, mass: 0.6 } });
  const scale = style === "word-pop" ? interpolate(pop, [0, 1], [0.82, 1]) : 1;
  return (
    <div style={{ position: "absolute", left: "6%", right: "6%", ...captionPlacement(style, position, portrait), display: "flex", justifyContent: "center" }}>
      <div
        style={{
          fontFamily: BODY_FONT,
          fontWeight: 900,
          fontSize: (style === "word-pop" ? 84 : 58) * unit,
          lineHeight: 1.12,
          textAlign: "center",
          color: "#fff",
          textTransform: style === "word-pop" ? "uppercase" : "none",
          transform: `scale(${scale})`,
          WebkitTextStroke: style === "word-pop" ? `${6 * unit}px #000` : undefined,
          paintOrder: "stroke fill",
          textShadow: `0 ${4 * unit}px ${14 * unit}px rgba(0,0,0,0.55)`,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: `0 ${16 * unit}px`,
        }}
      >
        {chunk.words.map((w, i) =>
          style === "word-pop" ? (
            <span key={i} style={{ color: i === active ? PALETTE.gold : "#fff" }}>
              {w.text}
            </span>
          ) : (
            <span key={i} style={{ background: i === active ? PALETTE.gold : "transparent", color: i === active ? PALETTE.goldInk : "#fff", borderRadius: 8 * unit, padding: `0 ${8 * unit}px` }}>
              {w.text}
            </span>
          ),
        )}
      </div>
    </div>
  );
};
