// Cover loop for "Instagram Bio Ideas: 50 Examples by Account Type", plus the
// OG card for the bio generator. The cover is an Instagram profile header whose
// bio swaps between three of the post's own examples, each with its character
// count against the 150 limit (from lib/content/instagram-bios.ts, so the cover
// can't disagree with the post). Relative imports only.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BIO_PLATFORM_BY_ID, BIO_STYLE_BY_ID, EXAMPLE_BIOS, bioLength } from "../../lib/content/bios";
import { BIO_IDEA_GROUPS, BIO_LIMIT } from "../../lib/content/instagram-bios";
import { BODY, C, DISPLAY } from "./theme";

export const BIO_FPS = 30;
const SEGMENT = 96; // 3.2s per bio
const FADE = 14;

const MONO = "JetBrains Mono, monospace";
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Three examples from the post: who the account is, and its bio. */
const PICKS = [
  { group: "travel", style: "audience", name: "Hana · Family train travel", handle: "trainsandtoddlers", category: "Travel company" },
  { group: "food", style: "clear", name: "Leo · 20-minute vegan", handle: "fiveingredientvegan", category: "Digital creator" },
  { group: "services", style: "lines", name: "Kerry · Dog groomer", handle: "leedsgroomroom", category: "Pet groomer" },
].map((p) => {
  const bio = BIO_IDEA_GROUPS.find((g) => g.id === p.group)?.bios.find((b) => b.style === p.style);
  if (!bio) throw new Error(`Missing bio example: ${p.group}/${p.style}`);
  return { ...p, text: bio.text };
});

export const BIO_FRAMES = SEGMENT * PICKS.length; // 9.6s loop

/**
 * How visible example i is at this frame (0..1). Each fades out fully before
 * the next fades in, and the last hands back to the first, so frame 0 and the
 * loop point match.
 */
function weight(i: number, frame: number): number {
  const start = i * SEGMENT;
  const end = start + SEGMENT;
  const half = FADE / 2;
  if (i === 0 && frame >= BIO_FRAMES - half) {
    return interpolate(frame, [BIO_FRAMES - half, BIO_FRAMES], [0, 1], CLAMP);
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

function Stat({ label }: { label: string }): React.ReactElement {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <div style={{ width: 44, height: 12, borderRadius: 6, background: C.elevated }} />
      <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 15, color: C.text3 }}>{label}</span>
    </div>
  );
}

export const InstagramBioCover: React.FC = () => {
  const frame = useCurrentFrame();
  const weights = PICKS.map((_, i) => weight(i, frame));

  return (
    <AbsoluteFill>
      <Backdrop />
      {/* Title */}
      <div style={{ position: "absolute", left: 88, top: 0, bottom: 0, width: 440, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>50 examples by account type</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 66, lineHeight: 1.02, letterSpacing: "-0.03em", color: C.text }}>
          Instagram
          <br />
          <span style={{ color: C.accent }}>bio</span> ideas
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.4, color: C.text2 }}>
          What you post, who it&apos;s for and why to follow, in 150 characters.
        </div>
      </div>

      {/* Profile header */}
      <div style={{ position: "absolute", right: 96, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ position: "relative", width: 560, height: 430, borderRadius: 24, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)" }}>
          {PICKS.map((p, i) => {
            const used = bioLength(p.text);
            return (
              <div key={p.handle} style={{ position: "absolute", inset: 0, padding: "28px 32px", display: "flex", flexDirection: "column", gap: 18, opacity: weights[i] }}>
                <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 22, color: C.text }}>{p.handle}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
                  <div style={{ width: 88, height: 88, borderRadius: 999, border: `2px solid ${C.goldMuted}`, background: C.elevated }} />
                  <div style={{ display: "flex", flex: 1, justifyContent: "space-around" }}>
                    <Stat label="posts" />
                    <Stat label="followers" />
                    <Stat label="following" />
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 21, color: C.text }}>{p.name}</span>
                  <span style={{ fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>{p.category}</span>
                  <span style={{ marginTop: 4, padding: "12px 14px", borderRadius: 12, border: `1px solid ${C.goldMuted}`, background: "rgba(229,184,58,0.07)", fontFamily: BODY, fontWeight: 500, fontSize: 21, lineHeight: 1.38, color: C.text, whiteSpace: "pre-line" }}>
                    {p.text}
                  </span>
                </div>
                <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: 14 }}>
                  <div style={{ flex: 1, height: 6, borderRadius: 3, background: C.elevated, overflow: "hidden" }}>
                    <div style={{ width: `${(used / BIO_LIMIT) * 100}%`, height: "100%", borderRadius: 3, background: C.accent }} />
                  </div>
                  <span style={{ fontFamily: MONO, fontSize: 17, fontWeight: 700, color: C.text2 }}>
                    {used}/{BIO_LIMIT}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export type BioOgProps = { eyebrow: string; title: string; accent: string; subtitle: string };

/** 1200x630 OG card for the bio generator: one account's Instagram and TikTok bios, each against its limit. */
export const BioOg: React.FC<BioOgProps> = ({ eyebrow, title, accent, subtitle }) => {
  const at = title.indexOf(accent);
  const shown = [
    { platform: "instagram" as const, bio: EXAMPLE_BIOS.instagram.find((b) => b.style === "lines") },
    { platform: "tiktok" as const, bio: EXAMPLE_BIOS.tiktok.find((b) => b.style === "clear") },
  ];
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: 500, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <div style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 60, lineHeight: 1.04, letterSpacing: "-0.03em", color: C.text }}>
          {title.slice(0, at)}
          <span style={{ color: C.accent }}>{accent}</span>
          {title.slice(at + accent.length)}
        </div>
        <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 18, lineHeight: 1.4, color: C.text2 }}>{subtitle}</div>
      </div>
      <div style={{ position: "absolute", right: 64, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
        <div style={{ width: 480, borderRadius: 18, border: `1px solid ${C.borderStrong}`, background: "#08080C", boxShadow: "0 24px 60px rgba(0,0,0,0.55)", overflow: "hidden" }}>
          <div style={{ padding: "14px 22px", borderBottom: `1px solid ${C.border}`, fontFamily: BODY, fontWeight: 500, fontSize: 16, color: C.text3 }}>
            Bios for: <span style={{ color: C.text2, fontWeight: 600 }}>a budget travel account</span>
          </div>
          {shown.map(({ platform, bio }, i) => {
            if (!bio) return null;
            const { name, limit } = BIO_PLATFORM_BY_ID[platform];
            const used = bioLength(bio.text);
            return (
              <div key={platform} style={{ display: "flex", flexDirection: "column", gap: 12, padding: "18px 22px", borderTop: i ? `1px solid ${C.border}` : undefined }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ padding: "4px 12px", borderRadius: 999, border: `1px solid ${C.borderStrong}`, background: C.elevated, fontFamily: BODY, fontWeight: 600, fontSize: 15, color: C.text2 }}>
                    {name} · {BIO_STYLE_BY_ID[bio.style].name}
                  </span>
                  <span style={{ fontFamily: MONO, fontSize: 15, fontWeight: 700, color: C.accent }}>
                    {used}/{limit}
                  </span>
                </div>
                <div style={{ fontFamily: BODY, fontWeight: 500, fontSize: 20, lineHeight: 1.4, color: C.text, whiteSpace: "pre-line" }}>{bio.text}</div>
                <div style={{ height: 5, borderRadius: 3, background: C.elevated, overflow: "hidden" }}>
                  <div style={{ width: `${(used / limit) * 100}%`, height: "100%", borderRadius: 3, background: C.accent }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
