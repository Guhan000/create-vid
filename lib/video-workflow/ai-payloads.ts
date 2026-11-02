/**
 * Workflow payloads for the two no-voiceover families. They are separate from
 * VideoGenerationWorkflowPayload on purpose: the narrated pipeline (and its
 * `VideoGenerationMode` union) stays untouched, and each orchestrator branches
 * on `isAiWorkflowPayload` before any narrated step runs.
 *
 * Dispatch and the orchestrator branches accept these payloads from Phase 4
 * (AI Film) and Phase 6 (AI Clip); until then nothing creates them.
 */
import type { CaptionSettings } from "@/lib/captions/styles";
import type { AiClipSettings } from "@/lib/ai-clip/settings";
import type { AiFilmSettings } from "@/lib/ai-film/settings";
import type { VideoGenerationAspectId, VideoGenerationDuration } from "@/lib/types/database";

export type AiFilmWorkflowPayload = {
  generationId: string;
  userId: string;
  /** See VideoGenerationWorkflowPayload.capacityGates. */
  capacityGates?: boolean;
  generationMode: "ai_film";
  prompt: string;
  durationSeconds: VideoGenerationDuration;
  aspect: VideoGenerationAspectId;
  /** AI modes always render on the v2 renderer. */
  pipelineVersion: 2;
  /** Visual style id (lib/video-styles), or null = match the references / brief. */
  videoStyle: string | null;
  /** "off" or a v2 caption style; captions come from the film's own speech. */
  captionStyleId: string;
  captionSettings: CaptionSettings | null;
  aiFilm: AiFilmSettings;
};

export type AiClipWorkflowPayload = {
  generationId: string;
  userId: string;
  /** See VideoGenerationWorkflowPayload.capacityGates. */
  capacityGates?: boolean;
  generationMode: "ai_clip";
  /** Sent to the model word for word. */
  prompt: string;
  aspect: VideoGenerationAspectId;
  pipelineVersion: 2;
  aiClip: AiClipSettings;
};

export type AiWorkflowPayload = AiFilmWorkflowPayload | AiClipWorkflowPayload;

export function isAiWorkflowPayload(payload: { generationMode?: unknown }): payload is AiWorkflowPayload {
  return payload.generationMode === "ai_film" || payload.generationMode === "ai_clip";
}
