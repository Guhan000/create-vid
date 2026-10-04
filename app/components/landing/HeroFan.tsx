"use client";

import { HoverVideo } from "./HoverVideo";
import { SAMPLES, type Sample } from "./landing-samples";
import { cn } from "@/lib/utils";
import { useState } from "react";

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
  { sample: SAMPLES.talking, mode: "Talking character", short: "Character", rot: -14, y: 15, z: 1, w: "w-[25%] sm:w-[21%] xl:w-[172px]" },
  { sample: SAMPLES.stock, mode: "Faceless · Stock", short: "Stock", rot: -7, y: 4, z: 2, w: "w-[28%] sm:w-[22.5%] xl:w-[190px]" },
  { sample: SAMPLES.facelessAi, mode: "Faceless · Full AI", short: "Faceless", rot: 0, y: 0, z: 3, w: "w-[33%] sm:w-[26%] xl:w-[222px]", center: true },
  { sample: SAMPLES.avatar, mode: "Avatar", short: "Avatar", rot: 7, y: 4, z: 2, w: "w-[28%] sm:w-[22.5%] xl:w-[190px]" },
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

/**
 * The tilted fan at every size. Below xl the phones are % of the row and
 * overlap like a stacked hand, so all five (plus their rotated corners) stay
 * on screen at any width. From xl up: fixed widths, side by side.
 * Phones only: the phone last tapped (or hovered) jumps to the top of the stack.
 */
export function HeroFan(): React.ReactElement {
  const [active, setActive] = useState<number | null>(null);
  return (
    <div
      id="showcase"
      className="cv-animate-fade-up relative mx-auto mt-10 scroll-mt-24 sm:mt-16 sm:max-w-[1000px]"
      style={ENTER_DELAY}
      aria-label="Sample videos: faceless, avatar, gameplay and talking character"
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
                "cv-float-sm transition-transform duration-base",
                active === i && "max-sm:scale-[1.06]",
              )}
              style={{ animationDelay: `${i * 0.7}s`, animationDuration: `${5 + (i % 2)}s` }}
            >
              <HeroPhone phone={f} />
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
