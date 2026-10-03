import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's default scales. Without this, the
 * design-system font sizes (text-body, text-label, …) are mistaken for text
 * *colors* and merged away against text-cv-* (e.g. a primary button lost its
 * dark ink and rendered white text). Keep in sync with @theme in globals.css.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "label", "body", "body-lg", "title", "section", "page-title", "stat"],
      shadow: ["popover", "modal", "glow"],
    },
    classGroups: {
      "bg-image": [
        { "bg-cv-mode": ["faceless", "avatar", "talking-character", "gameplay"] },
        { "bg-cv-avatar": ["1", "2", "3", "4", "5"] },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
