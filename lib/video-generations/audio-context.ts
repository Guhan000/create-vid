import { createAdminClient } from "@/lib/supabase/admin";
import { getVideoGenerationFields } from "@/lib/db/video-generations";

/** Internal generation-step use only, never expose this admin read as a public action. */
export async function readGenerationAudioContext(generationId: string) {
  const { data, error } = await getVideoGenerationFields(createAdminClient(), generationId, ["narration_locale", "production_plan", "transcript", "generator_family", "audio_timeline"]);
  if (error || !data)
    throw new Error("Could not load generation audio context.");
  return data;
}
