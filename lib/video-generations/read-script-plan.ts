import { createClient } from "@/lib/supabase/server";

/** Auth/RLS-scoped read for evaluation and future editing; no UI changes. */
export async function readScriptPlan(generationId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in to read script planning metadata.");
  const { data, error } = await supabase.from("video_generations")
    .select("narration_locale, script_model, production_plan, planning_status, audio_timeline")
    .eq("id", generationId).eq("user_id", user.id).single();
  if (error || !data) throw new Error("Could not read script planning metadata.");
  return data;
}
