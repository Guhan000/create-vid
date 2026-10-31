import type { VideoPipelineVersion } from "../types/database";

/**
 * Pipeline v2 rollout switch, read once per generation by the server action
 * and stored on the row (`pipeline_version`) and in the workflow payload, so
 * a job never changes behaviour mid-flight.
 *
 *   VIDEO_PIPELINE_V2=off        (default) everyone stays on v1
 *   VIDEO_PIPELINE_V2=allowlist  only VIDEO_PIPELINE_V2_USER_IDS get v2
 *   VIDEO_PIPELINE_V2=on         everyone gets v2
 */
export type PipelineV2Mode = "off" | "allowlist" | "on";

export function pipelineV2Mode(
  env: Record<string, string | undefined> = process.env,
): PipelineV2Mode {
  const value = env.VIDEO_PIPELINE_V2?.trim().toLowerCase();
  return value === "on" || value === "allowlist" ? value : "off";
}

export function pipelineV2AllowedUserIds(
  env: Record<string, string | undefined> = process.env,
): Set<string> {
  return new Set(
    (env.VIDEO_PIPELINE_V2_USER_IDS ?? "")
      .split(/[\s,]+/)
      .map((id) => id.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function resolvePipelineVersion(
  userId: string,
  env: Record<string, string | undefined> = process.env,
): VideoPipelineVersion {
  const mode = pipelineV2Mode(env);
  if (mode === "on") return 2;
  if (mode === "allowlist" && pipelineV2AllowedUserIds(env).has(userId.trim().toLowerCase())) return 2;
  return 1;
}
