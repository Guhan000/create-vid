// Cover loop for "YouTube SEO: How to Rank Videos in Search", plus the OG card
// for the YouTube description generator. The cover holds one search result on
// screen and highlights YouTube's three ranking elements in turn; the quotes
// come from lib/content/youtube-seo.ts and the OG card's description and
// chapters from lib/content/descriptions.ts, so neither can drift from the
// pages. Relative imports only.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { EXAMPLE_CHAPTERS, EXAMPLE_DESCRIPTIONS, EXAMPLE_TOPIC, checkChapters, formatStamp } from "../../lib/content/descriptions";
import { SEARCH_SIGNALS } from "../../lib/content/youtube-seo";
import { BODY, C, DISPLAY } from "./theme";

export const YOUTUBE_SEO_FPS = 30;
const SEGMENT = 96; // 3.2s per element
const FADE = 14;
export const YOUTUBE_SEO_FRAMES = SEGMENT * SEARCH_SIGNALS.length; // 9.6s loop

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const QUERY = "cheap meal prep for the week";
const RESULT = {
  title: "Cheap meal prep for the week: 5 lunches under $20",
  channel: "Budget Kitchen",
  snippet: "How to meal prep cheaply for the whole week, from the shopping list to storing five lunches so they last.",
  chapters: ["0:00 Shopping list", "2:10 Batch cooking", "6:45 Storing it"],
};
const SHORT_QUOTES = ["title, tags, description, and video content", "watch time of a particular video for a particular query", "expertise, authoritativeness, and trustworthiness on a given topic"];

/**
 * How visible element i is at this frame (0..1). Each fades out fully before
 * the next fades in, and the last hands back to the first, so frame 0 and the
 * loop point match.
 */
