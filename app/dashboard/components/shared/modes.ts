import type { VideoGenerationFamilyId } from "@/lib/types/database";

/** Single source for generator-family labels and their token gradient class. */
export const modeMeta: Record<
  VideoGenerationFamilyId,
  { label: string; gradientClass: string; href: string }
> = {
  faceless: { label: "Faceless", gradientClass: "bg-cv-mode-faceless", href: "/dashboard/create/faceless" },
  // Families "avatar" and "talking_character" are shown as UGC and 3D Character.
  avatar: { label: "UGC", gradientClass: "bg-cv-mode-avatar", href: "/dashboard/create/ugc" },
  talking_character: {
    label: "3D Character",
    gradientClass: "bg-cv-mode-talking-character",
    href: "/dashboard/create/3d-character",
  },
  gameplay: { label: "Gameplay", gradientClass: "bg-cv-mode-gameplay", href: "/dashboard/create/gameplay" },
  ai_film: { label: "AI Film", gradientClass: "bg-cv-mode-ai-film", href: "/dashboard/create/ai-film" },
  ai_clip: { label: "AI Clip", gradientClass: "bg-cv-mode-ai-clip", href: "/dashboard/create/ai-clip" },
  fake_text: { label: "Fake text", gradientClass: "bg-cv-mode-talking-character", href: "/dashboard/create/3d-character" },
  reddit_text: { label: "Reddit story", gradientClass: "bg-cv-mode-gameplay", href: "/dashboard/create/gameplay" },
};
