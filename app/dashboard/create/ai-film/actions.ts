"use server";

import { createAiFilmGeneration, type AiFilmCreateResult, type AiFilmRequest } from "@/lib/ai-film/create";
import { getRequestAuth } from "@/lib/auth/session";

/** AI Film create action: everything is validated and charged in lib/ai-film/create.ts. */
export async function requestAiFilmGeneration(input: AiFilmRequest): Promise<AiFilmCreateResult> {
  const { user } = await getRequestAuth();
  if (!user) return { ok: false, error: "You must be signed in." };
  return createAiFilmGeneration(user.id, input);
}
