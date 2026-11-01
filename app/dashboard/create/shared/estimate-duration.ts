"use server";

import { createClient } from "@/lib/supabase/server";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import { estimateVideoDuration, type DurationTier } from "@/lib/video-script/estimate-duration";

const WINDOW_MS = 60_000;
const MAX_ESTIMATES_PER_WINDOW = 20;
/** Best-effort per-isolate limiter: the estimate is cheap but not free. */
const recentEstimates = new Map<string, number[]>();

function allowEstimate(userId: string, now = Date.now()): boolean {
  const recent = (recentEstimates.get(userId) ?? []).filter((at) => now - at < WINDOW_MS);
  if (recent.length >= MAX_ESTIMATES_PER_WINDOW) {
    recentEstimates.set(userId, recent);
    return false;
  }
  recent.push(now);
  recentEstimates.set(userId, recent);
  if (recentEstimates.size > 5000) recentEstimates.clear();
  return true;
}

/**
 * Auto length: the target (30/60/90) that tells this brief best. The form
 * shows the result with its credit cost before anything is charged.
 */
export async function estimateAutoDuration(input: {
  prompt: string;
  scriptMode?: boolean;
  mode: string;
}): Promise<{ ok: true; durationSeconds: DurationTier } | { ok: false; error: string }> {
  const prompt = input.prompt.trim();
  if (prompt.length < 8) return { ok: false, error: "Add at least 8 characters to continue." };
  if (prompt.length > MAX_VIDEO_PROMPT_LENGTH) {
    return { ok: false, error: `Keep your prompt under ${MAX_VIDEO_PROMPT_LENGTH} characters.` };
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };
  if (!allowEstimate(user.id)) {
    return { ok: false, error: "Too many length checks in a minute. Pick a length or try again shortly." };
  }
  const estimate = await estimateVideoDuration({
    prompt,
    scriptMode: Boolean(input.scriptMode),
    mode: input.mode.slice(0, 40),
  });
  return { ok: true, durationSeconds: estimate.durationSeconds };
}
