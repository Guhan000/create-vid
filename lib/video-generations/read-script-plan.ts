import { listOwnedAssetReviews } from "@/lib/db/asset-reviews";
import { getOwnedVideoGenerationFields } from "@/lib/db/video-generations";
import { getRequestAuth } from "@/lib/auth/session";

/** Auth/RLS-scoped read for evaluation and future editing; no UI changes. */
export async function readScriptPlan(generationId: string) {
  const { supabase, user } = await getRequestAuth();
  if (!user) throw new Error("Sign in to read script planning metadata.");
  const { data, error } = await getOwnedVideoGenerationFields(supabase, generationId, user.id, ["narration_locale", "script_model", "production_plan", "planning_status", "audio_timeline", "visual_anchor", "edit_decision_list", "script_rollout", "voice_direction", "music_generation", "voice_mastering", "audio_mastering", "script_quality_report", "pre_render_quality_report", "final_quality_report"]);
  if (error || !data) throw new Error("Could not read script planning metadata.");
  return data;
}

export async function readVisualReviews(generationId: string) {
  const { supabase, user } = await getRequestAuth();
  if (!user) throw new Error("Sign in to read visual reviews.");
  const { data, error } = await listOwnedAssetReviews(supabase, generationId, user.id);
  if (error) throw new Error("Could not read visual quality reviews.");
  return data;
}
