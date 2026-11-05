"use client";

import { HoverVideo } from "./HoverVideo";
import { SAMPLES, type Sample } from "./landing-samples";
import { PlatformMark } from "./PlatformMark";
import { HERO_CHIPS, SHOW_SAMPLE_RESULTS, type HeroChip } from "./results-data";
import { cn } from "@/lib/utils";
import { TrendingUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/* ── Phone fan - the hero visual. Poster first, video on hover / tap. ── */

/** Staggered load sequence for the hero - matches LandingHero's enter(). */
const ENTER_DELAY: React.CSSProperties = { animationDelay: "0.4s" };

type FanPhone = {
  sample: Sample;
  mode: string;
  /** Badge text on narrow phones (<640px). */
  short: string;
  rot: number;
  /** Drop as a % of the phone's own height, so the fan scales with its width. */
  y: number;
  /** Fluid % of the row below xl (overlapping stack; bigger + deeper overlap on phones), fixed px from xl. */
  w: string;
  /** Stacking order: centre on top, then the inner pair, then the outer pair. */
  z: number;
  center?: boolean;
};

// One per generator type (two for faceless), outer → centre → outer.
const FAN: readonly FanPhone[] = [
  { sample: SAMPLES.talking, mode: "3D character", short: "3D", rot: -14, y: 15, z: 1, w: "w-[25%] sm:w-[21%] xl:w-[172px]" },
  { sample: SAMPLES.stock, mode: "Faceless · Stock", short: "Stock", rot: -7, y: 4, z: 2, w: "w-[28%] sm:w-[22.5%] xl:w-[190px]" },
  { sample: SAMPLES.facelessAi, mode: "Faceless · AI Scenes", short: "Faceless", rot: 0, y: 0, z: 3, w: "w-[33%] sm:w-[26%] xl:w-[222px]", center: true },
  { sample: SAMPLES.avatar, mode: "UGC", short: "UGC", rot: 7, y: 4, z: 2, w: "w-[28%] sm:w-[22.5%] xl:w-[190px]" },
  { sample: SAMPLES.gameplay, mode: "Gameplay", short: "Gameplay", rot: 14, y: 15, z: 1, w: "w-[25%] sm:w-[21%] xl:w-[172px]" },
];

function HeroPhone({ phone }: { phone: FanPhone }): React.ReactElement {
  return (
    <HoverVideo
      sample={phone.sample}
      priority={phone.center}
      className={cn(
        "aspect-[9/16] w-full rounded-lg border sm:rounded-xl",
        // smaller play button on phones, where each phone is ~95-120px wide
        "[&_button>span]:size-9 sm:[&_button>span]:size-11",
        phone.center
          ? "border-cv-gold-muted shadow-[0_24px_60px_rgba(0,0,0,0.55),0_0_0_1px_var(--cv-gold-muted)]"
          : "border-white/12 shadow-lg",
      )}
    >
      <span className="pointer-events-none absolute left-1.5 top-1.5 z-1 max-w-[calc(100%-0.75rem)] truncate rounded-xs border border-white/15 bg-black/55 px-1 py-px font-mono text-[10px] font-semibold text-white sm:left-2.5 sm:top-2.5 sm:max-w-[calc(100%-1.25rem)] sm:px-1.5 sm:py-0.5 sm:text-caption">
        <span className="sm:hidden">{phone.short}</span>
        <span className="hidden sm:inline">{phone.mode}</span>
      </span>
    </HoverVideo>
  );
}

/* ── Result chips: one floating proof chip per phone ── */

/** Where each chip sits on its phone (outer-left → outer-right). Outer chips hide on phones. */
const CHIP_POS: readonly string[] = [
  "max-sm:hidden left-0 top-[58%] -translate-x-[38%]",
  "max-sm:hidden left-0 top-[30%] -translate-x-[46%]",
  "left-1/2 top-0 -translate-x-1/2 -translate-y-[60%]",
  "max-sm:hidden right-0 top-[26%] translate-x-[46%]",
  "max-sm:hidden right-0 top-[58%] translate-x-[38%]",
];

function formatCount(n: number, compact: boolean): string {
  const v = Math.round(n);
  return compact
    ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v)
    : v.toLocaleString("en-US");
}

