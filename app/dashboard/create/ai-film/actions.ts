"use server";

import { createAiFilmGeneration, type AiFilmCreateResult, type AiFilmRequest } from "@/lib/ai-film/create";
import { createClient } from "@/lib/supabase/server";

/** AI Film create action: everything is validated and charged in lib/ai-film/create.ts. */
export async function requestAiFilmGeneration(input: AiFilmRequest): Promise<AiFilmCreateResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };
  return createAiFilmGeneration(user.id, input);
}
