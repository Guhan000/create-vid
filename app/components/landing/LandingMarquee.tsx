"use client";

import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

function SampleVideo({
  url,
  label,
  duplicate = false,
}: {
  url: string;
  label: string;
  duplicate?: boolean;
}): React.ReactElement {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const play = (): void => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    setIsPlaying(true);
    void video.play().catch(() => setIsPlaying(false));
  };

  const pause = (): void => {
    videoRef.current?.pause();
    setIsPlaying(false);
  };

  return (
    <div
      className="group relative aspect-[9/16] w-[156px] flex-none overflow-hidden rounded-[14px] bg-cv-bg-card shadow-[0_8px_26px_rgba(0,0,0,0.36)] ring-1 ring-white/15 transition-transform duration-300 ease-out hover:-translate-y-1 hover:ring-cv-gold-muted motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-[196px] lg:w-[224px] xl:w-[244px]"
      data-playing={isPlaying}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") play();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") pause();
      }}
    >
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        src={`${url}#t=0.1`}
        preload="metadata"
        muted
        loop
        playsInline
        disablePictureInPicture
        aria-hidden="true"
      />
      <button
        type="button"
        className="group/control absolute inset-0 flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-cv-accent"
        aria-label={`${isPlaying ? "Pause" : "Play"} ${label}${duplicate ? " (repeated)" : ""}`}
        onClick={() => (isPlaying ? pause() : play())}
      >
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink shadow-[0_4px_16px_rgba(0,0,0,0.45)] transition-all duration-200 sm:h-14 sm:w-14 ${isPlaying ? "scale-90 opacity-0 group-focus-visible/control:opacity-100" : "opacity-95 group-hover:scale-105"}`}
          aria-hidden="true"
        >
          {isPlaying ? (
            <Pause className="h-5 w-5" fill="currentColor" />
          ) : (
            <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
          )}
        </span>
      </button>
    </div>
  );
}

export function LandingMarquee({
  videos,
}: {
  videos: readonly { url: string; label: string }[];
}): React.ReactElement {
  return (
    <section
      id="showcase"
      className="scroll-mt-24 overflow-hidden pb-16 pt-5 sm:pb-20 sm:pt-7"
      aria-label="Videos made with CreatVid"
    >
      <div className="cv-marquee-pausable relative">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-[2] w-8 bg-gradient-to-r from-cv-bg-deep to-transparent sm:w-28"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-[2] w-8 bg-gradient-to-l from-cv-bg-deep to-transparent sm:w-28"
          aria-hidden="true"
        />
        <div
          className="animate-cv-marquee flex w-max"
          style={{ "--cv-marquee-duration": `${videos.length * 8}s` } as React.CSSProperties}
        >
          {[false, true].map((duplicate) => (
            <div key={String(duplicate)} className="flex shrink-0 gap-3 px-1.5 py-3 sm:gap-4 sm:px-2">
              {videos.map((video) => (
                <SampleVideo key={video.url} {...video} duplicate={duplicate} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
