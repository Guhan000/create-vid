// Motion graphics for the 2026-10-29 pages:
//  - StatsCover: cover loop for "Short-Form Video Statistics 2026". Four
//    headline stat cards, all on screen from frame 0; a highlight walks from
//    card to card and only the highlighted card's bar and source line change,
//    so the loop point never blinks.
//  - VsOg, AlternativesOg, ShortsPlatformOg: 1200x630 social cards for
//    /compare/creatvid-vs-revid, /alternatives/revid and /for/youtube-shorts.
// Every number is read from lib/content, so a card can't disagree with its
// page. Relative imports only (this bundle has no "@/" alias).
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { AbsoluteFill, Img, interpolate, useCurrentFrame } from "remotion";
import { CREATVID, OTHER_TOOLS, REVID } from "../../lib/content/competitors";
import { getStat } from "../../lib/content/stats/short-form-video";
import { BODY, C, DISPLAY } from "./theme";

const MONO = loadMono("normal", { weights: ["700"], subsets: ["latin"] }).fontFamily;
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = (x: number): number => x * x * (3 - 2 * x);

export function Backdrop({ glowX = 68 }: { glowX?: number }): React.ReactElement {
  return (
    <>
      <AbsoluteFill style={{ background: C.bg }} />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
          backgroundSize: "56px 56px",
          maskImage: `radial-gradient(ellipse 70% 70% at ${glowX}% 50%, black, transparent)`,
        }}
      />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 42% 58% at ${glowX}% 50%, rgba(201,162,39,0.16), transparent 70%)` }} />
    </>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }): React.ReactElement {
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

/** Title with one gold word. */
export function Title({ text, accent, size }: { text: string; accent: string; size: number }): React.ReactElement {
  const at = text.indexOf(accent);
  return (
    <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: size, lineHeight: 1.03, letterSpacing: "-0.03em", color: C.text }}>
      {at < 0 ? (
        text
      ) : (
        <>
          {text.slice(0, at)}
          <span style={{ color: C.accent }}>{accent}</span>
          {text.slice(at + accent.length)}
        </>
      )}
    </div>
  );
}

/* ── Stats cover ─────────────────────────────────────────────────────── */

export const STATS_FPS = 30;
const STEP = 66; // 2.2s per card
const COVER_STATS = ["shorts-daily-views", "instagram-mau", "us-tiktok", "reels-watch-time"].map(getStat);
export const STATS_FRAMES = STEP * COVER_STATS.length; // 8.8s loop

const SHORT_LABEL: Record<string, string> = {
  "shorts-daily-views": "daily YouTube Shorts views",
  "instagram-mau": "monthly Instagram users",
  "us-tiktok": "of US adults use TikTok",
  "reels-watch-time": "Reels watch time, US, year on year",
};

function StatCard({ id, figure, asOf, origin, on }: { id: string; figure: string; asOf: string; origin: string; on: number }): React.ReactElement {
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 26,
        borderRadius: 18,
        background: C.surface,
        border: `1px solid ${on > 0.01 ? `rgba(229,184,58,${0.2 + on * 0.35})` : C.border}`,
        boxShadow: on > 0.01 ? `0 0 ${40 * on}px rgba(229,184,58,${0.12 * on})` : "none",
        overflow: "hidden",
      }}
    >
      <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 64, lineHeight: 1, letterSpacing: "-0.03em", color: C.text }}>{figure}</span>
      <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 19, lineHeight: 1.3, color: C.text2 }}>{SHORT_LABEL[id]}</span>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ height: 4, borderRadius: 999, background: C.elevated, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${on * 100}%`, background: C.accent, borderRadius: 999 }} />
        </div>
        <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 13, letterSpacing: "0.06em", textTransform: "uppercase", color: C.text3 }}>
          {asOf} · {origin}
        </span>
      </div>
    </div>
  );
}

