/** Workload overrides take precedence; the legacy override remains a rollback switch. */
export type TextWorkload = "video_script" | "shot_planner" | "voice_director" | "shorts_script" | "hooks" | "titles" | "channel_ideas" | "bedtime" | "hashtags" | "video_ideas" | "captions" | "descriptions" | "bios" | "would_you_rather" | "story" | "video_prompts" | "film_script" | "visual_qa" | "script_qa" | "duration_estimate";

export function textModel(workload: TextWorkload): string {
  return process.env[`OPENAI_${workload.toUpperCase()}_MODEL`]?.trim()
    || process.env.OPENAI_SCRIPT_MODEL?.trim()
    || "gpt-6-luna";
}

export type ReasoningEffort = "none" | "low" | "medium" | "high";

/**
 * Pipeline v2 reasoning for the workloads that shape the story. Override per
 * workload with OPENAI_{WORKLOAD}_REASONING=none|low|medium|high.
 */
export function workloadReasoning(
  workload: TextWorkload,
  env: Record<string, string | undefined> = process.env,
): ReasoningEffort {
  const configured = env[`OPENAI_${workload.toUpperCase()}_REASONING`]?.trim();
  if (configured === "none" || configured === "low" || configured === "medium" || configured === "high") return configured;
  return workload === "video_script" || workload === "shot_planner" ? "low" : "none";
}

const REASONING_MODEL = /^gpt-6-luna(?:-|$)/;

/**
 * Keep the 4.x rollback request free of unsupported reasoning parameters.
 * Reasoning models accept a custom temperature only with reasoning "none";
 * with reasoning on, only the default (1) is allowed, so it is omitted.
 */
export function textRequestOptions(
  model: string,
  maxTokens: number,
  reasoning: ReasoningEffort = "none",
  temperature?: number,
) {
  const reasons = REASONING_MODEL.test(model);
  const effectiveReasoning = reasons ? reasoning : "none";
  return {
    model,
    // Reasoning tokens share the completion budget; keep room for the answer.
    max_completion_tokens: effectiveReasoning === "none" ? maxTokens : maxTokens + 4096,
    ...(reasons ? { reasoning_effort: reasoning } : {}),
    ...(temperature !== undefined && effectiveReasoning === "none" ? { temperature } : {}),
  };
}
