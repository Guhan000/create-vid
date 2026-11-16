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

// ---------- quality v3 (2026-11-16): ~/.claude/plans/ai-film-quality-v3.md ----------
// v2 is live in prod, so v3 is a separate stamp, opt-in until the owner turns
// it on. `isQualityV2Plan` stays strictly "v2". v3 films start from the
// original behaviour and switch on each v3 feature explicitly, so nothing a
// v2 film does can change by accident.

export const AI_FILM_QUALITY_V3 = "v3" as const;

/** Whether new AI Film plans are planned as v3 (off unless AI_FILM_QUALITY_V3=true). */
export function aiFilmQualityV3Enabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.AI_FILM_QUALITY_V3 === "true";
}

/** The version a NEW plan gets: v3 when its switch is on, else v2 when on, else the original. */
export function plannedQualityVersion(env: Record<string, string | undefined> = process.env): 1 | 2 | 3 {
  if (aiFilmQualityV3Enabled(env)) return 3;
  return aiFilmQualityV2Enabled(env) ? 2 : 1;
}

/** The version a plan was made with: 3, 2, or 1 (original / unknown). */
export function aiFilmQualityVersion(plan: Pick<AiFilmPlan, "quality"> | null | undefined): 1 | 2 | 3 {
  const quality = plan?.quality as string | undefined;
  return quality === AI_FILM_QUALITY_V3 ? 3 : quality === AI_FILM_QUALITY_V2 ? 2 : 1;
}

/** True only for plans stamped v3 at planning time. */
export function isQualityV3Plan(plan: Pick<AiFilmPlan, "quality"> | null | undefined): boolean {
  return aiFilmQualityVersion(plan) === 3;
}
