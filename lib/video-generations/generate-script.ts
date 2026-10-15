import { createAdminClient } from "@/lib/supabase/admin";
import { generateVideoScriptPack } from "@/lib/video-script/generate-script-pack";

/** Both orchestrators read the persisted locale, including legacy queued payloads. */
export async function generateVideoScriptForGeneration(
  params: Parameters<typeof generateVideoScriptPack>[0] & { generationId: string },
) {
  const { data, error } = await createAdminClient()
    .from("video_generations")
    .select("narration_locale, generator_family, video_type, aspect")
    .eq("id", params.generationId)
    .single();
  if (error || !data) throw new Error("Could not load narration settings for this generation.");
  return generateVideoScriptPack({ ...params, narrationLocale: data.narration_locale,
    planningEligible: data.generator_family === "faceless", mediaMode: data.video_type ?? undefined, aspect: data.aspect });
}
