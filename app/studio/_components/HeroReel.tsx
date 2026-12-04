"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { StudioClip } from "@/lib/studio/showcase";

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(reducedQuery);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * A fanned stack of 9:16 clips: the center one plays, the rest show posters.
 * It advances every few seconds (paused on hover; still with reduced motion).
 */
export function HeroReel({ clips }: { clips: StudioClip[] }) {
  const reduced = useSyncExternalStore(subscribe, () => window.matchMedia(reducedQuery).matches, () => true);
  const [center, setCenter] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = clips.length;

  useEffect(() => {
    if (reduced || paused || n < 2) return;
    const t = setInterval(() => setCenter((c) => (c + 1) % n), 4200);
    return () => clearInterval(t);
  }, [reduced, paused, n]);

  return (
    <div
      aria-hidden
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative mx-auto h-[210px] w-full max-w-[640px] [perspective:1400px] sm:h-[250px]"
    >
      {clips.map((clip, i) => {
        let offset = i - center;
        if (offset > n / 2) offset -= n;
        if (offset < -n / 2) offset += n;
        const abs = Math.abs(offset);
        const hidden = abs > 2;
        const isCenter = offset === 0;
        return (
          <div
            key={clip.video}
            style={{
              transform: `translateX(calc(-50% + ${offset * 118}px)) translateZ(${-abs * 90}px) rotateY(${offset * -16}deg) scale(${isCenter ? 1 : 1 - abs * 0.1})`,
              zIndex: 10 - abs,
              opacity: hidden ? 0 : 1 - abs * 0.22,
            }}
            className="absolute left-1/2 top-0 aspect-[9/16] h-full overflow-hidden rounded-[18px] border border-white/10 bg-st-surface shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            {isCenter && !reduced ? (
              <video key={clip.video} src={clip.video} poster={clip.poster} muted autoPlay loop playsInline preload="metadata" className="size-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- R2 poster
              <img src={clip.poster} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
            )}
            {isCenter ? <div className="pointer-events-none absolute inset-0 rounded-[18px] ring-1 ring-inset ring-st-gold/40" /> : <div className="absolute inset-0 bg-black/35" />}
          </div>
        );
      })}
      <div className="pointer-events-none absolute -bottom-10 left-1/2 h-24 w-[70%] -translate-x-1/2 rounded-[50%] bg-st-gold/20 blur-3xl" />
    </div>
  );
}
