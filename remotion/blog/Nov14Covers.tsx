// Assets for the November 14 pages:
// - TikTokPlatformOg: OG card for /for/tiktok. Three real CreatVid renders the
//   page shows (UGC product ad, Reddit story over gameplay, 3D talking piggy
//   bank) in phones, with a schedule card that mirrors what CreatVid sends to
//   TikTok (time, visibility, the AI-generated disclosure). No TikTok logo.
// - AiCartoonOg: OG card for /videos/ai-cartoon, with the four cartoon samples
//   the page shows, each tagged with its look.
// - ProductVideoOg / AiAnimalOg: OG cards for /videos/ai-product-video and
//   /videos/ai-animal (render.sh nov-14b), same layout with their samples.
// Posters are the live originals on R2 (the web copies render.sh nov-14 makes
// aren't uploaded yet when the cards render), so this needs internet.
// Relative imports only.
import { AbsoluteFill, Img } from "remotion";
import { BODY, C, DISPLAY } from "./theme";

const MEDIA = "https://media.creatvid.com/assets";
const MONO = "JetBrains Mono, monospace";

export type Nov14OgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

export function Backdrop({ at }: { at: string }): React.ReactElement {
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

export function OgCopy({ eyebrow, title, accent, subtitle, width }: Nov14OgProps & { width: number }): React.ReactElement {
  const at = title.indexOf(accent);
  return (
    <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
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
        {eyebrow}
      </span>
      <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 62, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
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
    </div>
  );
}

export function Phone({ src, w, h, gold, label }: { src: string; w: number; h: number; gold?: boolean; label?: string }): React.ReactElement {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div
        style={{
          width: w,
          height: h,
          borderRadius: Math.round(w * 0.15),
          overflow: "hidden",
          border: `2px solid ${gold ? C.goldMuted : C.borderStrong}`,
          boxShadow: "0 22px 50px rgba(0,0,0,0.6)",
          background: C.elevated,
        }}
      >
        <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
      {label ? <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 16, color: C.text2 }}>{label}</span> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Platform OG: AI TikTok video generator                              */
/* ------------------------------------------------------------------ */

const TIKTOK_POSTERS = [
  { src: `${MEDIA}/showcase/landing/use-cases/uc-stores.webp?v=1`, label: "UGC" },
  { src: `${MEDIA}/showcase/landing/modes/modes-gameplay.webp?v=1`, label: "Gameplay" },
  { src: `${MEDIA}/showcase/landing/use-cases/uc-coaches.webp?v=1`, label: "3D character" },
];

export const TikTokPlatformOg: React.FC<Nov14OgProps> = (props) => {
  const rows = [
    ["When", "Fri 7:00 PM ET"],
    ["Who can watch", "Everyone"],
    ["AI-generated", "Labeled"],
  ];
  return (
    <AbsoluteFill>
      <Backdrop at="74% 50%" />
      <OgCopy {...props} width={470} />
      <div style={{ position: "absolute", right: 60, top: 0, bottom: 130, display: "flex", alignItems: "center", gap: 14 }}>
        {TIKTOK_POSTERS.map((p, i) => (
          <div key={p.src} style={{ transform: `translateY(${i === 1 ? -26 : 26}px)` }}>
            <Phone src={p.src} w={i === 1 ? 168 : 138} h={i === 1 ? 299 : 245} gold={i === 1} label={p.label} />
          </div>
        ))}
      </div>
      {/* Schedule card: what CreatVid sends to TikTok with every post. */}
      <div
        style={{
          position: "absolute",
          right: 228,
          bottom: 26,
          width: 300,
          padding: "14px 16px",
          borderRadius: 14,
          border: `1px solid ${C.goldMuted}`,
          background: "rgba(6,6,10,0.92)",
          boxShadow: "0 18px 44px rgba(0,0,0,0.6)",
          fontFamily: BODY,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 15, color: C.text }}>
          <span style={{ width: 8, height: 8, borderRadius: 999, background: C.success }} />
          Scheduled to TikTok
        </div>
        {rows.map(([k, v]) => (
          <div key={k} style={{ marginTop: 8, display: "flex", justifyContent: "space-between", fontSize: 14 }}>
            <span style={{ color: C.text3 }}>{k}</span>
            <span style={{ fontFamily: MONO, color: k === "AI-generated" ? C.accent : C.text2 }}>{v}</span>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ */
/* Niche OG: AI cartoon video generator                                */
/* ------------------------------------------------------------------ */

const CARTOON_POSTERS = [
  { src: `${MEDIA}/showcase/landing/hero/hero-3d.webp?v=1`, label: "3D animated" },
  { src: `${MEDIA}/showcase/dashboard/home/home-faceless.webp?v=1`, label: "3D scenes" },
  { src: `${MEDIA}/tools-assets/niche/would-you-rather/sample-1.webp`, label: "Cartoon" },
  { src: `${MEDIA}/tools-assets/niche/kids-stories/sample-1.webp`, label: "Storybook" },
];

export const AiCartoonOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="76% 50%" />
    <OgCopy {...props} width={470} />
    <div style={{ position: "absolute", right: 56, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 14 }}>
      {CARTOON_POSTERS.map((p, i) => (
        <div key={p.src} style={{ transform: `translateY(${i % 2 === 0 ? 18 : -18}px)` }}>
          <Phone src={p.src} w={130} h={231} gold={i === 0} label={p.label} />
        </div>
      ))}
    </div>
  </AbsoluteFill>
);

/* ------------------------------------------------------------------ */
/* Niche OGs: AI product video, AI animal video                        */
/* ------------------------------------------------------------------ */

export function PosterRow({ posters }: { posters: { src: string; label: string }[] }): React.ReactElement {
  return (
    <div style={{ position: "absolute", right: 56, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 14 }}>
      {posters.map((p, i) => (
        <div key={p.src} style={{ transform: `translateY(${i % 2 === 0 ? 18 : -18}px)` }}>
          <Phone src={p.src} w={posters.length > 3 ? 130 : 150} h={posters.length > 3 ? 231 : 267} gold={i === 0} label={p.label} />
        </div>
      ))}
    </div>
  );
}

const PRODUCT_POSTERS = [
  { src: `${MEDIA}/showcase/landing/hero/hero-product-ad.webp?v=1`, label: "Product shot" },
  { src: `${MEDIA}/showcase/landing/modes/modes-3d.webp?v=1`, label: "Brand mascot" },
  { src: `${MEDIA}/tools-assets/for/tiktok/3d-piggy-bank.webp`, label: "App mascot" },
];

export const ProductVideoOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="76% 50%" />
    <OgCopy {...props} width={500} />
    <PosterRow posters={PRODUCT_POSTERS} />
  </AbsoluteFill>
);

const ANIMAL_POSTERS = [
  { src: `${MEDIA}/showcase/landing/modes/modes-ai-clip.webp?v=1`, label: "Wildlife" },
  { src: `${MEDIA}/showcase/landing/hero/hero-ai-clip.webp?v=1`, label: "Fantasy" },
  { src: `${MEDIA}/tools-assets/niche/ai-cartoon/3d-talking-cat.webp`, label: "Talking pet" },
  { src: `${MEDIA}/tools-assets/niche/fun-facts/sample-1.webp`, label: "Animal facts" },
];

export const AiAnimalOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="76% 50%" />
    <OgCopy {...props} width={470} />
    <PosterRow posters={ANIMAL_POSTERS} />
  </AbsoluteFill>
);
