import { createClient } from "@/lib/supabase/server";

/** Auth/RLS-scoped read for evaluation and future editing; no UI changes. */
export async function readScriptPlan(generationId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in to read script planning metadata.");
  const { data, error } = await supabase.from("video_generations")
    .select("narration_locale, script_model, production_plan, planning_status, audio_timeline, visual_anchor, edit_decision_list, script_rollout, voice_direction, music_generation, voice_mastering, audio_mastering, script_quality_report, pre_render_quality_report, final_quality_report")
    .eq("id", generationId).eq("user_id", user.id).single();
  if (error || !data) throw new Error("Could not read script planning metadata.");
  return data;
}

export async function readVisualReviews(generationId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in to read visual reviews.");
  const { data, error } = await supabase.from("video_asset_reviews").select("*")
    .eq("generation_id", generationId).eq("user_id", user.id).order("scene_index");
  if (error) throw new Error("Could not read visual quality reviews.");
  return data;
}
