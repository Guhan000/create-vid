/**
 * Stock footage (R2a · A3, D1): Pexels first, then Pixabay, ported from
 * Classic's lib/stock-video (search, file choice and scoring) to plain
 * fetch so it runs in the engine Worker. Search is free; the chosen clip is
 * streamed into R2 by the engine (episode-stock.ts).
 *
 * STOCK_MODE=live searches for real (needs PEXELS_API_KEY and/or
 * PIXABAY_API_KEY); anything else is the mock, which returns the fixture
 * clip ($0). In the mock, a query with "[mock:none]" finds nothing, to
 * test the fallback to a still.
 */
import type { FetchLike } from "@/lib/providers/types";

export type StockOrientation = "portrait" | "landscape" | "square";
export type StockProvider = "pexels" | "pixabay" | "mock";

export type StockCandidate = {
  provider: StockProvider;
  sourceId: string;
  /** The clip's page (credit). */
  sourceUrl: string;
  downloadUrl: string;
  seconds: number;
  width: number;
  height: number;
  author: string | null;
  query: string;
};

export type StockSearchInput = {
  query: string;
  /** The video's shape, e.g. "9:16". */
  aspect: string;
  orientation: StockOrientation;
  /** The clip's length in the video. */
  seconds: number;
  /** Clips already used in this video, as "provider:sourceId". */
  exclude?: Set<string>;
};

export type StockSearch = {
  mode: "mock" | "live";
  /** The best clip for the query, or null when nothing fits. Errors from one site fall through to the other. */
  find(input: StockSearchInput): Promise<StockCandidate | null>;
  /** R4 · E-D8: the usable clips of the right shape, best first, for the editor's search (at most `limit`). */
  list(input: StockSearchInput, limit?: number): Promise<StockCandidate[]>;
};

/** Usable candidates of the right shape, best first. */
export function rankStock(candidates: StockCandidate[], input: StockSearchInput, limit = 12): StockCandidate[] {
  return candidates
    .filter((c) => c.seconds > 0 && aspectScore(c, input) >= 0)
    .sort((a, b) => scoreStock(b, input) - scoreStock(a, input))
    .slice(0, limit);
}

const TIMEOUT_MS = 15_000;
/** Larger files are slow to copy and decode (Classic's limit). */
const MAX_BYTES = 150 * 1024 * 1024;

export function orientationFor(aspect: string): StockOrientation {
  const [w, h] = aspect.split(":").map(Number);
  if (!(w > 0 && h > 0)) return "portrait";
  if (Math.abs(w - h) / Math.max(w, h) < 0.05) return "square";
  return w > h ? "landscape" : "portrait";
}

export function ratioFor(aspect: string): number {
  const [w, h] = aspect.split(":").map(Number);
  return w > 0 && h > 0 ? w / h : 9 / 16;
}

// ------------------------------------------------------------------ scoring
function shapeScore(width: number, height: number, orientation: StockOrientation): number {
  const portrait = height > width;
  const landscape = width > height;
  const square = Math.abs(width - height) <= Math.max(width, height) * 0.15;
  return (orientation === "portrait" && portrait) || (orientation === "landscape" && landscape) || (orientation === "square" && square) ? 40 : -20;
}

function durationScore(seconds: number, target: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return -100;
  const delta = Math.abs(seconds - target);
  const covers = seconds >= target;
  return (covers ? 35 : 15) - delta * (covers ? 0.7 : 2.5);
}

function aspectScore(c: StockCandidate, input: StockSearchInput): number {
  if (!c.width || !c.height) return -50;
  return Math.max(-60, 40 - Math.abs(c.width / c.height - ratioFor(input.aspect)) * 70);
}

function resolutionScore(c: StockCandidate): number {
  const long = Math.max(c.width, c.height);
  const short = Math.min(c.width, c.height);
  if (long >= 1920 || short >= 1080) return 25;
  if (long >= 1280 || short >= 720) return 18;
  if (long >= 854 || short >= 480) return 8;
  return -10;
}

export function scoreStock(c: StockCandidate, input: StockSearchInput): number {
  return aspectScore(c, input) + durationScore(c.seconds, input.seconds) + resolutionScore(c) + (input.exclude?.has(`${c.provider}:${c.sourceId}`) ? -100 : 0);
}

/** The best usable clip: right shape first (cropping 16:9 into 9:16 throws most of it away), then length and size. */
export function pickStock(candidates: StockCandidate[], input: StockSearchInput): StockCandidate | null {
  const usable = candidates.filter((c) => !input.exclude?.has(`${c.provider}:${c.sourceId}`) && c.seconds > 0);
  const sorted = usable.sort((a, b) => scoreStock(b, input) - scoreStock(a, input));
  return sorted.find((c) => aspectScore(c, input) >= 0) ?? null;
}

