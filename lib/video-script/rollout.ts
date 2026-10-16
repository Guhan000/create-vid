import { textModel } from "./model-config";
import type { ScriptModelObservation } from "./telemetry";

export type ScriptRollout = {
  version: 1;
  cohort: "control" | "candidate" | "shadow";
  primaryModel: string;
  shadowModel: string | null;
  primary?: { valid: boolean; observations: ScriptModelObservation[] };
  shadow?: { valid: boolean; observations: ScriptModelObservation[]; script?: { title: string; fullVoiceoverScript: string } };
};

function percentage(name: string): number {
  const value = Number(process.env[name] ?? 0);
  if (!Number.isFinite(value) || value < 0 || value > 100) throw new Error(`${name} must be 0..100.`);
  return value;
}

/** Stable allocation without identifiers in logs or mutable global model overrides. */
export function scriptRollout(generationId: string): ScriptRollout {
  const candidate = percentage("VIDEO_SCRIPT_CANARY_PERCENT");
  const shadow = percentage("VIDEO_SCRIPT_SHADOW_PERCENT");
  if (candidate + shadow > 100) throw new Error("Canary and shadow percentages must total <=100.");
  let hash = 2166136261;
  for (const character of `script-rollout-v1:${generationId}`) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  const bucket = (hash >>> 0) % 10000 / 100;
  const cohort = bucket < candidate ? "candidate" : bucket < candidate + shadow ? "shadow" : "control";
  const control = process.env.OPENAI_SCRIPT_CONTROL_MODEL?.trim();
  if (!control) throw new Error("Missing OPENAI_SCRIPT_CONTROL_MODEL for controlled rollout.");
  const target = textModel("video_script");
  if (control === target) throw new Error("Control and candidate script models must differ.");
  return { version: 1, cohort, primaryModel: cohort === "candidate" ? target : control,
    shadowModel: cohort === "shadow" ? target : null };
}
