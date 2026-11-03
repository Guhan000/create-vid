/**
 * Uploaded images shared by AI Film (references) and AI Clip (start/end
 * frames, references). Pure shape checks only: ownership (the caller's own
 * R2 prefix) and existence are verified server-side before a generation is
 * charged (lib/references/validate.ts, Phase 3).
 */

export type AiImageRef = {
  /** R2 object key under the owner's references prefix. */
  objectKey: string;
  /** Public HTTPS URL rebuilt server-side from the key. */
  url: string;
};

export type AiReferenceRole = "character" | "object" | "place";
export const AI_REFERENCE_ROLES: readonly AiReferenceRole[] = ["character", "object", "place"];

/** Most reference images either mode accepts per generation. */
export const AI_MAX_REFERENCES = 3;
export const AI_REFERENCE_NAME_MAX = 40;

const OBJECT_KEY_MAX = 300;
const URL_MAX = 1000;

export const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

export const cleanText = (value: unknown, max: number): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

/** A well-formed image ref, or null (wrong shape, non-HTTPS URL, oversized fields). */
export function normalizeAiImageRef(input: unknown): AiImageRef | null {
  const raw = asRecord(input);
  const objectKey = typeof raw.objectKey === "string" ? raw.objectKey.trim() : "";
  const url = typeof raw.url === "string" ? raw.url.trim() : "";
  if (!objectKey || objectKey.length > OBJECT_KEY_MAX || objectKey.includes("..")) return null;
  if (!url.startsWith("https://") || url.length > URL_MAX) return null;
  return { objectKey, url };
}

export function isAiReferenceRole(value: unknown): value is AiReferenceRole {
  return typeof value === "string" && (AI_REFERENCE_ROLES as readonly string[]).includes(value);
}

/** Up to `max` distinct, well-formed refs in their original order. */
export function normalizeAiImageRefs(input: unknown, max = AI_MAX_REFERENCES): AiImageRef[] {
  const list = Array.isArray(input) ? input : [];
  const seen = new Set<string>();
  const refs: AiImageRef[] = [];
  for (const item of list) {
    const ref = normalizeAiImageRef(item);
    if (!ref || seen.has(ref.objectKey)) continue;
    seen.add(ref.objectKey);
    refs.push(ref);
    if (refs.length >= max) break;
  }
  return refs;
}

