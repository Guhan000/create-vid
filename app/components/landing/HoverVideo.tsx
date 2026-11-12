"use client";

import type { Sample } from "./landing-samples";
import { cn } from "@/lib/utils";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/** Phones and tablets: no hover, so hover-to-play never fires there. */
const TOUCH_QUERY = "(hover: none)";
function subscribeTouch(onChange: () => void): () => void {
  const query = window.matchMedia(TOUCH_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const isTouchOnly = (): boolean => window.matchMedia(TOUCH_QUERY).matches;

/**
 * Poster-first sample clip. Only the small poster loads up front; the video
 * element is created on first hover (mouse) and plays muted while hovered.
 * `inViewAutoplay` instead plays while the tile is on screen (used by the CTA
 * reel) - still never before it is visible. On touch screens (no hover) every
 * clip behaves that way: it plays while on screen, and a tap pauses / resumes
 * it. `active` hands play/pause to the parent on hover devices (e.g. a card
 * whose caption sits outside the video but should still start it on hover).
 */
export function HoverVideo({
  sample,
  className,
  children,
  inViewAutoplay = false,
  priority = false,
  showControl = true,
  active,
}: {
  sample: Sample;
  className?: string;
  children?: React.ReactNode;
  inViewAutoplay?: boolean;
  priority?: boolean;
  showControl?: boolean;
  active?: boolean;
}): React.ReactElement {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [armed, setArmed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const wantPlay = useRef(false);
  /** A tap paused this clip: don't restart it when it scrolls back into view. */
  const userPaused = useRef(false);
  const touchOnly = useSyncExternalStore(subscribeTouch, isTouchOnly, () => false);
  const autoplayInView = inViewAutoplay || touchOnly;

  const play = (): void => {
    wantPlay.current = true;
    if (!armed) {
      setArmed(true);
      return; // effect below starts playback once the element exists
    }
    const v = videoRef.current;
    if (!v) return;
    // Called straight from a tap when the element already exists, which mobile
    // browsers require (Low Power Mode / Data Saver block delayed play()).
    v.muted = true;
    void v.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    );
  };

  const pause = (): void => {
    wantPlay.current = false;
    videoRef.current?.pause();
    setPlaying(false);
  };

  // Start playback right after the lazily-mounted <video> appears.
  useEffect(() => {
    if (armed && wantPlay.current) play();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play reads refs only
  }, [armed]);

  // Parent-controlled playback (only when `active` is passed; hover devices only).
  useEffect(() => {
    if (active === undefined || touchOnly) return;
    if (active) play();
    else if (wantPlay.current) pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play/pause read refs only
  }, [active, touchOnly]);

  useEffect(() => {
    if (!autoplayInView) return;
    const el = rootRef.current;
    if (!el) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The CTA reel keeps its old rule: no motion preference, no autoplay at all.
    if (reducedMotion && inViewAutoplay) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          // Touch: create the <video> before any tap, so a tap can play it directly.
          setArmed(true);
          if (!reducedMotion && !userPaused.current) play();
        } else if (wantPlay.current) {
          pause();
        }
      },
      { rootMargin: "100px" },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- observer owns play/pause
  }, [autoplayInView, inViewAutoplay]);

  return (
    <div
      ref={rootRef}
      className={cn("group/video relative overflow-hidden bg-cv-bg-card", className)}
      data-playing={playing}
      onPointerEnter={(e) => {
        if (!inViewAutoplay && active === undefined && e.pointerType === "mouse") play();
      }}
      onPointerLeave={(e) => {
        if (!inViewAutoplay && active === undefined && e.pointerType === "mouse") pause();
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small first-frame poster from R2 */}
      <img
        src={sample.poster}
        alt=""
        width={360}
        height={640}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
      {armed ? (
        <video
          ref={videoRef}
          src={sample.video}
          poster={sample.poster}
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-slow",
            playing ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}

      {children}

      {showControl && !inViewAutoplay ? (
        <button
          type="button"
          className="absolute inset-0 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-cv-accent"
          aria-label={`${playing ? "Pause" : "Play"} ${sample.label}`}
          onClick={() => {
            if (playing) {
              userPaused.current = true;
              pause();
            } else {
              userPaused.current = false;
              play();
            }
          }}
        >
          <span
            className={cn(
              "flex size-11 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink shadow-md transition duration-base",
              playing ? "scale-90 opacity-0 group-focus-visible/video:opacity-100" : "opacity-95 group-hover/video:scale-105",
            )}
            aria-hidden
          >
            {playing ? (
              <Pause className="h-4 w-4" fill="currentColor" />
            ) : (
              <Play className="ml-0.5 h-4 w-4" fill="currentColor" />
            )}
          </span>
        </button>
      ) : null}
    </div>
  );
}
