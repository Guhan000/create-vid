"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { preload } from "react-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, TrendingUp, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { LoginButton } from "../LoginButton";
import type { Sample } from "./landing-samples";
import { SHOWCASE } from "./showcase-samples";
import { PlatformMark } from "./PlatformMark";
import { HERO_CHIPS, SHOW_SAMPLE_RESULTS } from "./results-data";

/*
 * Hero showcase: the modes as phones in a 3D carousel (Gameplay left out on
 * purpose; it reuses existing footage elsewhere). The center
 * phone plays its clip (sound on demand) and names the mode with a button
 * into it; side phones show their poster only, so just one video loads at a
 * time. It turns on its own (pauses on hover, focus, off screen, or with the
 * pause button) and can be swiped, dragged, clicked or driven with ← →.
 * Clips: the unique hero set in showcase-samples.ts.
 */

type Slide = {
  id: string;
  mode: string;
  niche: string;
  sample: Sample;
  createPath: string;
  cta: string;
};

const SLIDES: readonly Slide[] = [
  { id: "ai-scenes", mode: "AI Scenes", niche: "History story", sample: SHOWCASE.hero.aiScenes, createPath: "/dashboard/create/faceless", cta: "Make an AI Scenes video" },
  { id: "ugc", mode: "UGC", niche: "Product ad", sample: SHOWCASE.hero.ugc, createPath: "/dashboard/create/ugc", cta: "Make a UGC ad" },
  { id: "3d-character", mode: "3D Character", niche: "Explainer", sample: SHOWCASE.hero.character, createPath: "/dashboard/create/3d-character", cta: "Make a 3D character video" },
  { id: "ai-film", mode: "AI Film", niche: "Short film", sample: SHOWCASE.hero.film, createPath: "/dashboard/create/ai-film", cta: "Make an AI film" },
  { id: "ai-clip", mode: "AI Clip", niche: "Seedance · Kling · Wan · Grok", sample: SHOWCASE.hero.aiClip, createPath: "/dashboard/create/ai-clip", cta: "Make an AI clip" },
  { id: "product-ad", mode: "AI Clip", niche: "Product ad", sample: SHOWCASE.hero.productAd, createPath: "/dashboard/create/ai-clip", cta: "Make an AI product ad" },
  { id: "stock", mode: "Stock footage", niche: "Facts & travel", sample: SHOWCASE.hero.stock, createPath: "/dashboard/create/faceless", cta: "Make a stock footage video" },
  { id: "moving", mode: "Moving image", niche: "Lore & mystery", sample: SHOWCASE.hero.moving, createPath: "/dashboard/create/faceless", cta: "Make a moving image video" },
];

/** How long a slide stays before turning: muted clips are short loops; with sound on, let it play. */
const MUTED_DWELL_MS = 6500;
const SOUND_DWELL_MS = 20000;

function subscribeReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const reducedMotionNow = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function formatChip(value: number, compact: boolean): string {
  return compact
    ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)
    : value.toLocaleString("en-US");
}

/** Position of slide i relative to the center, wrapped around the ring. */
function offsetOf(i: number, center: number, n: number): number {
  return ((i - center + n + Math.floor(n / 2)) % n) - Math.floor(n / 2);
}

