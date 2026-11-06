"use client";

import { useEffect, useRef, useState } from "react";
import { SelectedCheck } from "@/app/dashboard/components/create/ui";
import { CAPTION_LOOK_COUNT, CAPTION_STYLES, type CaptionRender } from "@/lib/captions/styles";
import { cn } from "@/lib/utils";
import { STYLE_IMAGES } from "./landing-samples";
import { Reveal } from "./Reveal";

/* One section for both choices that shape how a video looks: the visual
   style and the caption look. A 9:16 monitor shows the pair together, with
   captions drawn from the real render config in lib/captions/styles.ts. */

const FEATURED_STYLE_IDS = [
  "cinematic",
  "anime",
  "claymotion",
  "dark-fantasy",
  "vintage-film",
  "cyberpunk",
  "watercolor",
  "film-noir",
  "3d-animated",
  "pixel-art",
  "comic-book",
  "retro-vhs",
] as const;

const FEATURED_CAPTION_IDS = ["tiktok", "hormozi", "karaoke", "neon", "minimal", "center_bold"] as const;

const FEATURED_STYLES = FEATURED_STYLE_IDS.map((id) => STYLE_IMAGES.find((s) => s.id === id)).filter(
  (s): s is (typeof STYLE_IMAGES)[number] => Boolean(s),
);
const FEATURED_CAPTIONS = FEATURED_CAPTION_IDS.map((id) => CAPTION_STYLES.find((c) => c.id === id)).filter(
  (c): c is (typeof CAPTION_STYLES)[number] => Boolean(c),
);
const MORE_STYLES = STYLE_IMAGES.length - FEATURED_STYLES.length;
const MORE_CAPTIONS = Math.max(CAPTION_LOOK_COUNT - FEATURED_CAPTIONS.length, 0);

const SAMPLE_WORDS = "This one detail changes the whole story".split(" ");
const WORD_MS = 460;

type Scale = (px: number) => string;

/** px values in the render config are authored for a 1080px-wide frame. */
const monitorScale: Scale = (px) => `calc(${px} * 100cqw / 1080)`;
/** Tiles are tiny, so strokes and padding are scaled up to stay legible. */
const tileScale: Scale = (px) => `calc(${px} * 100cqw / 420)`;

/** Splits the sample line into the chunks this caption look shows at once. */
function chunksFor(render: CaptionRender): string[][] {
  const size = Math.min(Math.max(render.maxWordsPerChunk || 3, 1), 4);
  const out: string[][] = [];
  for (let i = 0; i < SAMPLE_WORDS.length; i += size) out.push(SAMPLE_WORDS.slice(i, i + size));
  return out;
}

/** Whether this look marks the spoken word (colour, scale, box or underline). */
function marksActiveWord(render: CaptionRender): boolean {
  return render.animation === "karaoke" || render.animation === "pop" || Boolean(render.activeWordBackground);
}

function lineStyle(render: CaptionRender, scale: Scale, fontSize: string): React.CSSProperties {
  return {
    fontFamily: render.fontFamily,
    fontWeight: render.fontWeight,
    fontSize,
    letterSpacing: `${render.letterSpacing}em`,
    textTransform: render.textTransform,
    color: render.color,
    textShadow: render.textShadow ?? undefined,
    WebkitTextStroke: render.strokeColor && render.strokeWidth ? `${scale(render.strokeWidth)} ${render.strokeColor}` : undefined,
    paintOrder: "stroke fill",
    background: render.background ?? undefined,
    padding: render.background ? `${scale(render.backgroundPaddingY)} ${scale(render.backgroundPaddingX)}` : undefined,
    borderRadius: render.background ? scale(render.backgroundRadius) : undefined,
  };
}

function wordStyle(render: CaptionRender, scale: Scale, on: boolean): React.CSSProperties {
  return {
    marginInline: "0.13em",
    color: on && render.highlightColor ? render.highlightColor : undefined,
    transform: on && render.animation === "pop" ? "scale(1.1)" : undefined,
    background: on && render.activeWordBackground ? render.activeWordBackground : undefined,
    padding: on && render.activeWordBackground ? `0 ${scale(render.activeWordBackgroundPaddingX ?? 12)}` : undefined,
    borderRadius: on && render.activeWordBackground ? scale(render.activeWordBackgroundRadius ?? 12) : undefined,
    textDecoration: on && render.underlineActiveWord ? "underline" : undefined,
  };
}

