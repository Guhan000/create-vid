/**
 * Rollout switch for the AI Film and AI Clip create modes, read by the create
 * pages (to show the tabs) and by their server actions (to accept a request).
 * Same shape as pipeline-version.ts:
 *
 *   VIDEO_AI_MODES=off        (default) nobody sees AI Film / AI Clip
 *   VIDEO_AI_MODES=allowlist  only VIDEO_AI_MODES_USER_IDS
 *   VIDEO_AI_MODES=on         everyone
 *
 * Rows of these families always store pipeline_version = 2.
 */
export type AiModesRollout = "off" | "allowlist" | "on";

export function aiModesRollout(env: Record<string, string | undefined> = process.env): AiModesRollout {
  const value = env.VIDEO_AI_MODES?.trim().toLowerCase();
  return value === "on" || value === "allowlist" ? value : "off";
}

export function aiModesAllowedUserIds(env: Record<string, string | undefined> = process.env): Set<string> {
  return new Set(
    (env.VIDEO_AI_MODES_USER_IDS ?? "")
      .split(/[\s,]+/)
      .map((id) => id.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function aiModesEnabledFor(userId: string | null | undefined, env: Record<string, string | undefined> = process.env): boolean {
  const rollout = aiModesRollout(env);
  if (rollout === "on") return true;
  if (rollout === "off" || !userId) return false;
  return aiModesAllowedUserIds(env).has(userId.trim().toLowerCase());
}
