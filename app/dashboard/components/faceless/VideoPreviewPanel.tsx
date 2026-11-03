"use client";

import { cn } from "@/lib/utils";
import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { Loader2, Pause, Play, Volume2, VolumeX } from "lucide-react";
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

const EXAMPLES: Record<
  PreviewExampleKey,
  {
    label: string;
    title: string;
    description: string;
    src: string;
  }
> = {
  "faceless-moving": {
    label: "Faceless · Moving AI",
    title: "Moving AI example",
    description:
      "Still scenes with editorial camera motion, transitions, narration, and captions.",
    src: dashboardAssetUrl("sample-video/moving-image.mp4"),
  },
  "faceless-full-ai": {
    label: "Faceless · Animated AI Scenes",
    title: "Animated AI Scenes example",
    description:
      "Generated scene clips with richer motion and a more cinematic visual pass.",
    src: dashboardAssetUrl("sample-video/full-ai.mp4"),
  },
  "faceless-stock": {
    label: "Faceless · Stock",
    title: "Stock footage example",
    description:
      "Curated footage cuts matched to the script, voiceover, and captions.",
    src: dashboardAssetUrl("sample-video/stock.mp4"),
  },
  avatar: {
    label: "UGC",
    title: "UGC example",
    description:
      "A presenter-style UGC clip with voice, music, captions, and export framing.",
    src: dashboardAssetUrl("sample-video/avatar.mp4"),
  },
  gameplay: {
    label: "Gameplay",
    title: "Gameplay example",
    description:
      "Portrait gameplay footage paired with generated narration and captions.",
    src: dashboardAssetUrl("sample-video/gameplay.mp4"),
  },
  "talking-character": {
    label: "3D Character",
    title: "3D character example",
    description:
      "A generated 3D character frame animated into a short-form talking clip.",
    src: dashboardAssetUrl("sample-video/talking-character.mp4"),
  },
  // Samples are uploaded to the dashboard asset bucket at these paths; until
  // then the player shows its "unavailable" state.
  "ai-film": {
    label: "AI Film",
    title: "AI Film example",
    description:
      "A short film whose characters speak in their own voices, with sound from the video model.",
    src: dashboardAssetUrl("sample-video/ai-film.mp4"),
  },
  "ai-clip": {
    label: "AI Clip",
    title: "AI Clip example",
    description:
      "One clip from a top AI video model, with its own sound.",
    src: dashboardAssetUrl("sample-video/ai-clip.mp4"),
  },
};

function SampleVideoPlayer({
  src,
  title,
}: {
  src: string;
  title: string;
}): React.ReactElement {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.currentTime = 0;
    const playPromise = video.play();
    if (playPromise) {
      void playPromise.catch(() => setPlaying(false));
    }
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
    setMuted(next);
  }

  return (
    <>
      <video
        ref={videoRef}
        key={src}
        className="relative z-10 h-full w-full object-cover"
        src={src}
        aria-label={title}
        muted
        autoPlay
        loop
        playsInline
        preload="metadata"
        onCanPlay={() => setLoading(false)}
        onLoadedData={() => setLoading(false)}
        onPlaying={() => {
          setLoading(false);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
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
        <SampleVideoPlayer key={example.src} src={example.src} title={example.title} />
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
            <SampleVideoPlayer key={example.src} src={example.src} title={example.title} />
          </div>
        </div>
    </section>
  );
}