/** Renders the final number (server, no-JS, reduced motion), then counts up from 0 once on load. */
function CountUp({ value, compact, delayMs }: { value: number; compact: boolean; delayMs: number }): React.ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const duration = 1400;
    const start = performance.now() + delayMs;
    el.textContent = formatCount(0, compact);
    const tick = (now: number): void => {
      const p = Math.min(1, Math.max(0, (now - start) / duration));
      el.textContent = formatCount(value * (1 - (1 - p) ** 3), compact);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, compact, delayMs]);
  return <span ref={ref}>{formatCount(value, compact)}</span>;
}

function ResultChip({ chip, index, rot }: { chip: HeroChip; index: number; rot: number }): React.ReactElement {
  const delay = 0.9 + index * 0.12;
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute z-10 cv-animate-fade-up inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-cv-border-strong bg-cv-bg-elevated/85 px-2.5 py-1 font-mono text-caption font-semibold text-cv-text-primary shadow-lg backdrop-blur-md tabular-nums sm:px-3 sm:py-1.5",
        CHIP_POS[index],
      )}
      // Counter-rotate so every chip reads level whatever the phone's tilt.
      style={{ animationDelay: `${delay}s`, rotate: `${-rot}deg` }}
    >
      <PlatformMark platform={chip.platform} />
      <span>
        {chip.prefix}
        <CountUp value={chip.value} compact={chip.compact} delayMs={delay * 1000} />
      </span>
      <span className="font-medium text-cv-text-secondary">{chip.unit}</span>
      {chip.trend ? <TrendingUp className="size-3.5 text-cv-success" aria-hidden /> : null}
    </span>
  );
}

/**
 * The tilted fan at every size. Below xl the phones are % of the row and
 * overlap like a stacked hand, so all five (plus their rotated corners) stay
 * on screen at any width. From xl up: fixed widths, side by side.
 * Phones only: the phone last tapped (or hovered) jumps to the top of the stack.
 */
export function HeroFan(): React.ReactElement {
  const [active, setActive] = useState<number | null>(null);
  // Sample chips render in development only (see results-data.ts).
  const chips = HERO_CHIPS.map((c) => (c && (c.verified || SHOW_SAMPLE_RESULTS) ? c : null));
  return (
    <div
      id="showcase"
      className="cv-animate-fade-up relative mx-auto mt-10 scroll-mt-24 sm:mt-16 sm:max-w-[1000px]"
      style={ENTER_DELAY}
      aria-label="Sample videos: faceless, UGC, gameplay and 3D character"
    >
      {/* floor glow under the fan (gradient only - no filter cost) */}
      <div
        className="pointer-events-none absolute -bottom-10 left-1/2 h-32 w-[90%] -translate-x-1/2 sm:h-48 sm:w-[80%]"
        style={{ background: "radial-gradient(ellipse at center, rgba(201,162,39,0.18), transparent 70%)" }}
        aria-hidden
      />
      <ul className="mx-auto flex max-w-[720px] justify-center pb-[10%] sm:pb-[9%] lg:max-w-[860px] xl:max-w-none xl:pb-12">
        {FAN.map((f, i) => (
          <li
            key={f.mode}
            className={cn(
              "relative z-(--z) -mx-[5.5%] flex-none sm:-mx-[2%] xl:mx-0",
              f.w,
              active === i && "max-sm:z-10",
            )}
            style={
              {
                "--z": f.z,
                transform: `translateY(${f.y}%) rotate(${f.rot}deg)`,
              } as React.CSSProperties
            }
            onPointerDown={() => setActive(i)}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") setActive(i);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setActive(null);
            }}
          >
            <div
              className={cn(
                "cv-float-sm relative transition-transform duration-base",
                active === i && "max-sm:scale-[1.06]",
              )}
              style={{ animationDelay: `${i * 0.7}s`, animationDuration: `${5 + (i % 2)}s` }}
            >
              <HeroPhone phone={f} />
              {chips[i] ? <ResultChip chip={chips[i]} index={i} rot={f.rot} /> : null}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-1 font-mono text-caption text-cv-text-tertiary sm:hidden">
        Tap a video to play
      </p>
    </div>
  );
}
