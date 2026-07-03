"use client";

import { cn } from "@/lib/utils";
import type { AspectRatioId, DurationSecondsId } from "./constants";

const aspectClass: Record<AspectRatioId, string> = {
  "9:16": "aspect-[9/16] h-full max-h-[min(72dvh,640px)] w-auto max-w-full",
  "16:9": "aspect-video h-auto max-h-[min(56dvh,420px)] w-full",
  "1:1": "aspect-square h-full max-h-[min(62dvh,520px)] w-auto max-w-full",
};

export type PreviewExampleKey =
  | "faceless-moving"
  | "faceless-full-ai"
  | "faceless-stock"
  | "avatar"
  | "gameplay"
  | "talking-character";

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
    src: "/examples/faceless-moving-ai.mp4",
  },
  "faceless-full-ai": {
    label: "Faceless · Full AI",
    title: "Full AI example",
    description:
      "Generated scene clips with richer motion and a more cinematic visual pass.",
    src: "/examples/faceless-full-ai.mp4",
  },
  "faceless-stock": {
    label: "Faceless · Stock",
    title: "Stock footage example",
    description:
      "Curated footage cuts matched to the script, voiceover, and captions.",
    src: "/examples/faceless-stock.mp4",
  },
  avatar: {
    label: "Avatar",
    title: "Avatar example",
    description:
      "A presenter-style UGC clip with voice, music, captions, and export framing.",
    src: "/examples/avatar.mp4",
  },
  gameplay: {
    label: "Gameplay",
    title: "Gameplay example",
    description:
      "Portrait gameplay footage paired with generated narration and captions.",
    src: "/examples/gameplay.mp4",
  },
  "talking-character": {
    label: "Talking Character",
    title: "Talking character example",
    description:
      "A generated 3D character frame animated into a short-form talking clip.",
    src: "/examples/talking-character.mp4",
  },
};

export function VideoPreviewPanel({
  aspect,
  exampleKey = "faceless-moving",
}: {
  aspect: AspectRatioId;
  durationSeconds: DurationSecondsId;
  exampleKey?: PreviewExampleKey;
}): React.ReactElement {
  const example = EXAMPLES[exampleKey];

  return (
    <section className="flex h-full min-h-[min(72dvh,640px)] overflow-hidden rounded-xl border border-cv-border bg-cv-bg-deep">
        <div className="flex h-full min-h-[min(72dvh,640px)] w-full items-center justify-center bg-cv-bg-deep">
          <div
            className={cn(
              "relative overflow-hidden bg-cv-bg-card",
              aspectClass[aspect],
            )}
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_15%,var(--cv-gold-subtle),transparent_42%),linear-gradient(145deg,var(--cv-bg-card),var(--cv-bg-deep))]" />
            <video
              key={`${exampleKey}-${aspect}`}
              className="relative z-10 h-full w-full object-cover"
              src={example.src}
              aria-label={example.title}
              controls
              muted
              playsInline
              preload="metadata"
            />
          </div>
        </div>
    </section>
  );
}
