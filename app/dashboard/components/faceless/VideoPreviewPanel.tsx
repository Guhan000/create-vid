"use client";

import { cn } from "@/lib/utils";
import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { SHOWCASE } from "@/app/components/landing/showcase-samples";
import { ChevronLeft, ChevronRight, Loader2, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { AspectRatioId, DurationSecondsId } from "./constants";

const aspectClass: Record<AspectRatioId, string> = {
  "9:16": "aspect-[9/16] h-full max-h-[min(72dvh,640px)] w-auto max-w-full",
  "16:9": "aspect-video h-auto max-h-[min(56dvh,420px)] w-full",
  "1:1": "aspect-square h-full max-h-[min(62dvh,520px)] w-auto max-w-full",
};

/** Rail-sized frames per the design's SAMPLE panel (~320px tall max). */
const compactAspectClass: Record<AspectRatioId, string> = {
  "9:16": "aspect-[9/16] max-h-[320px] w-auto max-w-full",
  "16:9": "aspect-video w-full",
  "1:1": "aspect-square max-h-[280px] w-auto max-w-full",
};

export type PreviewExampleKey =
  | "faceless-moving"
  | "faceless-full-ai"
  | "faceless-stock"
  | "avatar"
  | "gameplay"
  | "talking-character"
  | "ai-film"
  | "ai-clip";

type PanelClip = { src: string; poster?: string; title: string };

/** A showcase clip (showcase-samples.ts) as a panel clip. */
const fromShowcase = (sample: { video: string; poster: string; label: string }): PanelClip => ({
  src: sample.video,
  poster: sample.poster,
  title: sample.label,
});

/*
 * Each type plays a short reel of examples: the first has sound, the rest
 * add variety. Only tall (9:16 or 9:14) clips, because the panel frame is
 * portrait. Clips come from the landing/dashboard showcase set.
 */
const EXAMPLES: Record<PreviewExampleKey, { label: string; title: string; description: string; clips: PanelClip[] }> = {
  "faceless-moving": {
    label: "Faceless · Moving AI",
    title: "Moving AI example",
    description: "Still scenes with editorial camera motion, transitions, narration, and captions.",
    clips: [fromShowcase(SHOWCASE.hero.moving), fromShowcase(SHOWCASE.modes.movingPortrait)],
  },
  "faceless-full-ai": {
    label: "Faceless · Animated AI Scenes",
    title: "Animated AI Scenes example",
    description: "Generated scene clips with richer motion and a more cinematic visual pass.",
    clips: [
      fromShowcase(SHOWCASE.useCases.creators),
      fromShowcase(SHOWCASE.hero.aiScenes),
      fromShowcase(SHOWCASE.modes.aiScenes),
      fromShowcase(SHOWCASE.home.faceless),
    ],
  },
  "faceless-stock": {
    label: "Faceless · Stock",
    title: "Stock footage example",
    description: "Curated footage cuts matched to the script, voiceover, and captions.",
    clips: [fromShowcase(SHOWCASE.hero.stock)],
  },
  avatar: {
    label: "UGC",
    title: "UGC example",
    description: "A presenter-style UGC clip with voice, music, captions, and export framing.",
    clips: [
      fromShowcase(SHOWCASE.useCases.stores),
      fromShowcase(SHOWCASE.hero.ugc),
      fromShowcase(SHOWCASE.modes.ugc),
      fromShowcase(SHOWCASE.home.ugc),
    ],
  },
  gameplay: {
    label: "Gameplay",
    title: "Gameplay example",
    description: "Portrait gameplay footage paired with generated narration and captions.",
    // Kept as it was (owner's call).
    clips: [{ src: dashboardAssetUrl("sample-video/gameplay.mp4"), title: "Gameplay example" }],
  },
  "talking-character": {
    label: "3D Character",
    title: "3D character example",
    description: "A generated 3D character frame animated into a short-form talking clip.",
    clips: [
      fromShowcase(SHOWCASE.home.character),
      fromShowcase(SHOWCASE.hero.character),
      fromShowcase(SHOWCASE.useCases.coaches),
    ],
  },
  "ai-film": {
    label: "AI Film",
    title: "AI Film example",
    description: "A short film whose characters speak in their own voices, with sound from the video model.",
    clips: [
      fromShowcase(SHOWCASE.hero.film),
      fromShowcase(SHOWCASE.useCases.agencies),
      fromShowcase(SHOWCASE.home.film),
    ],
  },
  "ai-clip": {
    label: "AI Clip",
    title: "AI Clip example",
    description: "One clip from a top AI video model, with its own sound.",
    clips: [
      fromShowcase(SHOWCASE.hero.aiClip),
      fromShowcase(SHOWCASE.hero.productAd),
      fromShowcase(SHOWCASE.home.aiClip),
    ],
  },
};

function SampleVideoPlayer({
  src,
  title,
  poster,
  muted,
  onMutedChange,
  onEnded,
}: {
  src: string;
  title: string;
  poster?: string;
  /** Owned by the reel so sound stays on (or off) from one clip to the next. */
  muted: boolean;
  onMutedChange: (next: boolean) => void;
  /** Set when there are more clips: play once, then hand over to the next. */
  onEnded?: () => void;
}): React.ReactElement {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = muted;
    video.currentTime = 0;
    const playPromise = video.play();
    if (playPromise) {
      void playPromise.catch(() => setPlaying(false));
    }
    // Only a new clip restarts playback; the mute toggle is applied directly below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  function togglePlay(): void {
    const video = videoRef.current;
    if (!video || failed) return;

    if (video.paused) {
      void video.play().catch(() => setPlaying(false));
    } else {
      video.pause();
    }
  }

  function toggleMuted(): void {
    const video = videoRef.current;
    if (!video) return;
    const next = !muted;
    video.muted = next;
    onMutedChange(next);
  }

  return (
    <>
      <video
        ref={videoRef}
        key={src}
        className="relative z-10 h-full w-full object-cover"
        src={src}
        poster={poster}
        aria-label={title}
        muted
        autoPlay
        loop={!onEnded}
        playsInline
        preload="metadata"
        onCanPlay={() => setLoading(false)}
        onLoadedData={() => setLoading(false)}
        onPlaying={() => {
          setLoading(false);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onEnded={onEnded}
        onWaiting={() => setLoading(true)}
        onError={() => {
          setLoading(false);
          setFailed(true);
          setPlaying(false);
        }}
      />

      {loading ? (
        <span className="absolute inset-0 z-20 flex items-center justify-center bg-cv-bg-deep/55 text-cv-gold-bright">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
        </span>
      ) : null}

      {failed ? (
        <span className="absolute inset-0 z-20 flex items-center justify-center bg-cv-bg-deep/75 px-4 text-center text-xs font-medium text-cv-text-secondary">
          Sample video unavailable
        </span>
      ) : null}

      <button
        type="button"
        onClick={togglePlay}
        disabled={failed}
        aria-label={playing ? "Pause sample video" : "Play sample video"}
        className="absolute left-1/2 top-1/2 z-30 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white transition hover:bg-black/70 disabled:pointer-events-none disabled:opacity-40"
      >
        {playing ? (
          <Pause className="h-5 w-5" aria-hidden />
        ) : (
          <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden />
        )}
      </button>

      <button
        type="button"
        onClick={toggleMuted}
        disabled={failed}
        aria-label={muted ? "Unmute sample video" : "Mute sample video"}
        className="absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white transition hover:bg-black/70 disabled:pointer-events-none disabled:opacity-40"
      >
        {muted ? (
          <VolumeX className="h-4 w-4" aria-hidden />
        ) : (
          <Volume2 className="h-4 w-4" aria-hidden />
        )}
      </button>
    </>
  );
}

/**
 * The type's examples as a small reel: each clip plays once and hands over to
 * the next (a single clip loops). ‹ › and the dots jump between them; the sound
 * setting carries across clips.
 */
function ExampleReel({ clips }: { clips: PanelClip[] }): React.ReactElement {
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const count = clips.length;
  const clip = clips[Math.min(index, count - 1)];
  const go = (i: number): void => setIndex(((i % count) + count) % count);

  return (
    <>
      <SampleVideoPlayer
        key={clip.src}
        src={clip.src}
        title={clip.title}
        poster={clip.poster}
        muted={muted}
        onMutedChange={setMuted}
        onEnded={count > 1 ? () => go(index + 1) : undefined}
      />
      {count > 1 ? (
        <div className="absolute inset-x-0 bottom-3 z-30 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Previous example"
            className="flex size-7 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white transition hover:bg-black/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <div className="flex items-center gap-1 rounded-full bg-black/45 px-2 py-1.5" role="group" aria-label="Examples">
            {clips.map((c, i) => (
              <button
                key={c.src}
                type="button"
                onClick={() => go(i)}
                aria-label={`Example ${i + 1} of ${count}`}
                aria-current={i === index ? "true" : undefined}
                className={cn(
                  "size-1.5 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent",
                  i === index ? "bg-cv-accent" : "bg-white/45 hover:bg-white/70",
                )}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Next example"
            className="flex size-7 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white transition hover:bg-black/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      ) : null}
    </>
  );
}

export function VideoPreviewPanel({
  aspect,
  exampleKey = "faceless-moving",
  variant = "full",
}: {
  aspect: AspectRatioId;
  durationSeconds: DurationSecondsId;
  exampleKey?: PreviewExampleKey;
  /** "rail": the sticky example column (portrait, as tall as the screen allows);
   * "compact": a small inline card; "full": fills the preview drawer. */
  variant?: "full" | "compact" | "rail";
}): React.ReactElement {
  const example = EXAMPLES[exampleKey];
  if (variant === "rail") {
    return (
      <section className="relative mx-auto aspect-[9/16] w-[min(100%,calc((100dvh-8rem)*9/16))] overflow-hidden rounded-md bg-cv-bg-card">
        <ExampleReel key={exampleKey} clips={example.clips} />
      </section>
    );
  }
  const compact = variant === "compact";

  return (
    <section
      className={cn(
        "flex overflow-hidden rounded-lg border border-cv-border bg-cv-bg-deep",
        compact ? "h-auto" : "h-full min-h-[min(72dvh,640px)]",
      )}
    >
        <div
          className={cn(
            "flex w-full items-center justify-center bg-cv-bg-deep",
            compact ? "p-3" : "h-full min-h-[min(72dvh,640px)]",
          )}
        >
          <div
            className={cn(
              "relative overflow-hidden bg-cv-bg-card",
              compact
                ? cn("rounded-lg", compactAspectClass[aspect])
                : aspectClass[aspect],
            )}
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_15%,var(--cv-gold-subtle),transparent_42%),linear-gradient(145deg,var(--cv-bg-card),var(--cv-bg-deep))]" />
            <ExampleReel key={exampleKey} clips={example.clips} />
          </div>
        </div>
    </section>
  );
}
