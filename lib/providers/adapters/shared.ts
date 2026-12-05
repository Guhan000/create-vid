import type { SubmitResult } from "../types";

/**
 * Rewrites neutral reference tokens ({{image:1}}, {{video:2}}, {{audio:1}})
 * to a provider's syntax: "at" → @Image1 (Seedance 2.5 on Atlas), "plain" →
 * "image 1" (Seedance 2.0 on Atlas, and the default elsewhere).
 */
export function citeRefs(prompt: string, style: "at" | "plain"): string {
  return prompt.replace(/\{\{(image|video|audio):(\d+)\}\}/g, (_, kind: string, n: string) =>
    style === "at" ? `@${kind[0].toUpperCase()}${kind.slice(1)}${n}` : `${kind} ${n}`,
  );
}

/** Stable 31-bit seed from a key (FNV-1a), so a retried job keeps its look where seeds exist. */
export function seedFrom(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 2_147_483_647;
}

export function retryAfter(headers: Headers): number | undefined {
  const value = Number(headers.get("retry-after"));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

export async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const value = (await res.json()) as unknown;
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const obj = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/**
 * Sends a submit and classifies transport failures: a throw before any
 * response, or a 5xx, may have started a job ("ambiguous"), unless the
 * caller handles that status itself.
 */
export async function sendSubmit(
  fetchImpl: (input: string, init?: RequestInit) => Promise<Response>,
  url: string,
  init: RequestInit,
): Promise<{ res: Response } | { result: SubmitResult }> {
  try {
    return { res: await fetchImpl(url, init) };
  } catch (err) {
    return { result: { kind: "ambiguous", message: `Network error on submit: ${err instanceof Error ? err.message : String(err)}` } };
  }
}
