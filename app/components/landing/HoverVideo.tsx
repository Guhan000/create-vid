"use client";

import type { Sample } from "./landing-samples";
import { cn } from "@/lib/utils";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Poster-first sample clip. Only the small poster loads up front; the video
 * element is created on first hover (mouse) or tap (touch) and plays muted
 * while hovered / until tapped again. `inViewAutoplay` instead plays while the
 * tile is on screen (used by the CTA reel) - still never before it is visible.
 * `active` hands play/pause to the parent instead (e.g. a card whose caption
 * sits outside the video but should still start it on hover or focus).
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

  const play = (): void => {
    wantPlay.current = true;
    if (!armed) {
      setArmed(true);
      return; // effect below starts playback once the element exists
    }
    const v = videoRef.current;
    if (!v) return;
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

  // Parent-controlled playback (only when `active` is passed).
  useEffect(() => {
    if (active === undefined) return;
    if (active) play();
    else if (wantPlay.current) pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play/pause read refs only
  }, [active]);

  useEffect(() => {
    if (!inViewAutoplay) return;
    const el = rootRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      ([entry]) => (entry.isIntersecting ? play() : pause()),
      { rootMargin: "100px" },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- observer owns play/pause
  }, [inViewAutoplay]);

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
          onClick={() => (playing ? pause() : play())}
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
