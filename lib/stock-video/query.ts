import type { VideoScriptScene } from "@/lib/video-script/types";

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "cinematic",
  "close",
  "color",
  "composition",
  "depth",
  "dramatic",
  "frame",
  "from",
  "gentle",
  "high",
  "in",
  "into",
  "is",
  "lens",
  "lighting",
  "low",
  "mood",
  "no",
  "of",
  "on",
  "or",
  "scene",
  "shallow",
  "shot",
  "style",
  "text",
  "the",
  "to",
  "ui",
  "video",
  "watermark",
  "with",
]);

function compactWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

function scoreWords(words: string[]): string[] {
  const counts = new Map<string, number>();
  for (const word of words) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .map(([word]) => word);
}

function buildKeywordQuery(text: string): string | null {
  const words = scoreWords(compactWords(text));
  if (words.length === 0) {
    return null;
  }
  return words.slice(0, 5).join(" ").slice(0, 96).trim();
}

function normalizeQuery(query: string): string {
  return query
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, "")
    .trim()
    .slice(0, 96);
}

export function buildStockSearchQueries(params: {
  scene: VideoScriptScene;
  title: string;
  originalPrompt: string;
}): string[] {
  const candidates = [
    params.scene.stockSearchQuery,
    params.scene.localizedStockSearchQuery,
    buildKeywordQuery(`${params.scene.imagePrompt} ${params.scene.voiceover}`),
    buildKeywordQuery(params.title),
    buildKeywordQuery(params.originalPrompt),
    "cinematic background",
  ];

  const seen = new Set<string>();
  const queries: string[] = [];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const query = normalizeQuery(candidate);
    const key = query.toLowerCase();
    if (!query || seen.has(key)) continue;
    seen.add(key);
    queries.push(query);
  }
  return queries;
}
