"use client";

import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { useAiModesEnabled } from "@/app/dashboard/components/create/useAiModes";
import { cn } from "@/lib/utils";
import { ArrowRight, Clapperboard, Film } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { usePlayWhenVisible } from "./usePlayWhenVisible";

type Mode = {
  href: string;
  label: string;
  description: string;
  gradientClass: string;
  /** Muted looping sample; modes without one show their gradient and icon. */
  sampleVideo?: string;
  /** Small badge, e.g. "New". */
  badge?: string;
  /** Only for users in the AI modes rollout. */
  aiMode?: boolean;
  /** Shown large when there's no sample clip. */
  icon?: "film" | "clip";
};

export const createModes: Mode[] = [
  {
    href: "/dashboard/create/faceless",
    label: "Faceless",
    description: "Narrated shorts from a topic: voice, visuals, captions, music.",
    gradientClass: "bg-cv-mode-faceless",
    sampleVideo: dashboardAssetUrl("landing-sample/full-ai-3.mp4"),
  },
  {
    href: "/dashboard/create/ai-film",
    label: "AI Film",
    description: "A short film where characters speak with their own voices. No voiceover.",
    gradientClass: "bg-cv-mode-ai-film",
    badge: "New",
    aiMode: true,
    icon: "film",
  },
  {
    href: "/dashboard/create/ai-clip",
    label: "AI Clip",
    description: "One clip from Seedance, Kling, Wan, Grok or P-Video. Any length up to 15s.",
    gradientClass: "bg-cv-mode-ai-clip",
    badge: "New",
    aiMode: true,
    icon: "clip",
  },
  {
    href: "/dashboard/create/ugc",
    label: "UGC",
    description: "A creator reads your script to camera. UGC ads, explainers, reviews.",
    gradientClass: "bg-cv-mode-avatar",
    sampleVideo: dashboardAssetUrl("landing-sample/avatar.mp4"),
  },
  {
    href: "/dashboard/create/3d-character",
    label: "3D Character",
    description: "A 3D character, mascot or talking object performs your script.",
    gradientClass: "bg-cv-mode-talking-character",
    sampleVideo: dashboardAssetUrl("landing-sample/talking-character.mp4"),
  },
  {
    href: "/dashboard/create/gameplay",
    label: "Gameplay",
    description: "Story narration over portrait gameplay footage.",
    gradientClass: "bg-cv-mode-gameplay",
    sampleVideo: dashboardAssetUrl("landing-sample/gameplay-sample.mp4"),
  },
];

/**
 * Portrait mode entry with a muted, looping sample clip. The mode gradient is
 * the fallback when the clip fails and the only frame under reduced motion.
 */
export function ModeCard({ mode }: { mode: Mode }): React.ReactElement {
  const [failed, setFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasVideo = Boolean(mode.sampleVideo) && !failed;
  usePlayWhenVisible(videoRef, hasVideo);

  return (
    <Link
      href={mode.href}
      className={cn(
        "group relative flex aspect-[9/14] w-full max-w-full flex-col justify-end overflow-hidden rounded-lg border border-cv-border p-4",
        "transition-[border-color,scale] duration-fast ease-cv hover:border-cv-border-strong active:border-cv-border-strong pointer-coarse:active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep",
        mode.gradientClass,
      )}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          src={mode.sampleVideo}
          muted
          loop
          playsInline
          preload="metadata"
          disablePictureInPicture
          aria-hidden
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover motion-reduce:hidden"
        />
      ) : null}
      {!mode.sampleVideo ? (
        mode.icon === "clip" ? (
          <Film
            aria-hidden
            strokeWidth={1.25}
            className="absolute left-1/2 top-[38%] size-14 -translate-x-1/2 -translate-y-1/2 text-cv-text-primary/25 transition-transform duration-base ease-cv group-hover:scale-105"
          />
        ) : <Clapperboard
          aria-hidden
          strokeWidth={1.25}
          className="absolute left-1/2 top-[38%] size-14 -translate-x-1/2 -translate-y-1/2 text-cv-text-primary/25 transition-transform duration-base ease-cv group-hover:scale-105"
        />
      ) : null}
      {mode.badge ? (
        <span className="absolute left-3 top-3 rounded-xs bg-cv-accent px-1.5 py-0.5 font-mono text-caption font-semibold uppercase tracking-wide text-cv-accent-ink">
          {mode.badge}
        </span>
      ) : null}
      {/* Legibility scrim under the text, only as tall as the text block needs. */}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-cv-bg-deep/90 to-transparent" />
      <span className="relative flex flex-col gap-1">
        <span className="flex items-center justify-between gap-2">
          <span className="text-title font-semibold text-cv-text-primary">{mode.label}</span>
          <ArrowRight
            className="size-4 shrink-0 text-cv-text-secondary transition-transform duration-fast ease-cv group-hover:translate-x-0.5 group-hover:text-cv-text-primary"
            aria-hidden
          />
        </span>
        <span className="text-caption text-cv-text-secondary">{mode.description}</span>
      </span>
    </Link>
  );
}

export function ModeGrid(): React.ReactElement {
  const aiModes = useAiModesEnabled();
  const modes = createModes.filter((mode) => !mode.aiMode || aiModes);
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:gap-4",
      modes.length >= 6 ? "md:grid-cols-3 xl:grid-cols-6" : modes.length === 5 ? "md:grid-cols-3 xl:grid-cols-5" : "md:grid-cols-4")}>
      {modes.map((mode) => (
        <ModeCard key={mode.href} mode={mode} />
      ))}
    </div>
  );
}