function CaptionLine({
  render,
  words,
  active,
  scale,
  fontSize,
}: {
  render: CaptionRender;
  words: string[];
  active: number;
  scale: Scale;
  fontSize: string;
}): React.ReactElement {
  const marks = marksActiveWord(render);
  return (
    <div className="leading-[1.15]" style={lineStyle(render, scale, fontSize)}>
      {words.map((word, i) => (
        <span
          key={`${word}-${i}`}
          className="inline-block transition-[color,transform] duration-fast ease-cv"
          style={wordStyle(render, scale, marks && i === active)}
        >
          {word}
        </span>
      ))}
    </div>
  );
}

function MonitorCaption({ render, wordIndex }: { render: CaptionRender; wordIndex: number }): React.ReactElement {
  const chunks = chunksFor(render);
  let start = 0;
  let chunk = chunks[0];
  for (const c of chunks) {
    if (wordIndex < start + c.length) {
      chunk = c;
      break;
    }
    start += c.length;
  }
  return (
    <div
      className="absolute inset-x-[7%] flex -translate-y-1/2 justify-center text-center"
      style={{ top: `${render.positionY * 100}%` }}
    >
      <div key={start} className="motion-safe:animate-[cv-pop_220ms_var(--cv-ease-out)]">
        <CaptionLine
          render={render}
          words={chunk}
          active={wordIndex - start}
          scale={monitorScale}
          fontSize={`calc(100cqh / 18 * ${render.fontSizeFactor})`}
        />
      </div>
    </div>
  );
}

/** Gold ring drawn over a tile's media, so it shows on top of the image. */
function TileRing({ selected }: { selected: boolean }): React.ReactElement {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 rounded-md transition-shadow duration-fast ease-cv",
        selected
          ? "shadow-[inset_0_0_0_2px_var(--cv-accent)]"
          : "shadow-[inset_0_0_0_1px_var(--cv-border)] group-hover:shadow-[inset_0_0_0_1px_var(--cv-border-strong)]",
      )}
    />
  );
}

const tileButton =
  "group relative block w-full overflow-hidden rounded-md bg-cv-bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface";

