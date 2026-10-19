import { Reveal } from "./Reveal";
import { CAPTION_LOOK_COUNT, CAPTION_STYLES, type CaptionStyle } from "@/lib/captions/styles";
import { Fragment } from "react";

/* Caption specimens rendered from the real render config in
   lib/captions/styles.ts - colour, weight, stroke, shadow and pill all come
   from there, so the landing shows what the renderer will draw. */

const SAMPLE_TEXT: Record<string, string> = {
  tiktok: "this changes it",
  hormozi: "YOU NEED THIS",
  karaoke: "follow along now",
  neon: "GLOW UP",
  minimal: "less is more",
  subtitle: "a clear subtitle line",
  center_bold: "WATCH THIS",
  typewriter: "system online",
};

function Specimen({ style, index }: { style: CaptionStyle; index: number }): React.ReactElement {
  const r = style.render;
  const words = (SAMPLE_TEXT[style.id] ?? style.preview.sample).split(" ");
  const highlight = r.highlightColor ?? r.color;
  // Stroke widths are authored for a 1080px frame; scale down for a ~280px tile.
  const stroke = r.strokeColor && r.strokeWidth ? `${(r.strokeWidth / 4).toFixed(1)}px ${r.strokeColor}` : undefined;
  const animation =
    r.animation === "fade" ? "animate-cv-caption-fade" : "";
  const wordAnim = r.animation === "karaoke" || r.animation === "pop" ? "animate-cv-karaoke" : "";

  return (
    <figure className="group flex flex-col overflow-hidden rounded-lg border border-cv-border bg-cv-bg-elevated transition-colors duration-slow hover:border-cv-border-strong">
      <div
        className="relative flex aspect-[16/10] items-center justify-center px-4"
        style={{ background: style.preview.background }}
        aria-hidden
      >
        {/* faint safe-area guides */}
        <div className="pointer-events-none absolute inset-3 rounded-sm border border-dashed border-white/[0.06]" />
        <div
          className={`relative text-center leading-[1.15] ${animation}`}
          style={{
            fontFamily: r.fontFamily,
            fontWeight: r.fontWeight,
            fontSize: `${Math.round(22 * r.fontSizeFactor)}px`,
            letterSpacing: `${r.letterSpacing}em`,
            textTransform: r.textTransform,
            color: r.color,
            textShadow: r.textShadow ?? undefined,
            WebkitTextStroke: stroke,
            paintOrder: "stroke fill",
            background: r.background ?? undefined,
            padding: r.background ? `${Math.round(r.backgroundPaddingY / 1.6)}px ${Math.round(r.backgroundPaddingX / 1.6)}px` : undefined,
            borderRadius: r.background ? `${r.backgroundRadius}px` : undefined,
            animationDelay: `${index * 0.4}s`,
          }}
        >
          {words.map((w, i) => (
            <Fragment key={`${w}-${i}`}>
              {i > 0 ? " " : null}
              <span
                className={wordAnim}
                style={
                  {
                    "--cv-kara-base": r.color,
                    "--cv-kara-hl": highlight,
                    animationDelay: `${index * 0.25 + i * 0.6}s`,
                  } as React.CSSProperties
                }
              >
                {w}
              </span>
            </Fragment>
          ))}
        </div>
      </div>
      <figcaption className="flex flex-1 flex-col gap-1 border-t border-cv-border px-4 py-3">
        <span className="text-label font-semibold text-cv-text-primary">{style.label}</span>
        <span className="text-caption leading-snug text-cv-text-tertiary">{style.description}</span>
      </figcaption>
    </figure>
  );
}

export function LandingCaptions(): React.ReactElement {
  const styles = CAPTION_STYLES.filter((s) => s.id !== "off");
  return (
    <section
      id="captions"
      className="relative scroll-mt-24 border-y border-cv-border bg-cv-bg-surface px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="captions-heading"
    >
      <div className="mx-auto max-w-[70rem]">
        <Reveal className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2
            id="captions-heading"
            className="max-w-[520px] font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Captions that keep thumbs from scrolling
          </h2>
          <p className="max-w-[400px] text-base leading-relaxed text-cv-text-secondary">
            Every word is transcribed and timed to the voiceover. Pick one of
            {CAPTION_LOOK_COUNT} looks - switch any time before you render.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {styles.map((s, i) => (
            <Reveal key={s.id} delay={(i % 4) * 0.06}>
              <Specimen style={s} index={i} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
