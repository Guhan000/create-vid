"use client";

import { cn } from "@/lib/utils";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Silent looping clip for articles (motion graphics, sample renders).
 * Only the poster loads with the page. The video source is attached the first
 * time the clip scrolls into view, plays while visible and pauses when not.
 * With reduced motion it stays on the poster until the reader presses play.
 */
export function VideoLoop({
  src,
  poster,
  label,
  aspect = "16/9",
  priority = false,
  className,
}: {
  src: string;
  /** Optional: without one, the video's own first frame shows once it's in view. */
  poster?: string;
  /** Describes what the clip shows (used as the accessible name). */
  label: string;
  aspect?: "16/9" | "9/16" | "4/5" | "1/1";
  /** Above the fold: load the poster eagerly. */
  priority?: boolean;
  className?: string;
}): React.ReactElement {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [playing, setPlaying] = useState(false);
  /** The source failed to load (missing file, unsupported codec): stay on the poster. */
  const [failed, setFailed] = useState(false);
  const userPaused = useRef(false);
  const reduced = useRef(false);
  /** Autoplay once mounted: on unless reduced motion, or the reader pressed play. */
  const [autoplay, setAutoplay] = useState(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAutoplay(!reduced.current);
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        const v = videoRef.current;
        if (entry.isIntersecting) {
          setActive(true);
          if (v && !userPaused.current && !reduced.current) void v.play().catch(() => setPlaying(false));
        } else {
          v?.pause();
        }
      },
      { rootMargin: "200px 0px", threshold: 0.01 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function toggle(): void {
    const v = videoRef.current;
    if (!v) {
      setAutoplay(true);
      setActive(true);
      return;
    }
    if (v.paused) {
      userPaused.current = false;
      v.play().catch(() => setPlaying(false));
    } else {
      userPaused.current = true;
      v.pause();
    }
  }

  return (
    <div
      ref={rootRef}
      className={cn("group/loop relative overflow-hidden rounded-lg border border-cv-border bg-cv-bg-card", className)}
      style={{ aspectRatio: aspect }}
    >
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element -- static poster; must paint before the video exists
        <img
          src={poster}
          alt=""
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      {active && !failed ? (
        <video
          ref={videoRef}
          src={poster ? src : `${src}#t=0.1`}
          poster={poster}
          muted
          loop
          playsInline
          autoPlay={autoplay}
          preload="auto"
          disablePictureInPicture
          aria-label={label}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => {
            setPlaying(false);
            setFailed(true);
          }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
      {failed ? null : (
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? `Pause: ${label}` : `Play: ${label}`}
          className="absolute bottom-3 right-3 flex size-9 items-center justify-center rounded-full border border-white/15 bg-cv-bg-deep/80 text-cv-text-primary opacity-80 transition-opacity duration-fast hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
        >
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
      )}
    </div>
  );
}
