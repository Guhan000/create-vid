import type { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { createElevenLabsClient } from "./client";

export type ElevenLabsVoiceOption = {
  voiceId: string;
  name: string;
  category: string | null;
  description: string | null;
  previewUrl: string | null;
  labels: Record<string, string>;
  isOwner: boolean;
  verifiedLanguages?: {
    language: string;
    modelId: string;
    accent?: string;
    locale?: string;
    previewUrl?: string;
  }[];
  compatibleModelIds?: string[];
  recommended?: boolean;
};

export type ElevenLabsVoiceFilters = {
  search?: string;
  category?: string;
  voiceType?: string;
  gender?: string;
  age?: string;
  accent?: string;
  language?: string;
  /** Ranking hints only: ElevenLabs voices are multilingual. */
  preferredLanguage?: string;
  preferredModelId?: string;
  locale?: string;
  pageSize?: number;
  modelId?: string;
  style?: string;
  useCase?: string;
};

async function getClient(): Promise<ElevenLabsClient> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing ELEVENLABS_API_KEY for voices.");
  }
  return await createElevenLabsClient({ apiKey, timeoutInSeconds: 15, maxRetries: 1 });
}

function normalizeLabelValue(value: string | undefined): string {
  return (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function matchesLabelFilter(
  labels: Record<string, string>,
  key: string,
  expected?: string,
): boolean {
  if (!expected?.trim()) {
    return true;
  }
  const actual = normalizeLabelValue(labels[key]);
  const wanted = normalizeLabelValue(expected);
  return Boolean(actual) && actual === wanted;
}

const voiceCache = new Map<
  string,
  { expires: number; voices: ElevenLabsVoiceOption[] }
>();
let cacheAccount: string | undefined;

export async function listElevenLabsVoices(
  filters: ElevenLabsVoiceFilters,
): Promise<ElevenLabsVoiceOption[]> {
  const client = await getClient();
  // Metadata only; bounded, short-lived, and invalidated when the account key changes.
  if (cacheAccount !== process.env.ELEVENLABS_API_KEY) {
    voiceCache.clear();
    cacheAccount = process.env.ELEVENLABS_API_KEY;
  }
  const cacheKey = JSON.stringify(filters);
  const cached = voiceCache.get(cacheKey);
  if (cached && cached.expires > Date.now())
    return structuredClone(cached.voices);
  const pageSize = Number.isFinite(filters.pageSize)
    ? Math.max(1, Math.min(100, Math.floor(filters.pageSize!)))
    : 100;
  const requestedVoiceType = filters.voiceType?.trim() || undefined;
  const search = filters.search?.trim() || undefined;
  const category = filters.category?.trim() || undefined;

  const abortSignal = AbortSignal.timeout(30_000);
  let voices: Awaited<ReturnType<typeof client.voices.search>>["voices"] = [];

  let nextPageToken: string | undefined;
  const tokens = new Set<string>();
  for (let page = 0; page < 20; page++) {
    const response = await client.voices.search(
      {
        pageSize,
        search,
        category,
        voiceType: requestedVoiceType,
        sort: "name",
        sortDirection: "asc",
        nextPageToken,
        includeTotalCount: false,
      },
      { abortSignal },
    );
    voices.push(...(response.voices ?? []));
    if (!response.hasMore) break;
    const token = response.nextPageToken;
    if (!token || tokens.has(token) || page === 19) {
      throw new Error(
        "Voice catalog pagination incomplete; narrow the search and retry.",
      );
    }
    tokens.add(token);
    nextPageToken = token;
  }

  if (voices.length === 0 && !requestedVoiceType) {
    const fallback = await client.voices.getAll(
      { showLegacy: true },
      { abortSignal },
    );
    voices = fallback.voices ?? [];
  }

  const deduped = new Map<string, (typeof voices)[number]>();
  for (const voice of voices) {
    if (voice.voiceId && !deduped.has(voice.voiceId)) {
      deduped.set(voice.voiceId, voice);
    }
  }

  const normalized = Array.from(deduped.values())
    .map((voice) => {
      const labels = voice.labels ?? {};
      const localizedPreview = voice.verifiedLanguages?.find(
        (entry) =>
          (!filters.modelId || entry.modelId === filters.modelId) &&
          (!filters.locale ||
            normalizeLabelValue(entry.locale) ===
              normalizeLabelValue(filters.locale)) &&
          (!filters.language ||
            normalizeLabelValue(entry.language) ===
              normalizeLabelValue(filters.language)),
      );
      return {
        voiceId: voice.voiceId,
        name: (voice.name ?? "").trim() || "Untitled voice",
        category: voice.category ?? null,
        description: voice.description?.trim() || null,
        previewUrl:
          filters.locale || filters.language
            ? localizedPreview?.previewUrl?.trim() || null
            : voice.previewUrl?.trim() || null,
        labels,
        isOwner: Boolean(voice.isOwner),
        verifiedLanguages: voice.verifiedLanguages ?? [],
        compatibleModelIds: voice.highQualityBaseModelIds ?? [],
      } satisfies ElevenLabsVoiceOption;
    })
    .filter((voice) => Boolean(voice.voiceId));

  const result = filterAndRankVoices(normalized, filters);
  if (voiceCache.size >= 32) voiceCache.delete(voiceCache.keys().next().value!);
  voiceCache.set(cacheKey, {
    expires: Date.now() + 60_000,
    voices: structuredClone(result),
  });
  return result;
}

/**
 * Label/model/language filters and ranking over normalized voices. Shared by
 * the live ElevenLabs listing and the R2 voice catalog snapshot, so both
 * order the picker the same way. `recommended` is read from the environment
 * here, never trusted from stored data.
 */
export function filterAndRankVoices(
  voices: readonly ElevenLabsVoiceOption[],
  filters: ElevenLabsVoiceFilters,
): ElevenLabsVoiceOption[] {
  const recommendedIds = new Set(
    (process.env.ELEVENLABS_RECOMMENDED_VOICE_IDS ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  );
  const filtered = voices
    .map((voice) => ({
      ...voice,
      verifiedLanguages: voice.verifiedLanguages ?? [],
      compatibleModelIds: voice.compatibleModelIds ?? [],
      recommended: recommendedIds.has(voice.voiceId),
    }))
    .filter((voice) => Boolean(voice.voiceId))
    .filter((voice) =>
      matchesLabelFilter(voice.labels, "gender", filters.gender),
    )
    .filter((voice) => matchesLabelFilter(voice.labels, "age", filters.age))
    .filter(
      (voice) =>
        matchesLabelFilter(voice.labels, "accent", filters.accent) ||
        voice.verifiedLanguages.some((v) =>
          matchesLabelFilter(
            { accent: v.accent ?? "" },
            "accent",
            filters.accent,
          ),
        ),
    )
    .filter((voice) => matchesLabelFilter(voice.labels, "style", filters.style))
    .filter((voice) =>
      matchesLabelFilter(voice.labels, "use_case", filters.useCase),
    )
    .filter(
      (voice) =>
        !filters.modelId ||
        voice.compatibleModelIds.includes(filters.modelId) ||
        voice.verifiedLanguages.some((v) => v.modelId === filters.modelId),
    )
    .filter((voice) => {
      if (!filters.language && !filters.locale) return true;
      const matchingVerified = voice.verifiedLanguages.some(
        (v) =>
          (!filters.modelId || v.modelId === filters.modelId) &&
          matchesLabelFilter(
            { language: v.language, locale: v.locale ?? "" },
            "language",
            filters.language,
          ) &&
          matchesLabelFilter(
            { locale: v.locale ?? "" },
            "locale",
            filters.locale,
          ),
      );
      return (
        matchingVerified ||
        (matchesLabelFilter(voice.labels, "language", filters.language) &&
          matchesLabelFilter(voice.labels, "locale", filters.locale))
      );
    });

  const preferredLanguage = filters.preferredLanguage ?? filters.language;
  const nativeScore = (voice: (typeof filtered)[number]) =>
    voice.verifiedLanguages.some(
      (v) =>
        (filters.locale &&
          normalizeLabelValue(v.locale) ===
            normalizeLabelValue(filters.locale)) ||
        (preferredLanguage &&
          normalizeLabelValue(v.language) ===
            normalizeLabelValue(preferredLanguage)),
    )
      || (preferredLanguage && matchesLabelFilter(voice.labels, "language", preferredLanguage))
      ? 1
      : 0;
  return filtered.sort(
    (a, b) =>
      nativeScore(b) - nativeScore(a) ||
      Number(Boolean(filters.preferredModelId && b.compatibleModelIds.includes(filters.preferredModelId))) -
        Number(Boolean(filters.preferredModelId && a.compatibleModelIds.includes(filters.preferredModelId))) ||
      Number(b.recommended) - Number(a.recommended) ||
      a.name.localeCompare(b.name),
  );
}

export async function isElevenLabsVoiceIdAvailable(
  voiceId: string,
): Promise<boolean> {
  const id = voiceId.trim();
  if (!id) {
    return false;
  }
  const client = await getClient();
  const response = await client.voices.search({
    pageSize: 1,
    voiceIds: [id],
    includeTotalCount: false,
  });
  return response.voices.some((voice) => voice.voiceId === id);
}
