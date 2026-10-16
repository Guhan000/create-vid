import { createAdminClient } from "@/lib/supabase/admin";

/** Internal generation-step use only, never expose this admin read as a public action. */
export async function readGenerationAudioContext(generationId: string) {
  const { data, error } = await createAdminClient()
    .from("video_generations")
    .select(
      "narration_locale, production_plan, transcript, generator_family, audio_timeline",
    )
    .eq("id", generationId)
    .single();
  if (error || !data)
    throw new Error("Could not load generation audio context.");
  return data;
}
