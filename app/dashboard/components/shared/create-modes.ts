import { SHOWCASE } from "@/app/components/landing/showcase-samples";
import { Box, Clapperboard, Film, Gamepad2, Images, UserRound, type LucideIcon } from "lucide-react";

/**
 * The single list of video formats shown to users: the Home formats rail, the
 * create page's mode chips and the "All formats" panel all read from here, so
 * order, labels and copy never drift apart. Add a new format here once.
 */
export type CreateMode = {
  href: string;
  label: string;
  /** Page h1 on the create route. */
  title: string;
  /** One line, shown on cards and in the All formats panel. */
  description: string;
  icon: LucideIcon;
  gradientClass: string;
  /** Muted looping sample clip; the gradient is the fallback. */
  sampleVideo?: string;
  /** First-frame still shown while the clip loads. */
  samplePoster?: string;
  /** Small badge, e.g. "New". */
  badge?: string;
  /** Only for users in the AI modes rollout (VIDEO_AI_MODES). */
  aiMode?: boolean;
};

export const createModes: CreateMode[] = [
  {
    href: "/dashboard/create/faceless",
    label: "Faceless",
    title: "Faceless video",
    description: "Narrated shorts from a topic: voice, visuals, captions, music.",
    icon: Images,
    gradientClass: "bg-cv-mode-faceless",
    sampleVideo: SHOWCASE.home.faceless.video,
    samplePoster: SHOWCASE.home.faceless.poster,
  },
  {
    href: "/dashboard/create/ai-film",
    label: "AI Film",
    title: "AI film",
    description: "A short film where characters speak in their own voices.",
    icon: Clapperboard,
    gradientClass: "bg-cv-mode-ai-film",
    sampleVideo: SHOWCASE.home.film.video,
    samplePoster: SHOWCASE.home.film.poster,
    badge: "New",
    aiMode: true,
  },
  {
    href: "/dashboard/create/ai-clip",
    label: "AI Clip",
    title: "AI clip",
    description: "One clip from Seedance, Kling, Wan, Grok or P-Video, up to 15s.",
    icon: Film,
    gradientClass: "bg-cv-mode-ai-clip",
    sampleVideo: SHOWCASE.home.aiClip.video,
    samplePoster: SHOWCASE.home.aiClip.poster,
    badge: "New",
    aiMode: true,
  },
  {
    href: "/dashboard/create/ugc",
    label: "UGC",
    title: "UGC video",
    description: "A creator reads your script to camera. Ads, explainers, reviews.",
    icon: UserRound,
    gradientClass: "bg-cv-mode-avatar",
    sampleVideo: SHOWCASE.home.ugc.video,
    samplePoster: SHOWCASE.home.ugc.poster,
  },
  {
    href: "/dashboard/create/3d-character",
    label: "3D Character",
    title: "3D character video",
    description: "A 3D character, mascot or talking object performs your script.",
    icon: Box,
    gradientClass: "bg-cv-mode-talking-character",
    sampleVideo: SHOWCASE.home.character.video,
    samplePoster: SHOWCASE.home.character.poster,
  },
  {
    href: "/dashboard/create/gameplay",
    label: "Gameplay",
    title: "Gameplay video",
    description: "Story narration over portrait gameplay footage.",
    icon: Gamepad2,
    gradientClass: "bg-cv-mode-gameplay",
    sampleVideo: SHOWCASE.home.gameplay.video,
    samplePoster: SHOWCASE.home.gameplay.poster,
  },
];

/** Formats visible to this user (AI modes only inside the rollout). */
export function visibleCreateModes(aiModesEnabled: boolean): CreateMode[] {
  return createModes.filter((mode) => !mode.aiMode || aiModesEnabled);
}

/** The format whose route contains `pathname`, if any. */
export function modeForPath(pathname: string): CreateMode | undefined {
  return createModes.find((mode) => pathname === mode.href || pathname.startsWith(`${mode.href}/`));
}