// -------------------------------------------------------------------- query
const STOP_WORDS = new Set(
  "a an and are as at be by cinematic close color composition depth dramatic frame from gentle high in into is lens lighting low mood no of on or scene shallow shot style text the to ui video watermark with this that their they them his her its was were has have will just over then than".split(" "),
);

/** A short keyword query from free text (Classic's scene keywords). */
export function keywordQuery(text: string): string | null {
  const counts = new Map<string, number>();
  for (const word of text.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/)) {
    if (word.length > 2 && !STOP_WORDS.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  const words = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).map(([w]) => w);
  return words.length ? words.slice(0, 5).join(" ").slice(0, 96).trim() : null;
}

export function cleanQuery(query: string): string {
  return query.replace(/\s+/g, " ").replace(/[^\p{L}\p{M}\p{N}\s\-[\]:]/gu, "").trim().slice(0, 96);
}

/** Queries to try in order: the planner's, then keywords from the clip, then from the title. At most 3. */
export function stockQueries(parts: { query?: string; summary?: string; narration?: string; prompt?: string; title?: string }): string[] {
  const out: string[] = [];
  for (const q of [parts.query, keywordQuery(`${parts.summary ?? ""} ${parts.narration ?? ""} ${parts.prompt ?? ""}`), keywordQuery(parts.title ?? "")]) {
    const clean = q ? cleanQuery(q) : "";
    if (clean && !out.some((o) => o.toLowerCase() === clean.toLowerCase())) out.push(clean);
  }
  return out.slice(0, 3);
}

// ------------------------------------------------------------------- Pexels
type PexelsFile = { quality?: string; file_type?: string; width?: number | null; height?: number | null; link?: string };
type PexelsVideo = { id: number; url: string; duration: number; user?: { name?: string }; video_files?: PexelsFile[] };

function pexelsFileScore(f: PexelsFile, orientation: StockOrientation): number {
  if (f.file_type !== "video/mp4" || !f.width || !f.height || !f.link) return -Infinity;
  const long = Math.max(f.width, f.height);
  const resolution = long >= 1920 ? 20 : long >= 1280 ? 18 : long >= 854 ? 8 : -12;
  return shapeScore(f.width, f.height, orientation) + resolution + (f.quality === "hd" ? 10 : 0) - (long > 2200 ? 16 : 0);
}

