export type VisualTransformPresetId =
  | "cinematic_drift"
  | "slow_push"
  | "parallax_float"
  | "orbit_tilt"
  | "punch_zoom"
  | "handheld_sway";

export type VisualTransformPreset = {
  id: VisualTransformPresetId;
  label: string;
  description: string;
};

export const DEFAULT_VISUAL_TRANSFORM_PRESET: VisualTransformPresetId =
  "cinematic_drift";

export const VISUAL_TRANSFORM_PRESETS: VisualTransformPreset[] = [
  {
    id: "cinematic_drift",
    label: "Cinematic Drift",
    description: "Slow Ken Burns movement with a premium editorial feel.",
  },
  {
    id: "slow_push",
    label: "Slow Push",
    description: "Steady push-in for hooks, reveals, and strong narration beats.",
  },
  {
    id: "parallax_float",
    label: "Parallax Float",
    description: "Gentle side-to-side movement that keeps generated stills alive.",
  },
  {
    id: "orbit_tilt",
    label: "Orbit Tilt",
    description: "Subtle rotate-and-drift motion for cinematic scene energy.",
  },
  {
    id: "punch_zoom",
    label: "Punch Zoom",
    description: "Trendier pulsing zoom that works well for fast social edits.",
  },
  {
    id: "handheld_sway",
    label: "Handheld Sway",
    description: "Micro shake and drift for UGC-style motion over still frames.",
  },
];

const PRESET_IDS = new Set<VisualTransformPresetId>(
  VISUAL_TRANSFORM_PRESETS.map((preset) => preset.id),
);

export function isVisualTransformPresetId(
  value: string | null | undefined,
): value is VisualTransformPresetId {
  return Boolean(value && PRESET_IDS.has(value as VisualTransformPresetId));
}

export function normalizeVisualTransformPreset(
  value: string | null | undefined,
): VisualTransformPresetId {
  return isVisualTransformPresetId(value)
    ? value
    : DEFAULT_VISUAL_TRANSFORM_PRESET;
}

export function getVisualTransformPreset(
  id: string | null | undefined,
): VisualTransformPreset {
  return (
    VISUAL_TRANSFORM_PRESETS.find(
      (preset) => preset.id === normalizeVisualTransformPreset(id),
    ) ?? VISUAL_TRANSFORM_PRESETS[0]
  );
}
