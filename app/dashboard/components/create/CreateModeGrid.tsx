"use client";

import {
  Captions,
  Film,
  Gamepad2,
  MessagesSquare,
  Mic2,
  Play,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type CreateOption = {
  href: string;
  label: string;
  /** Mono badge on the preview, e.g. "01 · FACELESS". */
  badge: string;
  /** Fallback gradient behind (or instead of) the sample clip. */
  gradient: string;
  description: string;
  icon: LucideIcon;
  /** Sample media — drop files at these /public paths to light the card up. */
  mediaVideo?: string;
  mediaAlt: string;
  details: {
    icon: LucideIcon;
    label: string;
  }[];
};

const createOptions: CreateOption[] = [
  {
    href: "/dashboard/create/faceless",
    label: "Faceless",
    badge: "01 · FACELESS",
    gradient: "linear-gradient(165deg,#1b2b4d 0%,#0b1120 62%,#080a12 100%)",
    description:
      "Narrated shorts from a brief — voice, visuals, captions, and music.",
    icon: Film,
    mediaVideo: "/examples/faceless-moving-ai.mp4",
    mediaAlt: "Faceless video workflow preview",
    details: [
      { icon: Mic2, label: "Voiceover" },
      { icon: Captions, label: "Captions" },
    ],
  },
  {
    href: "/dashboard/create/avatar",
    label: "Avatar",
    badge: "02 · AVATAR",
    gradient: "linear-gradient(165deg,#2e1c4a 0%,#160c26 62%,#0d0716 100%)",
    description:
      "Presenter-led clips for product explainers, UGC, and direct-response ads.",
    icon: UserRound,
    mediaVideo: "/examples/avatar.mp4",
    mediaAlt: "Avatar video workflow preview",
    details: [
      { icon: UserRound, label: "Presenter" },
      { icon: Mic2, label: "Scripted audio" },
    ],
  },
  {
    href: "/dashboard/create/talking-character",
    label: "Talking Character",
    badge: "03 · TALKING",
    gradient: "linear-gradient(165deg,#123a33 0%,#0a201b 62%,#06140f 100%)",
    description:
      "Character-led shorts with expressive delivery and a social-first frame.",
    icon: MessagesSquare,
    mediaVideo: "/examples/talking-character.mp4",
    mediaAlt: "Talking character workflow preview",
    details: [
      { icon: MessagesSquare, label: "Dialogue" },
      { icon: Captions, label: "Subtitles" },
    ],
  },
  {
    href: "/dashboard/create/gameplay",
    label: "Gameplay",
    badge: "04 · GAMEPLAY",
    gradient: "linear-gradient(165deg,#3d2712 0%,#20130a 62%,#140b05 100%)",
    description:
      "Portrait gameplay footage paired with generated narration and captions.",
    icon: Gamepad2,
    mediaVideo: "/examples/gameplay.mp4",
    mediaAlt: "Gameplay video workflow preview",
    details: [
      { icon: Gamepad2, label: "Portrait clip" },
      { icon: Captions, label: "Hook text" },
    ],
  },
];

/**
 * 9:16 sample-clip preview with the mode badge and aspect chip overlaid.
 * Falls back to the mode gradient + play disc when the clip is missing.
 */
function ModePreview({
  video,
  gradient,
  badge,
  alt,
}: {
  video?: string;
  gradient: string;
  badge: string;
  alt: string;
}): React.ReactElement {
  const [videoFailed, setVideoFailed] = useState(false);
  const showVideo = Boolean(video) && !videoFailed;

  return (
    <div
      className="relative aspect-[9/16] overflow-hidden"
      style={{ background: gradient }}
    >
      {showVideo ? (
        <video
          src={video}
          className="absolute inset-0 h-full w-full object-cover"
          muted
          loop
          playsInline
          autoPlay
          preload="metadata"
          aria-label={alt}
          onError={() => setVideoFailed(true)}
        />
      ) : (
        <span
          className="absolute left-1/2 top-1/2 flex h-[54px] w-[54px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-sm"
          aria-hidden
        >
          <Play className="h-[18px] w-[18px] fill-current" />
        </span>
      )}
      <span className="absolute left-3 top-3 rounded-md border border-white/15 bg-black/45 px-2 py-1 font-mono text-[9.5px] font-semibold tracking-[0.12em] text-white">
        {badge}
      </span>
      <span className="absolute right-3 top-3 rounded-md border border-white/15 bg-black/45 px-1.5 py-1 font-mono text-[9.5px] font-semibold text-white/80">
        9:16
      </span>
    </div>
  );
}

export function CreateModeGrid(): React.ReactElement {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {createOptions.map((option) => {
        const Icon = option.icon;

        return (
          <Link
            key={option.href}
            href={option.href}
            className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-cv-border bg-cv-bg-surface transition-[transform,border-color,box-shadow] duration-200 hover:border-cv-gold-muted hover:shadow-[0_22px_50px_rgba(0,0,0,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-gold focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep motion-safe:hover:-translate-y-1"
          >
            <ModePreview
              video={option.mediaVideo}
              gradient={option.gradient}
              badge={option.badge}
              alt={option.mediaAlt}
            />

            <div className="flex flex-1 flex-col p-3.5 sm:p-4">
              <div className="flex min-w-0 items-center gap-2">
                <Icon
                  className="h-[18px] w-[18px] shrink-0 text-cv-gold-bright"
                  aria-hidden
                />
                <h3 className="min-w-0 truncate font-display text-base font-bold tracking-tight text-cv-text-primary sm:text-[17px]">
                  {option.label}
                </h3>
              </div>
              <p className="mt-2 flex-1 text-xs leading-relaxed text-cv-text-secondary">
                {option.description}
              </p>

              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {option.details.map(({ icon: DetailIcon, label }) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-cv-border bg-cv-bg-elevated px-2.5 py-1 text-[11px] font-medium text-cv-text-secondary"
                  >
                    <DetailIcon
                      className="h-3 w-3 text-cv-text-tertiary"
                      aria-hidden
                    />
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
