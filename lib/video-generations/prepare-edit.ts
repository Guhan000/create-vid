import { createAdminClient } from "@/lib/supabase/admin";
import { getVideoGenerationFields, updateVideoGenerationIfUnset } from "@/lib/db/video-generations";
import { buildEditDecisionList, scriptForEdits } from "@/lib/remotion/edit-decisions";
import type { VideoScriptPack } from "@/lib/video-script/types";
import { NATURAL_TOLERANCE_SECONDS } from "@/lib/video-workflow/natural-timing";
import { narratedDuration } from "@/lib/video-generations/duration";

/** Durable, shared barrier after transcription and before either engine creates assets. */
export async function prepareGenerationEdit(generationId: string, script: VideoScriptPack): Promise<VideoScriptPack> {
  const db = createAdminClient();
  const { data, error } = await getVideoGenerationFields(db, generationId, ["generator_family", "transcript", "duration_seconds", "edit_decision_list", "pipeline_version"]);
  if (error || !data) throw new Error("Could not load edit inputs.");
  if (data.generator_family !== "faceless") return script;
  if (data.edit_decision_list) return scriptForEdits(script, data.edit_decision_list);
  if (process.env.VIDEO_SHOT_EDITING_ENABLED !== "true") return script;
  if (!data.transcript) throw new Error("Shot editing requires narration timestamps.");
  let edits: ReturnType<typeof buildEditDecisionList>;
  try {
    // v2 narration may land anywhere in target ± 7s (plus trailing audio).
    edits = buildEditDecisionList(script, data.transcript, narratedDuration(data.duration_seconds),
      data.pipeline_version === 2 ? NATURAL_TOLERANCE_SECONDS + 1 : undefined);
  } catch (error) {
    // Shot editing is an enhancement on top of a fully paid-for narration. If
    // the plan is missing or no phrase-safe cut sequence exists, fall back to
    // the standard scene timing instead of failing the generation.
    const message = error instanceof Error ? error.message : String(error);
    if (!/^(Shot editing requires|Shot editing needs|No safe phrase-aligned edit|Narration exceeds)/.test(message)) throw error;
    console.warn("Shot editing unavailable; using standard scene timing", { generationId, reason: message });
    return script;
  }
  const expanded = scriptForEdits(script, edits);
  const { error: saveError } = await updateVideoGenerationIfUnset(db, generationId, "edit_decision_list", {
    edit_decision_list: edits,
    scenes: expanded.scenes.map((s) => ({ ...s, image: null, video: null })),
  });
  if (saveError) throw new Error("Could not persist edit decisions.");
  // Read the winner of a concurrent claim, never render a different edit from storage.
  const { data: saved, error: readError } = await getVideoGenerationFields(db, generationId, ["edit_decision_list"]);
  if (readError || !saved?.edit_decision_list) throw new Error("Could not confirm edit decisions.");
  return scriptForEdits(script, saved.edit_decision_list);
}
