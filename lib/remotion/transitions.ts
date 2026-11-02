export type VisualTransitionPresetId =
  | "off"
  | "whip_slide"
  | "flash_zoom"
  | "cinematic_wipe"
  | "dreamy_zoom"
  | "film_burn"
  | "cross_zoom"
  | "ripple_warp";

export type VisualTransitionPreset = {
  id: VisualTransitionPresetId;
  label: string;
  description: string;
  durationFrames: number;
};

export const VISUAL_TRANSITION_PRESETS: VisualTransitionPreset[] = [
  {
    id: "off",
    label: "No transition",
    description: "Clean cuts. Best when stock footage already has natural edits.",
    durationFrames: 0,
  },
  {
    id: "whip_slide",
    label: "Whip Slide",
    description: "Fast lateral push with slight motion blur for Shorts/Reels pacing.",
    durationFrames: 14,
  },
  {
    id: "flash_zoom",
    label: "Flash Zoom",
    description: "Bright zoom-through cut for trend-led explainers and AI visuals.",
    durationFrames: 12,
  },
  {
    id: "cinematic_wipe",
    label: "Cinematic Wipe",
    description: "Soft directional reveal that feels polished without being noisy.",
    durationFrames: 16,
  },
  {
    id: "dreamy_zoom",
    label: "Dreamy Zoom",
    description: "Smooth push-through with a soft focus bloom for premium AI scenes.",
    durationFrames: 18,
  },
  {
    id: "film_burn",
    label: "Film Burn",
    description: "Warm flash-and-fade transition with analog social-edit energy.",
    durationFrames: 14,
  },
  {
    id: "cross_zoom",
    label: "Cross Zoom",
    description: "High-energy zoom blend for dynamic AI-scene and character cuts.",
    durationFrames: 12,
  },
  {
    id: "ripple_warp",
    label: "Ripple Warp",
    description: "A subtle warp-style push that makes surreal or brainrot scenes pop.",
    durationFrames: 16,
  },
];

const PRESET_IDS = new Set<VisualTransitionPresetId>(
  VISUAL_TRANSITION_PRESETS.map((preset) => preset.id),
);

export function isVisualTransitionPresetId(
  value: string | null | undefined,
): value is VisualTransitionPresetId {
  return Boolean(value && PRESET_IDS.has(value as VisualTransitionPresetId));
}

export function normalizeVisualTransitionPreset(
  value: string | null | undefined,
): VisualTransitionPresetId {
  return isVisualTransitionPresetId(value) ? value : "off";
}

export function getVisualTransitionPreset(
  id: string | null | undefined,
): VisualTransitionPreset {
  return (
    VISUAL_TRANSITION_PRESETS.find(
      (preset) => preset.id === normalizeVisualTransitionPreset(id),
    ) ?? VISUAL_TRANSITION_PRESETS[0]
  );
}

/** What a user (or stored row) can select: a concrete preset, or "auto". */
export type TransitionSelectionId = VisualTransitionPresetId | "auto";

export const AUTO_TRANSITION_ID = "auto" as const;

export function isTransitionSelectionId(
  value: string | null | undefined,
): value is TransitionSelectionId {
  return value === AUTO_TRANSITION_ID || isVisualTransitionPresetId(value);
}

/** Generation modes as the workflow names them (kept local: this module is in the Remotion bundle). */
export type TransitionGenerationMode =
  | "moving_ai"
  | "full_ai"
  | "stock"
  | "avatar"
  | "talking_character"
  | "gameplay";

/** Mode defaults for "auto" until genres provide their own (pipeline v2). */
export const AUTO_TRANSITION_BY_MODE: Record<TransitionGenerationMode, VisualTransitionPresetId> = {
  moving_ai: "whip_slide",
  full_ai: "dreamy_zoom",
  stock: "cinematic_wipe",
  gameplay: "flash_zoom",
  avatar: "cross_zoom",
  talking_character: "ripple_warp",
};

/** Legacy (v1) defaults: stock and gameplay rendered without transitions. */
const LEGACY_DEFAULT_BY_MODE: Partial<Record<TransitionGenerationMode, VisualTransitionPresetId>> = {
  moving_ai: "whip_slide",
  full_ai: "dreamy_zoom",
  avatar: "cross_zoom",
  talking_character: "ripple_warp",
};

/**
 * Resolve the stored selection into the concrete preset the renderer uses.
 * v1 keeps its historical defaults exactly; v2 resolves null/"auto" through
 * the mode (and, later, genre) defaults and honours every explicit choice.
 */
export function resolveTransitionPreset(params: {
  selection: string | null | undefined;
  mode: TransitionGenerationMode;
  pipelineVersion: 1 | 2;
  genreDefault?: VisualTransitionPresetId | null;
}): VisualTransitionPresetId | null {
  const selection = params.selection ?? null;
  if (params.pipelineVersion === 2) {
    if (selection && selection !== AUTO_TRANSITION_ID && isVisualTransitionPresetId(selection)) {
      return selection;
    }
    return params.genreDefault ?? AUTO_TRANSITION_BY_MODE[params.mode];
  }
  const legacyDefault = LEGACY_DEFAULT_BY_MODE[params.mode] ?? null;
  if (!legacyDefault) return null;
  if (selection && isVisualTransitionPresetId(selection)) return selection;
  return legacyDefault;
}
