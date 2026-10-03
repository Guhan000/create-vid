import type { VideoGenerationFamilyId } from "@/lib/types/database";

/** Single source for generator-family labels and their token gradient class. */
export const modeMeta: Record<
  VideoGenerationFamilyId,
  { label: string; gradientClass: string; href: string }
> = {
  faceless: { label: "Faceless", gradientClass: "bg-cv-mode-faceless", href: "/dashboard/create/faceless" },
  avatar: { label: "Avatar", gradientClass: "bg-cv-mode-avatar", href: "/dashboard/create/avatar" },
  talking_character: {
    label: "Talking Character",
    gradientClass: "bg-cv-mode-talking-character",
    href: "/dashboard/create/talking-character",
  },
  gameplay: { label: "Gameplay", gradientClass: "bg-cv-mode-gameplay", href: "/dashboard/create/gameplay" },
  fake_text: { label: "Fake text", gradientClass: "bg-cv-mode-talking-character", href: "/dashboard/create/talking-character" },
  reddit_text: { label: "Reddit story", gradientClass: "bg-cv-mode-gameplay", href: "/dashboard/create/gameplay" },
};