export const StatsCover: React.FC = () => {
  const frame = useCurrentFrame();
  const active = Math.floor(frame / STEP) % COVER_STATS.length;
  const t = frame - active * STEP;
  // The highlight rises over 0.4s, holds, and fades out over the last 0.4s of its step,
  // so frame 0 and the last frame both show no highlight and the loop is seamless.
  const level = (i: number): number => (i === active ? ease(interpolate(t, [0, 12, STEP - 12, STEP], [0, 1, 1, 0], CLAMP)) : 0);
  return (
    <AbsoluteFill>
      <Backdrop glowX={70} />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 400, display: "flex", flexDirection: "column", justifyContent: "center", gap: 20 }}>
        <Eyebrow>2026 · Every figure sourced</Eyebrow>
        <Title text="Short-form video statistics" accent="statistics" size={62} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          Shorts, TikTok and Reels, traced to the company or study that published each number.
        </div>
      </div>
      <div style={{ position: "absolute", right: 72, top: 92, bottom: 92, width: 680, display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr", gap: 18 }}>
        {COVER_STATS.map((s, i) => (
          <StatCard key={s.id} id={s.id} figure={s.figure} asOf={s.asOf} origin={s.source.label.split(":")[0].split(" (")[0].split(",")[0]} on={level(i)} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ── Social cards ────────────────────────────────────────────────────── */

export type OgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

function OgFrame({ eyebrow, title, accent, subtitle, children }: OgProps & { children: React.ReactNode }): React.ReactElement {
  return (
    <AbsoluteFill>
      <Backdrop glowX={72} />
      <div style={{ position: "absolute", left: 76, top: 0, bottom: 0, width: 470, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <Title text={title} accent={accent} size={64} />
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, width: 540, display: "flex", alignItems: "center" }}>{children}</div>
    </AbsoluteFill>
  );
}

const growth = REVID.plans[0];

export type VsOgRow = { label: string; us: string; them: string };
export type VsOgProps = OgProps & { competitor?: string; rows?: VsOgRow[] };

/** CreatVid vs a competitor: four real rows from the comparison table (Revid's by default). */
export const VsOg: React.FC<VsOgProps> = ({ competitor = "Revid", rows: given, ...props }) => {
  const rows = given ?? [
    { label: "Entry price", us: `$${CREATVID.starter.monthlyPrice}/mo`, them: `$${growth.monthly}/mo` },
    { label: "Posts to", us: CREATVID.publishTo.join(" + "), them: `${REVID.publishTo.length} apps` },
    { label: "Video length", us: "30–90 s", them: "Multi-minute" },
    { label: "Voice languages", us: CREATVID.voiceLanguages, them: REVID.voiceLanguages },
  ];
  const cell = { fontFamily: BODY, fontWeight: 600, fontSize: 19, color: C.text } as const;
  return (
    <OgFrame {...props}>
      <div style={{ width: "100%", borderRadius: 20, border: `1px solid ${C.borderStrong}`, background: C.surface, overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr 1fr", padding: "16px 22px", background: C.elevated, fontFamily: MONO, fontWeight: 700, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: C.text3 }}>
          <span />
          <span style={{ color: C.accent }}>CreatVid</span>
          <span>{competitor}</span>
        </div>
        {rows.map((r, i) => (
          <div key={r.label} style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr 1fr", padding: "20px 22px", borderTop: i ? `1px solid ${C.border}` : "none", alignItems: "center" }}>
            <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 17, color: C.text3 }}>{r.label}</span>
            <span style={cell}>{r.us}</span>
            <span style={{ ...cell, color: C.text2 }}>{r.them}</span>
          </div>
        ))}
      </div>
    </OgFrame>
  );
};

/** Slugs on the Revid alternatives page, in page order after CreatVid. */
const REVID_PICKS = ["autoshorts", "crayo", "invideo", "faceless-video", "fliki"];

export type AlternativesOgProps = OgProps & { picks?: string[] };

/** An alternatives page: CreatVid plus the page's picks with their entry prices (Revid's by default). */
export const AlternativesOg: React.FC<AlternativesOgProps> = ({ picks: slugs = REVID_PICKS, ...props }) => {
  const tools = slugs.map((slug) => OTHER_TOOLS.find((t) => t.slug === slug)).filter((t) => t !== undefined);
  const picks = [
    { name: "CreatVid", price: `$${CREATVID.starter.monthlyPrice}/mo`, ours: true },
    ...tools.map((t) => ({
      name: t.name,
      // No entry price on the site: say "Free plan" only when there really is one.
      price: t.startingPrice ? t.startingPrice.label.replace("/month", "/mo").replace(" per seat", "") : t.freePlan.startsWith("Free") ? "Free plan" : "Price on site",
      ours: false,
    })),
  ];
  return (
    <OgFrame {...props}>
      <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 10 }}>
        {picks.map((p, i) => (
          <div
            key={p.name}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "14px 20px",
              borderRadius: 14,
              background: C.surface,
              border: `1px solid ${p.ours ? C.goldMuted : C.border}`,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 15, color: C.text3, width: 22 }}>{i + 1}.</span>
              <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 21, color: C.text }}>{p.name}</span>
            </span>
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 17, color: p.ours ? C.accent : C.text2 }}>{p.price}</span>
          </div>
        ))}
      </div>
    </OgFrame>
  );
};

export type ShortsOgProps = OgProps & { posterA: string; posterB: string };

/** YouTube Shorts platform page: two real CreatVid renders in phone frames. */
export const ShortsPlatformOg: React.FC<ShortsOgProps> = ({ posterA, posterB, ...props }) => {
  const phone = (src: string, offset: number): React.ReactElement => (
    <div style={{ width: 228, height: 405, borderRadius: 26, padding: 7, background: C.elevated, border: `1px solid ${C.borderStrong}`, marginTop: offset, boxShadow: "0 30px 70px rgba(0,0,0,0.55)" }}>
      <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 20 }} />
    </div>
  );
  return (
    <OgFrame {...props}>
      <div style={{ width: "100%", display: "flex", justifyContent: "center", gap: 24 }}>
        {phone(posterA, -30)}
        {phone(posterB, 40)}
      </div>
    </OgFrame>
  );
};