export async function searchPexels(fetchImpl: FetchLike, apiKey: string, input: StockSearchInput): Promise<StockCandidate[]> {
  const url = new URL("https://api.pexels.com/v1/videos/search");
  url.searchParams.set("query", input.query);
  url.searchParams.set("orientation", input.orientation);
  url.searchParams.set("size", "medium");
  url.searchParams.set("locale", "en-US");
  url.searchParams.set("per_page", "30");
  const res = await fetchImpl(url.toString(), { headers: { Authorization: apiKey }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Pexels search failed (HTTP ${res.status}).`);
  const data = (await res.json()) as { videos?: PexelsVideo[] };
  const out: StockCandidate[] = [];
  for (const v of data.videos ?? []) {
    const file = [...(v.video_files ?? [])].sort((a, b) => pexelsFileScore(b, input.orientation) - pexelsFileScore(a, input.orientation))[0];
    if (!file || pexelsFileScore(file, input.orientation) === -Infinity) continue;
    out.push({ provider: "pexels", sourceId: String(v.id), sourceUrl: v.url, downloadUrl: file.link!, seconds: v.duration, width: file.width!, height: file.height!, author: v.user?.name ?? null, query: input.query });
  }
  return out;
}

// ------------------------------------------------------------------ Pixabay
type PixabayFile = { url?: string; width: number; height: number; size?: number };
type PixabayVideo = { id: number; pageURL: string; duration: number; user?: string; videos?: Partial<Record<"large" | "medium" | "small" | "tiny", PixabayFile>> };

function pixabayFileScore(f: PixabayFile, orientation: StockOrientation): number {
  const long = Math.max(f.width, f.height);
  const short = Math.min(f.width, f.height);
  const resolution = short >= 1080 || long >= 1920 ? 24 : short >= 720 || long >= 1280 ? 22 : short >= 480 || long >= 854 ? 10 : -20;
  return shapeScore(f.width, f.height, orientation) + resolution - (long > 2200 ? 18 : 0) - (f.size && f.size > 120 * 1024 * 1024 ? 16 : 0);
}

export async function searchPixabay(fetchImpl: FetchLike, apiKey: string, input: StockSearchInput): Promise<StockCandidate[]> {
  const min = input.orientation === "landscape" ? { w: 1280, h: 720 } : { w: 720, h: 720 };
  const url = new URL("https://pixabay.com/api/videos/");
  url.searchParams.set("key", apiKey);
  url.searchParams.set("q", input.query.slice(0, 100));
  url.searchParams.set("video_type", "film");
  url.searchParams.set("min_width", String(min.w));
  url.searchParams.set("min_height", String(min.h));
  url.searchParams.set("safesearch", "true");
  url.searchParams.set("order", "popular");
  url.searchParams.set("per_page", "30");
  const res = await fetchImpl(url.toString(), { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Pixabay search failed (HTTP ${res.status}).`);
  const data = (await res.json()) as { hits?: PixabayVideo[] };
  const out: StockCandidate[] = [];
  for (const v of data.hits ?? []) {
    const files = [v.videos?.large, v.videos?.medium, v.videos?.small, v.videos?.tiny].filter((f): f is PixabayFile => Boolean(f?.url && f.width && f.height) && !(f!.size && f!.size > MAX_BYTES));
    const file = files.sort((a, b) => pixabayFileScore(b, input.orientation) - pixabayFileScore(a, input.orientation))[0];
    if (!file) continue;
    out.push({ provider: "pixabay", sourceId: String(v.id), sourceUrl: v.pageURL, downloadUrl: file.url!, seconds: v.duration, width: file.width, height: file.height, author: v.user || null, query: input.query });
  }
  return out;
}

// ----------------------------------------------------------------- searcher
export const MOCK_STOCK_SECONDS = 10;

export function mockStock(config: { fixtureBaseUrl: string }): StockSearch {
  const base = config.fixtureBaseUrl.replace(/\/$/, "");
  return {
    mode: "mock",
    async find(input) {
      if (input.query.includes("[mock:none]")) return null;
      const [w, h] = input.orientation === "landscape" ? [1920, 1080] : input.orientation === "square" ? [1080, 1080] : [1080, 1920];
      return { provider: "mock", sourceId: "fixture", sourceUrl: `${base}/clip.mp4`, downloadUrl: `${base}/clip.mp4`, seconds: MOCK_STOCK_SECONDS, width: w, height: h, author: null, query: input.query };
    },
    async list(input) {
      const one = await this.find(input);
      return one ? [one] : [];
    },
  };
}

export function liveStock(config: { pexelsKey?: string; pixabayKey?: string; fetch?: FetchLike }): StockSearch {
  const fetchImpl: FetchLike = config.fetch ?? ((input, init) => fetch(input, init));
  const sites = [
    ...(config.pexelsKey ? [(input: StockSearchInput) => searchPexels(fetchImpl, config.pexelsKey!, input)] : []),
    ...(config.pixabayKey ? [(input: StockSearchInput) => searchPixabay(fetchImpl, config.pixabayKey!, input)] : []),
  ];
  return {
    mode: "live",
    async find(input) {
      for (const search of sites) {
        try {
          const best = pickStock(await search(input), input);
          if (best) return best;
        } catch {
          // A site that is down or refuses the key: try the next one.
        }
      }
      return null;
    },
    async list(input, limit = 12) {
      const all: StockCandidate[] = [];
      for (const search of sites) {
        try {
          all.push(...(await search(input)));
        } catch {
          // As in find: skip a site that errors.
        }
      }
      return rankStock(all, input, limit);
    },
  };
}

/**
 * From the engine's settings: STOCK_MODE=live searches for real (with no key
 * set it finds nothing, so stock clips become stills); anything else is the mock.
 */
export function stockSetup(env: { STOCK_MODE?: string; PEXELS_API_KEY?: string; PIXABAY_API_KEY?: string; MOCK_FIXTURE_BASE_URL?: string }, fetchImpl?: FetchLike): StockSearch {
  const pexelsKey = env.PEXELS_API_KEY?.trim() || undefined;
  const pixabayKey = env.PIXABAY_API_KEY?.trim() || undefined;
  if (env.STOCK_MODE?.trim() === "live") return liveStock({ pexelsKey, pixabayKey, fetch: fetchImpl });
  return mockStock({ fixtureBaseUrl: env.MOCK_FIXTURE_BASE_URL?.trim() || "https://media.creatvid.com/studio-fixtures" });
}
