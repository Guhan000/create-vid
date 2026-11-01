import {
  AUTO_TRANSITION_ID,
  isTransitionSelectionId,
  isVisualTransitionPresetId,
  resolveTransitionPreset,
  type TransitionGenerationMode,
  type TransitionSelectionId,
  type VisualTransitionPresetId,
} from "../remotion/transitions";
import { renderFpsForMode } from "../remotion/v2-effects";
import type { RenderGrade } from "../remotion/types";
import { getVideoGenre } from "../video-genres/catalog";
import type { VideoPipelineVersion } from "../types/database";
import type { VideoScriptPack } from "../video-script/types";
import { resolvePipelineVersion } from "./pipeline-version";

/** Modes whose legacy (v1) renderer applied a transition at all. */
const LEGACY_TRANSITION_DEFAULT: Partial<Record<TransitionGenerationMode, VisualTransitionPresetId>> = {
  moving_ai: "whip_slide",
  full_ai: "dreamy_zoom",
  avatar: "cross_zoom",
  talking_character: "ripple_warp",
};

/** Modes that get the opening hook card by default in v2. */
const HOOK_MODES = new Set<TransitionGenerationMode>(["moving_ai", "full_ai", "stock", "gameplay"]);

export type CreationRenderOptions = {
  pipelineVersion: VideoPipelineVersion;
  /** "auto" only on v2 (estimated from the brief and confirmed before charging). */
  durationMode: "fixed" | "auto";
  /** Value stored in `transition_preset` and sent in the workflow payload. */
  transitionPreset: TransitionSelectionId | null;
  transitionSound: boolean;
  hookOverlay: boolean;
};

/**
 * Validate the render options a create form submits and decide the pipeline
 * version. Shared by every create action (and history retries) so all six
 * modes store the same shapes.
 */
export function resolveCreationRenderOptions(params: {
  userId: string;
  mode: TransitionGenerationMode;
  transitionPreset?: string | null;
  transitionSound?: boolean | null;
  hookOverlay?: boolean | null;
  durationMode?: string | null;
  pipelineVersion?: VideoPipelineVersion;
  env?: Record<string, string | undefined>;
}): { ok: true; options: CreationRenderOptions } | { ok: false; error: string } {
  const durationMode = params.durationMode ?? "fixed";
  if (durationMode !== "fixed" && durationMode !== "auto") {
    return { ok: false, error: "Invalid duration mode." };
  }
  const requested = params.transitionPreset?.trim() || null;
  if (requested !== null && !isTransitionSelectionId(requested)) {
    return { ok: false, error: "Invalid transition preset." };
  }
  const pipelineVersion = params.pipelineVersion ?? resolvePipelineVersion(params.userId, params.env);
  let transitionPreset: TransitionSelectionId | null;
  if (pipelineVersion === 2) {
    transitionPreset = requested ?? AUTO_TRANSITION_ID;
  } else {
    // v1 renders cannot resolve "auto": store what the legacy renderer used.
    const legacyDefault = LEGACY_TRANSITION_DEFAULT[params.mode] ?? null;
    transitionPreset = legacyDefault
      ? requested && isVisualTransitionPresetId(requested) ? requested : legacyDefault
      : null;
  }
  return {
    ok: true,
    options: {
      pipelineVersion,
      durationMode: pipelineVersion === 2 ? durationMode : "fixed",
      transitionPreset,
      transitionSound: params.transitionSound ?? true,
      hookOverlay: (params.hookOverlay ?? true) && HOOK_MODES.has(params.mode),
    },
  };
}

/** Inputs every orchestrator already has when building the render props. */
export type RenderProfileSource = {
  generationMode: TransitionGenerationMode;
  pipelineVersion?: VideoPipelineVersion;
  transitionPreset?: string | null;
  transitionSound?: boolean;
  hookOverlay?: boolean;
};

export type RenderProfile = {
  pipelineVersion: VideoPipelineVersion;
  transitionPreset: VisualTransitionPresetId | null;
  fps?: number;
  hookText?: string | null;
  emphasisPhrases?: string[];
  transitionSound?: boolean;
  grade?: RenderGrade | null;
};

/**
 * The render-time view of a generation's options, computed identically by the
 * Inngest function and the Cloudflare workflow. v1 returns only the legacy
 * transition default so its props stay unchanged.
 */
export function buildRenderProfile(
  source: RenderProfileSource,
  script: Pick<VideoScriptPack, "title" | "productionPlan" | "genre"> | null,
): RenderProfile {
  const pipelineVersion = source.pipelineVersion === 2 ? 2 : 1;
  const genre = pipelineVersion === 2 ? getVideoGenre(script?.genre) : null;
  const transitionPreset = resolveTransitionPreset({
    selection: source.transitionPreset,
    mode: source.generationMode,
    pipelineVersion,
    // Genre presets apply to the faceless modes that have a genre picker.
    genreDefault: source.generationMode === "moving_ai" || source.generationMode === "full_ai"
      ? genre?.transition ?? null : null,
  });
  if (pipelineVersion === 1) return { pipelineVersion, transitionPreset };
  const emphasisPhrases = (script?.productionPlan?.beats ?? [])
    .flatMap((beat) => beat.emphasis ?? [])
    .map((phrase) => phrase.trim())
    .filter(Boolean);
  return {
    pipelineVersion,
    transitionPreset,
    fps: renderFpsForMode(source.generationMode, pipelineVersion),
    hookText: source.hookOverlay !== false && HOOK_MODES.has(source.generationMode)
      ? script?.title ?? null
      : null,
    emphasisPhrases,
    transitionSound: source.transitionSound !== false,
    grade: genre && (source.generationMode === "moving_ai" || source.generationMode === "full_ai") ? genre.grade : null,
  };
}
