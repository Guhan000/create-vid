"use client";

import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { cn } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { usePlayWhenVisible } from "./usePlayWhenVisible";

type Mode = {
  href: string;
  label: string;
  description: string;
  gradientClass: string;
  sampleVideo: string;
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
  usePlayWhenVisible(videoRef, !failed);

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
      {!failed ? (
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
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
      {createModes.map((mode) => (
        <ModeCard key={mode.href} mode={mode} />
      ))}
    </div>
  );
}
