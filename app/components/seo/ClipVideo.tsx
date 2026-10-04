"use client";

import { cn } from "@/lib/utils";
import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";

/**
 * A raw 9:16 clip with no poster image (e.g. gameplay backgrounds in R2).
 * `preload="metadata"` + a `#t=` fragment shows a first frame without
 * downloading the clip; it plays muted on hover (mouse) or tap.
 */
export function ClipVideo({
  src,
  label,
  className,
  children,
  showControl = true,
}: {
  src: string;
  label: string;
  className?: string;
  children?: React.ReactNode;
  showControl?: boolean;
}): React.ReactElement {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const play = (): void => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    void v.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    );
  };
  const pause = (): void => {
    ref.current?.pause();
    setPlaying(false);
  };

  return (
    <div
      className={cn("group/video relative overflow-hidden bg-cv-bg-card", className)}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") play();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") pause();
      }}
    >
      <video
        ref={ref}
        src={`${src}#t=1`}
        muted
        loop
        playsInline
        preload="metadata"
        disablePictureInPicture
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover"
      />
      {children}
      {showControl ? (
        <button
          type="button"
          className="absolute inset-0 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-cv-accent"
          aria-label={`${playing ? "Pause" : "Play"} ${label}`}
          onClick={() => (playing ? pause() : play())}
        >
          <span
            className={cn(
              "flex size-11 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink shadow-md transition duration-base",
              playing ? "scale-90 opacity-0" : "opacity-95 group-hover/video:scale-105",
            )}
            aria-hidden
          >
            {playing ? <Pause className="size-4" fill="currentColor" /> : <Play className="ml-0.5 size-4" fill="currentColor" />}
          </span>
        </button>
      ) : null}
    </div>
  );
}
