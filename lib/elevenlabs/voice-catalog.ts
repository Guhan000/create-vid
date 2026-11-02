import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import {
  filterAndRankVoices,
  listElevenLabsVoices,
  type ElevenLabsVoiceFilters,
  type ElevenLabsVoiceOption,
} from "./voices";

/**
 * The voice picker reads a snapshot of the account's ElevenLabs voices from
 * R2 instead of calling ElevenLabs on every page load. Each voice's preview
 * is a pre-generated English MP3 in R2, so browsing and previewing never
 * use the account's TTS concurrency (shared with video generation).
 *
 * The owner refreshes both with scripts/generate-elevenlabs-voice-previews.mjs
 * after adding or removing voices in ElevenLabs.
 */
export const VOICE_PREVIEW_DIR = "voice-previews/elevenlabs";
export const VOICE_CATALOG_PATH = `${VOICE_PREVIEW_DIR}/catalog.json`;

export type VoiceCatalogFile = {
  version: 1;
  generatedAt: string;
  voices: ElevenLabsVoiceOption[];
};

const CATALOG_TTL_MS = 5 * 60_000;
/** A missing or broken snapshot is retried sooner, but not on every request. */
const MISSING_TTL_MS = 60_000;

let cached: { expires: number; voices: ElevenLabsVoiceOption[] | null } | null = null;

export function voicePreviewPath(voiceId: string): string {
  return `${VOICE_PREVIEW_DIR}/${voiceId}.mp3`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function stringRecord(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Validate the stored JSON; returns null when it is unusable. */
export function parseVoiceCatalog(value: unknown): ElevenLabsVoiceOption[] | null {
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.voices)) return null;
  const voices: ElevenLabsVoiceOption[] = [];
  for (const raw of value.voices) {
    if (!isRecord(raw)) continue;
    const voiceId = optionalString(raw.voiceId);
    if (!voiceId) continue;
    voices.push({
      voiceId,
      name: optionalString(raw.name) ?? "Untitled voice",
      category: optionalString(raw.category),
      description: optionalString(raw.description),
      previewUrl: optionalString(raw.previewUrl),
      labels: stringRecord(raw.labels),
      isOwner: raw.isOwner === true,
      verifiedLanguages: Array.isArray(raw.verifiedLanguages)
        ? raw.verifiedLanguages.filter(isRecord).flatMap((entry) => {
            const language = optionalString(entry.language);
            const modelId = optionalString(entry.modelId);
            if (!language || !modelId) return [];
            return [{
              language,
              modelId,
              ...(optionalString(entry.accent) ? { accent: optionalString(entry.accent)! } : {}),
              ...(optionalString(entry.locale) ? { locale: optionalString(entry.locale)! } : {}),
            }];
          })
        : [],
      compatibleModelIds: Array.isArray(raw.compatibleModelIds)
        ? raw.compatibleModelIds.filter((id): id is string => typeof id === "string")
        : [],
    });
  }
  return voices.length > 0 ? voices : null;
}

/** The R2 snapshot, cached per isolate; null when it is missing or invalid. */
export async function loadVoiceCatalog(
  fetchImpl: typeof fetch = fetch,
  now = Date.now(),
): Promise<ElevenLabsVoiceOption[] | null> {
  if (cached && cached.expires > now) return cached.voices;
  let voices: ElevenLabsVoiceOption[] | null = null;
  try {
    const response = await fetchImpl(dashboardAssetUrl(VOICE_CATALOG_PATH), {
      signal: AbortSignal.timeout(5_000),
    });
    if (response.ok) voices = parseVoiceCatalog(await response.json());
    if (!voices) console.warn("Voice catalog snapshot unavailable; using the live ElevenLabs list.", { status: response.status });
  } catch (error) {
    console.warn("Voice catalog snapshot fetch failed; using the live ElevenLabs list.", {
      message: error instanceof Error ? error.message : String(error),
    });
  }
  cached = { expires: now + (voices ? CATALOG_TTL_MS : MISSING_TTL_MS), voices };
  return voices;
}

/** Test hook: forget the cached snapshot. */
export function resetVoiceCatalogCache(): void {
  cached = null;
}

function matchesSearch(voice: ElevenLabsVoiceOption, search: string): boolean {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return [voice.name, voice.description ?? "", ...Object.values(voice.labels)]
    .some((text) => text.toLowerCase().includes(needle));
}

/**
 * Voices for the picker: the R2 snapshot when present, otherwise the live
 * ElevenLabs list (a metadata call; it never uses TTS concurrency). The
 * live list is also used for `voiceType`, which the snapshot cannot answer.
 */
export async function listPickerVoices(
  filters: ElevenLabsVoiceFilters,
  fetchImpl: typeof fetch = fetch,
): Promise<ElevenLabsVoiceOption[]> {
  if (!filters.voiceType?.trim()) {
    const catalog = await loadVoiceCatalog(fetchImpl);
    if (catalog) {
      const category = filters.category?.trim();
      const scoped = catalog.filter((voice) =>
        (!category || voice.category === category) &&
        (!filters.search || matchesSearch(voice, filters.search)));
      return filterAndRankVoices(scoped, filters);
    }
  }
  return await listElevenLabsVoices(filters);
}