export function HeroCarousel(): React.ReactElement {
  // The first slide's poster is the page's largest paint (LCP): fetch it first.
  // The side phones' posters load at low priority behind it.
  preload(SLIDES[0].sample.poster, { as: "image", fetchPriority: "high" });
  const n = SLIDES.length;
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(true);
  const reduced = useSyncExternalStore(subscribeReducedMotion, reducedMotionNow, () => false);
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  /** True for a moment after a drag, so the click that ends it doesn't also pick a phone. */
  const justDragged = useRef(false);

  const go = useCallback((i: number) => setIndex(((i % n) + n) % n), [n]);
  const holding = paused || hovered || focused || !inView || reduced;

  // Turn on a timer while nobody is looking at a phone.
  useEffect(() => {
    if (holding) return;
    const timer = window.setTimeout(() => go(index + 1), muted ? MUTED_DWELL_MS : SOUND_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [index, holding, muted, go]);

  // Stop everything while the carousel is off screen or the tab is hidden.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let visible = true;
    let onScreen = true;
    const update = (): void => setInView(visible && onScreen);
    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    io.observe(el);
    const onVisibility = (): void => {
      visible = document.visibilityState === "visible";
      update();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Center clip: play while visible, follow the sound toggle.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
    if (inView && !paused) void video.play().catch(() => undefined);
    else video.pause();
  }, [index, muted, inView, paused]);

  const active = SLIDES[index];
  const chip = HERO_CHIPS[active.id];
  const showChip = chip && (chip.verified || SHOW_SAMPLE_RESULTS);

  return (
    <div
      id="showcase"
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Sample videos, one per CreatVid mode"
      tabIndex={0}
      className="cv-animate-fade-up relative mx-auto mt-10 max-w-[1100px] scroll-mt-24 outline-none focus-visible:rounded-2xl focus-visible:ring-2 focus-visible:ring-cv-accent sm:mt-14"
      style={{ animationDelay: "0.4s" }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          go(index + 1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          go(index - 1);
        }
      }}
    >
      {/* floor glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-6 left-1/2 h-40 w-[80%] -translate-x-1/2"
        style={{ background: "radial-gradient(ellipse at center, rgba(201,162,39,0.2), transparent 70%)" }}
      />

      {/* Stage: an invisible phone sets the height; the real phones are placed around the center. */}
      <div
        className="relative touch-pan-y select-none [perspective:1600px]"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, moved: false };
        }}
        onPointerMove={(e) => {
          if (drag.current && Math.abs(e.clientX - drag.current.x) > 8) drag.current.moved = true;
        }}
        onPointerUp={(e) => {
          const start = drag.current;
          drag.current = null;
          if (!start) return;
          if (start.moved) {
            justDragged.current = true;
            window.setTimeout(() => {
              justDragged.current = false;
            }, 0);
          }
          const dx = e.clientX - start.x;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <div aria-hidden className="invisible mx-auto aspect-[9/16] w-[46vw] max-w-[210px] sm:w-[220px] sm:max-w-none lg:w-[248px]" />
        {SLIDES.map((slide, i) => {
          const off = offsetOf(i, index, n);
          const dist = Math.abs(off);
          const isCenter = off === 0;
          return (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${n}: ${slide.mode}`}
              aria-hidden={!isCenter}
              className={cn(
                "absolute left-1/2 top-0 aspect-[9/16] w-[46vw] max-w-[210px] overflow-hidden rounded-2xl border bg-cv-bg-card sm:w-[220px] sm:max-w-none lg:w-[248px]",
                "transition-[transform,opacity,filter] duration-700 ease-cv motion-reduce:transition-none",
                isCenter
                  ? "border-cv-gold-muted shadow-[0_28px_70px_rgba(0,0,0,0.6),0_0_0_1px_var(--cv-gold-muted)]"
                  : "border-white/10 shadow-xl",
              )}
              style={{
                transform: `translateX(${-50 + off * 64}%) translateZ(${-dist * 90}px) rotateY(${off * -24}deg) scale(${isCenter ? 1 : 1 - dist * 0.07})`,
                zIndex: 20 - dist,
                opacity: dist > 3 ? 0 : 1 - dist * 0.16,
                filter: isCenter ? "none" : `brightness(${1 - dist * 0.2})`,
              }}
            >
              {isCenter ? (
                <video
                  key={slide.id}
                  ref={videoRef}
                  src={slide.sample.video}
                  poster={slide.sample.poster}
                  muted
                  autoPlay
                  playsInline
                  preload="metadata"
                  disablePictureInPicture
                  aria-label={slide.sample.label}
                  className="absolute inset-0 h-full w-full object-cover"
                  onEnded={(e) => {
                    if (holding) {
                      e.currentTarget.currentTime = 0;
                      void e.currentTarget.play().catch(() => undefined);
                    } else go(index + 1);
                  }}
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- small first-frame poster from R2
                <img
                  src={slide.sample.poster}
                  alt=""
                  width={360}
                  height={640}
                  loading={dist <= 1 ? "eager" : "lazy"}
                  fetchPriority="low"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              )}

              {/* Side phones: click to bring to the center (ignored right after a drag). */}
              {!isCenter && dist <= 3 ? (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={`Show ${slide.mode}`}
                  className="absolute inset-0 cursor-pointer"
                  onClick={() => {
                    if (!justDragged.current) go(i);
                  }}
                />
              ) : null}

              {isCenter ? (
                <>
                  <span className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/45 to-transparent" />
                  <button
                    type="button"
                    aria-pressed={!muted}
                    aria-label={muted ? "Turn sound on" : "Turn sound off"}
                    onClick={() => setMuted((m) => !m)}
                    className="absolute right-2.5 top-2.5 z-10 flex size-9 items-center sm:right-3 sm:top-3 sm:size-10 justify-center rounded-full bg-cv-accent text-cv-accent-ink shadow-lg transition-transform duration-base hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
                  </button>
                  {showChip ? (
                    <span className="pointer-events-none absolute left-2.5 top-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/55 px-2 py-1 sm:left-3 sm:px-2.5 font-mono text-caption font-semibold text-white backdrop-blur-md tabular-nums">
                      <PlatformMark platform={chip.platform} />
                      {chip.prefix}
                      {formatChip(chip.value, chip.compact)}
                      <span className="hidden font-medium text-white/75 sm:inline">{chip.unit}</span>
                      {chip.trend ? <TrendingUp className="size-3.5 text-cv-success" aria-hidden /> : null}
                    </span>
                  ) : null}
                </>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Center caption + controls */}
      <div className="relative mt-6 flex flex-col items-center gap-3 sm:mt-8">
        <p aria-live="polite" className="text-center">
          <span className="font-display text-section font-semibold tracking-tight text-cv-text-primary">{active.mode}</span>
          <span className="text-body text-cv-text-tertiary"> · {active.niche}</span>
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Previous mode"
            onClick={() => go(index - 1)}
            className="flex size-9 items-center justify-center rounded-full border border-cv-border-strong text-cv-text-secondary transition-colors duration-base hover:border-cv-gold-muted hover:text-cv-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <LoginButton
            nextPath={active.createPath}
            className="h-9 w-auto gap-1.5 whitespace-nowrap rounded-full border border-cv-border-strong bg-cv-bg-elevated px-4 text-label font-semibold text-cv-text-primary hover:border-cv-gold-muted md:w-auto"
          >
            {active.cta}
            <ArrowRight className="size-3.5 text-cv-accent" aria-hidden />
          </LoginButton>
          <button
            type="button"
            aria-label="Next mode"
            onClick={() => go(index + 1)}
            className="flex size-9 items-center justify-center rounded-full border border-cv-border-strong text-cv-text-secondary transition-colors duration-base hover:border-cv-gold-muted hover:text-cv-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Choose a mode">
            {SLIDES.map((slide, i) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Show ${slide.mode}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => go(i)}
                className="flex h-6 items-center justify-center px-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent"
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-[width,background-color] duration-base",
                    i === index ? "w-5 bg-cv-accent" : "w-1.5 bg-cv-border-strong",
                  )}
                />
              </button>
            ))}
          </div>
          {!reduced ? (
            <button
              type="button"
              aria-label={paused ? "Play carousel" : "Pause carousel"}
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
              className="flex size-6 items-center justify-center rounded-full text-cv-text-tertiary transition-colors hover:text-cv-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent"
            >
              {paused ? <Play className="size-3" aria-hidden /> : <Pause className="size-3" aria-hidden />}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
