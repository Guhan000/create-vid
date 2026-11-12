import type { CaptionPlacement, CaptionSettings, CaptionSize } from "@/lib/captions/styles";

// Labels shared by the v2 caption picker and the forms' caption summary row.
// Kept apart from CaptionPickerV2 so the forms can show the summary without
// loading the picker (and the Remotion caption renderer it uses) up front.

export const CAPTION_PLACEMENTS_V2: { id: CaptionPlacement; label: string }[] = [
  { id: "top", label: "Top" },
  { id: "center", label: "Middle" },
  { id: "bottom", label: "Bottom" },
];

export const CAPTION_SIZES_V2: { id: CaptionSize; label: string }[] = [
  { id: "small", label: "Small" },
  { id: "standard", label: "Medium" },
  { id: "large", label: "Large" },
];

/** Settings line for the form's caption row (v2). */
export function captionSettingsSummaryV2(settings: CaptionSettings): string {
  const place = CAPTION_PLACEMENTS_V2.find((p) => p.id === settings.placement)?.label ?? "Bottom";
  const size = CAPTION_SIZES_V2.find((s) => s.id === settings.size)?.label ?? "Small";
  const mode = settings.highlightMode ?? "color";
  return `${place} · ${size} · ${mode === "off" ? "no highlight" : mode === "background" ? "box highlight" : "text highlight"}`;
}
