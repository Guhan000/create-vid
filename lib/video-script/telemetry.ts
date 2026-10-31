/** No narration, prompts, credentials or user identifiers in evaluation telemetry. */
export type ScriptModelObservation = {
  workload: "input_analysis" | "story_outline" | "video_script" | "shot_planner" | "hooks";
  model: string;
  attempt: number;
  latencyMs: number;
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
};
export type ScriptObserver = (observation: ScriptModelObservation) => void;

export function observeScriptModel(observer: ScriptObserver | undefined, observation: ScriptModelObservation) {
  // Diagnostics must not affect generation success.
  try { observer?.(observation); } catch { /* optional observer */ }
}