function weight(i: number, frame: number): number {
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const half = FADE / 2;
  if (i === 0 && frame >= YOUTUBE_SEO_FRAMES - half) {
    return interpolate(frame, [YOUTUBE_SEO_FRAMES - half, YOUTUBE_SEO_FRAMES], [0, 1], CLAMP);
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

/** Gold ring drawn over a region, faded by the element's weight. */
function Ring({ w, inset = -8 }: { w: number; inset?: number }): React.ReactElement {
  return (
    <span
      style={{
        position: "absolute",
        inset,
        borderRadius: 12,
        border: `2px solid ${C.accent}`,
        background: `rgba(229,184,58,${0.06 * w})`,
        opacity: w,
        pointerEvents: "none",
      }}
    />
  );
}

/** Magnifying glass from two shapes, so the cover needs no icon font. */
function SearchIcon(): React.ReactElement {
  return (
    <span style={{ position: "relative", width: 22, height: 22, flexShrink: 0 }}>
      <span style={{ position: "absolute", left: 0, top: 0, width: 15, height: 15, borderRadius: 999, border: `2.5px solid ${C.text3}` }} />
      <span style={{ position: "absolute", left: 14, top: 13, width: 8, height: 2.5, borderRadius: 2, background: C.text3, transform: "rotate(45deg)", transformOrigin: "left center" }} />
    </span>
  );
}

export const YouTubeSeoCover: React.FC = () => {
  const frame = useCurrentFrame();
  const [relevance, engagement, quality] = SEARCH_SIGNALS.map((_, i) => weight(i, frame));
  // The watch-time bar fills while engagement is showing.
  const watched = interpolate(frame, [SEGMENT + 6, SEGMENT * 2 - FADE], [0.18, 0.86], CLAMP);

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* Title */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 420, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>From YouTube&apos;s own help pages</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 70, lineHeight: 1.0, letterSpacing: "-0.03em", color: C.text }}>
          YouTube
          <br />
          <span style={{ color: C.accent }}>SEO</span>
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          What search ranks on: relevance, engagement and quality. And what each one reads.
        </div>
      </div>

      {/* The search result */}
      <div style={{ position: "absolute", right: 80, top: 0, bottom: 0, width: 640, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <div style={{ borderRadius: 22, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", padding: "22px 26px 24px", display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 18px", borderRadius: 999, border: `1px solid ${C.borderStrong}`, background: C.surface }}>
            <SearchIcon />
            <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, color: C.text }}>{QUERY}</span>
          </div>

          <div style={{ display: "flex", gap: 20 }}>
            {/* Thumbnail */}
            <div style={{ position: "relative", width: 220, height: 124, flexShrink: 0, borderRadius: 12, overflow: "hidden", background: `linear-gradient(135deg, rgba(229,184,58,0.2), transparent 70%), ${C.elevated}`, border: `1px solid ${C.border}` }}>
              <span style={{ position: "absolute", left: 14, bottom: 12, fontFamily: DISPLAY, fontWeight: 700, fontSize: 24, lineHeight: 1.05, color: C.text }}>
                5 lunches
                <br />
                <span style={{ color: C.accent }}>$20</span>
              </span>
              <span style={{ position: "absolute", right: 8, bottom: 8, padding: "2px 6px", borderRadius: 4, background: "rgba(0,0,0,0.75)", fontFamily: MONO, fontSize: 13, color: C.text }}>9:12</span>
              {/* Watch time for this search */}
              <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 5, background: "rgba(255,255,255,0.12)", opacity: engagement }}>
                <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${watched * 100}%`, background: C.accent }} />
              </span>
              <Ring w={engagement} inset={0} />
            </div>

            <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
              <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 21, lineHeight: 1.25, color: C.text }}>{RESULT.title}</span>
              <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, color: C.text3 }}>{RESULT.channel}</span>
              <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, lineHeight: 1.4, color: C.text2 }}>{RESULT.snippet}</span>
              <Ring w={relevance} />
            </div>
          </div>

          {/* Chapters */}
          <div style={{ position: "relative", display: "flex", gap: 10 }}>
            {RESULT.chapters.map((c) => (
              <span key={c} style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.elevated, fontFamily: MONO, fontSize: 14, color: C.text2 }}>
                {c}
              </span>
            ))}
            <Ring w={relevance} inset={-6} />
          </div>

          {/* The channel's other videos on the topic */}
          <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 12, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} style={{ width: 56, height: 32, borderRadius: 6, background: i === 0 ? C.goldWash : C.elevated, border: `1px solid ${C.border}` }} />
            ))}
            <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text2 }}>More from {RESULT.channel} on budget cooking</span>
            <Ring w={quality} inset={-6} />
          </div>
        </div>

        {/* Which element is showing, and YouTube's words for it */}
        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          {SEARCH_SIGNALS.map((s, i) => {
            const w = [relevance, engagement, quality][i];
            return (
              <span
                key={s.id}
                style={{
                  padding: "10px 18px",
                  borderRadius: 999,
                  border: `1px solid ${w > 0.5 ? C.goldMuted : C.border}`,
                  background: `rgba(229,184,58,${0.12 * w})`,
                  fontFamily: BODY,
                  fontWeight: 600,
                  fontSize: 19,
                  color: w > 0.5 ? C.text : C.text3,
                }}
              >
                {s.name}
              </span>
            );
          })}
        </div>
        <div style={{ position: "relative", height: 26 }}>
          {SHORT_QUOTES.map((q, i) => (
            <span
              key={q}
              style={{
                position: "absolute",
                inset: 0,
                textAlign: "center",
                opacity: [relevance, engagement, quality][i],
                fontFamily: BODY,
                fontWeight: 500,
                fontSize: 18,
                color: C.text3,
              }}
            >
              &ldquo;{q}&rdquo;
            </span>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type DescriptionOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

const OG_CHAPTERS = checkChapters(EXAMPLE_CHAPTERS).chapters.slice(0, 4);

/** 1200x630 OG card for the description generator: the example's opening, summary start and checked chapters. */
export const DescriptionOg: React.FC<DescriptionOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const at = title.indexOf(accent);
  const example = EXAMPLE_DESCRIPTIONS.long;
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 480, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 60, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
          {title.slice(0, at)}
          <span style={{ color: C.accent }}>{accent}</span>
          {title.slice(at + accent.length)}
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 18, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 500, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
          <div style={{ padding: "14px 22px", borderBottom: `1px dashed ${C.borderStrong}`, fontFamily: MONO, fontSize: 14, letterSpacing: "0.04em", color: C.text3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {EXAMPLE_TOPIC}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "18px 22px" }}>
            <span style={{ alignSelf: "flex-start", padding: "3px 10px", borderRadius: 999, border: `1px solid ${C.goldMuted}`, background: C.goldWash, fontFamily: BODY, fontWeight: 600, fontSize: 14, color: C.text }}>
              Search phrase opening
            </span>
            <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 19, lineHeight: 1.4, color: C.text }}>{example.openings[0].text}</span>
            <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, lineHeight: 1.4, color: C.text3 }}>{example.summary.split(". ")[0]}.</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 7, padding: "14px 22px 18px", borderTop: `1px solid ${C.border}`, fontFamily: MONO, fontSize: 15 }}>
            {OG_CHAPTERS.map((c) => (
              <span key={c.seconds} style={{ color: C.text2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                <span style={{ color: C.accent }}>{formatStamp(c.seconds, false)}</span> {c.label}
              </span>
            ))}
            <span style={{ marginTop: 4, fontFamily: BODY, fontWeight: 600, fontSize: 15, color: C.success }}>✓ Chapters pass YouTube&apos;s rules · 0:00, 3+, 10s each</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