export function LandingLooks(): React.ReactElement {
  const [styleId, setStyleId] = useState<string>(FEATURED_STYLES[0]?.id ?? "");
  const [captionId, setCaptionId] = useState<string>(FEATURED_CAPTIONS[0]?.id ?? "");
  const [wordIndex, setWordIndex] = useState(0);
  const monitorRef = useRef<HTMLDivElement>(null);

  // Step through the sample line while the monitor is on screen.
  useEffect(() => {
    const el = monitorRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: number | undefined;
    const io = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting) {
        timer = window.setInterval(() => setWordIndex((i) => (i + 1) % SAMPLE_WORDS.length), WORD_MS);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearInterval(timer);
    };
  }, []);

  const style = FEATURED_STYLES.find((s) => s.id === styleId) ?? FEATURED_STYLES[0];
  const caption = FEATURED_CAPTIONS.find((c) => c.id === captionId) ?? FEATURED_CAPTIONS[0];

  return (
    <section
      id="styles"
      className="scroll-mt-24 border-y border-cv-border bg-cv-bg-surface px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="looks-heading"
    >
      <div className="mx-auto grid max-w-page items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-16">
        <Reveal className="flex min-w-0 flex-col gap-10">
          <div className="flex flex-col gap-4">
            <h2
              id="looks-heading"
              className="max-w-[560px] font-display text-[clamp(1.9rem,4.5vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-cv-text-primary [text-wrap:balance]"
            >
              Twenty looks. Pick one, every scene follows.
            </h2>
            <p className="max-w-[560px] text-base leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
              Choose a visual style once and the whole video stays in it: same palette, same light, scene after
              scene. Then pick how the words land. Captions are timed to every spoken word.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-4">
              <h3 id="looks-style-label" className="text-label font-semibold text-cv-text-primary">
                Visual style
              </h3>
              <span className="text-caption text-cv-text-tertiary">+{MORE_STYLES} more in the app</span>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:gap-3 md:grid-cols-6" role="group" aria-labelledby="looks-style-label">
              {FEATURED_STYLES.map((s) => {
                const selected = s.id === style.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={selected}
                    title={s.hint}
                    onClick={() => setStyleId(s.id)}
                    className={tileButton}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- dashboard style thumbnail from R2 */}
                    <img
                      src={s.src}
                      alt=""
                      width={560}
                      height={560}
                      loading="lazy"
                      decoding="async"
                      className="aspect-square w-full object-cover transition-transform duration-slow ease-cv group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/85 to-transparent"
                    />
                    <span className="absolute inset-x-2 bottom-1.5 truncate text-left text-caption font-semibold text-white">
                      {s.name}
                    </span>
                    <TileRing selected={selected} />
                    {selected ? <SelectedCheck className="absolute right-1.5 top-1.5" /> : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-4">
              <h3 id="looks-caption-label" className="text-label font-semibold text-cv-text-primary">
                Captions
              </h3>
              {MORE_CAPTIONS > 0 ? (
                <span className="text-caption text-cv-text-tertiary">+{MORE_CAPTIONS} more in the app</span>
              ) : null}
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3 md:grid-cols-6" role="group" aria-labelledby="looks-caption-label">
              {FEATURED_CAPTIONS.map((c) => {
                const selected = c.id === caption.id;
                const words = c.preview.sample.split(" ");
                return (
                  <div key={c.id} className="flex min-w-0 flex-col gap-2">
                    <button
                      type="button"
                      aria-pressed={selected}
                      aria-label={c.label}
                      onClick={() => setCaptionId(c.id)}
                      className={tileButton}
                    >
                      <span className="relative block aspect-[4/3] [container-type:size]">
                        {/* eslint-disable-next-line @next/next/no-img-element -- dashboard style image from R2 */}
                        <img
                          src={style.src}
                          alt=""
                          width={560}
                          height={560}
                          loading="lazy"
                          decoding="async"
                          className="absolute inset-0 h-full w-full object-cover opacity-55"
                        />
                        <span aria-hidden className="absolute inset-0 bg-black/35" />
                        <span aria-hidden className="absolute inset-x-1 inset-y-0 flex items-center justify-center text-center">
                          <CaptionLine
                            render={c.render}
                            words={words}
                            active={words.length - 1}
                            scale={tileScale}
                            fontSize={`calc(100cqh / 5.6 * ${Math.min(c.render.fontSizeFactor, 1.2)})`}
                          />
                        </span>
                      </span>
                      <TileRing selected={selected} />
                      {selected ? <SelectedCheck className="absolute right-1.5 top-1.5" /> : null}
                    </button>
                    <span
                      aria-hidden
                      className={cn(
                        "truncate text-caption",
                        selected ? "font-semibold text-cv-text-primary" : "text-cv-text-tertiary",
                      )}
                    >
                      {c.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-caption text-cv-text-secondary">{caption.description}</p>
          </div>
        </Reveal>

        <Reveal delay={0.08} className="mx-auto w-full max-w-[22rem]">
          <div
            ref={monitorRef}
            role="img"
            aria-label={`Preview: ${style.name} style with ${caption.label} captions`}
            className="relative aspect-[9/16] w-full overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-card shadow-modal [container-type:size]"
          >
            {FEATURED_STYLES.map((s) => (
              /* eslint-disable-next-line @next/next/no-img-element -- dashboard style image from R2 */
              <img
                key={s.id}
                src={s.src}
                alt=""
                width={560}
                height={560}
                loading="lazy"
                decoding="async"
                className={cn(
                  "absolute inset-0 h-full w-full object-cover transition-opacity duration-slow ease-cv motion-reduce:transition-none",
                  s.id === style.id ? "opacity-100" : "opacity-0",
                )}
              />
            ))}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/40"
            />
            <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2" aria-hidden>
              <span className="rounded-xs bg-black/60 px-2 py-1 text-caption font-medium text-white">{style.name}</span>
              <span className="rounded-xs bg-black/60 px-2 py-1 font-mono text-caption text-white/80">9:16</span>
            </div>
            <div aria-hidden>
              <MonitorCaption render={caption.render} wordIndex={wordIndex} />
            </div>
            <div className="absolute inset-x-4 bottom-4 h-1 overflow-hidden rounded-full bg-white/20" aria-hidden>
              <div
                className="h-full rounded-full bg-white/85 transition-[width] duration-base ease-cv motion-reduce:transition-none"
                style={{ width: `${((wordIndex + 1) / SAMPLE_WORDS.length) * 100}%` }}
              />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
