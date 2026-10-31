/** Workload overrides take precedence; the legacy override remains a rollback switch. */
export type TextWorkload = "video_script" | "shot_planner" | "voice_director" | "shorts_script" | "hooks" | "titles" | "channel_ideas" | "bedtime" | "hashtags" | "video_ideas" | "captions" | "descriptions" | "bios" | "would_you_rather" | "visual_qa" | "script_qa" | "duration_estimate";

export function textModel(workload: TextWorkload): string {
  return process.env[`OPENAI_${workload.toUpperCase()}_MODEL`]?.trim()
    || process.env.OPENAI_SCRIPT_MODEL?.trim()
    || "gpt-6-luna";
}

/** Keep the 4.x rollback request free of unsupported reasoning parameters. */
export function textRequestOptions(model: string, maxTokens: number) {
  return {
    model,
    max_completion_tokens: maxTokens,
    ...(/^gpt-6-luna(?:-|$)/.test(model) ? { reasoning_effort: "none" as const } : {}),
  };
}
