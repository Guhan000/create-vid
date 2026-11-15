/**
 * AI Film quality v2 (owner decision, 2026-11-15, after two churned films).
 * The plan is in ~/.claude/plans/ai-film-quality-v2.md and the runbook in
 * docs/ai-film-quality-v2.md.
 *
 * A film opts in once, at planning time: `prepareAiFilmPlan` stamps
 * `quality: "v2"` on new plans while the switch is on. Every v2 behaviour
 * checks the stamp, never the env, so:
 * - films planned earlier, in-flight runs and their retries keep the exact
 *   old path, and
 * - flipping the switch never changes a film halfway through.
 *
 * Kill switch: AI_FILM_QUALITY_V2=false on the pipeline workers plans new
 * films the old way. AI Film only; no other mode reads this.
 */
import type { AiFilmPlan } from "./plan-types";

export const AI_FILM_QUALITY_V2 = "v2" as const;
export type AiFilmQualityVersion = typeof AI_FILM_QUALITY_V2;

/** Whether new AI Film plans opt in to quality v2 (on unless AI_FILM_QUALITY_V2=false). */
export function aiFilmQualityV2Enabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.AI_FILM_QUALITY_V2 !== "false";
}

/** True only for plans stamped v2 at planning time (older plans: false). */
export function isQualityV2Plan(plan: Pick<AiFilmPlan, "quality"> | null | undefined): boolean {
  return plan?.quality === AI_FILM_QUALITY_V2;
}

/** Stamp a freshly made plan (never an existing one) when the switch is on. */
export function stampQualityVersion<T extends AiFilmPlan>(plan: T, enabled: boolean): T {
  return enabled ? { ...plan, quality: AI_FILM_QUALITY_V2 } : plan;
}
