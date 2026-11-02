/**
 * One free retry when Replicate rejects an input at validation (HTTP 422,
 * nothing runs, nothing is billed). Each rule names an input field that the
 * live schema may not accept yet; if the 422 body mentions that field, the
 * request is retried once with the field replaced or dropped.
 *
 * Used where provider docs and Replicate's schema disagree (Pruna Pro `mode`
 * "cost", FLUX 2 `resolution` strings), so a docs mismatch never fails a video.
 */
export type ValidationFallbackRule = {
  field: string;
  /** New value; a function maps the current one. Omitted = drop the field. */
  replace?: unknown;
};

export function relaxedInputFor422(
  status: number,
  body: string,
  input: Record<string, unknown>,
  rules: readonly ValidationFallbackRule[],
): Record<string, unknown> | null {
  if (status !== 422) return null;
  const text = body.toLowerCase();
  let changed = false;
  const next = { ...input };
  for (const rule of rules) {
    if (!(rule.field in next) || !text.includes(rule.field.toLowerCase())) continue;
    const value = typeof rule.replace === "function"
      ? (rule.replace as (current: unknown) => unknown)(next[rule.field])
      : rule.replace;
    if (rule.replace === undefined) delete next[rule.field];
    else if (next[rule.field] !== value && value !== undefined) next[rule.field] = value;
    else continue;
    changed = true;
  }
  return changed ? next : null;
}

/** Pro / Pro Reference: `cost` mode is in Pruna's docs; fall back to `speed`. */
export const PRUNA_PRO_FALLBACK_RULES: readonly ValidationFallbackRule[] = [
  { field: "mode", replace: "speed" },
  { field: "enable_safety_filter" },
];

/** Story speaking shots: the schema may take one audio file as a string, not a list. */
export const PRUNA_REFERENCE_AUDIO_FALLBACK_RULES: readonly ValidationFallbackRule[] = [
  ...PRUNA_PRO_FALLBACK_RULES,
  { field: "audio", replace: (current: unknown) => (Array.isArray(current) ? current[0] : undefined) },
];

/**
 * FLUX 2 Pro/Max: the megapixel string is opt-in, and `safety_tolerance` is
 * only sent by the flagged-image fallback; drop either if the schema rejects it.
 */
export const FLUX2_FALLBACK_RULES: readonly ValidationFallbackRule[] = [
  { field: "resolution" },
  { field: "safety_tolerance" },
];
