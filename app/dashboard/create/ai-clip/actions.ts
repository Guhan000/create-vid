"use server";

import { createAiClipGeneration, type AiClipCreateResult, type AiClipRequest } from "@/lib/ai-clip/create";
import { createClient } from "@/lib/supabase/server";

/** AI Clip create action: everything is validated and charged in lib/ai-clip/create.ts. */
export async function requestAiClipGeneration(input: AiClipRequest): Promise<AiClipCreateResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };
  return createAiClipGeneration(user.id, input);
}
