/**
 * Studio engine Worker (R1a · A2), DEV ONLY: creatvid-studio-engine-dev on
 * the dev D1. Hosts:
 * - StudioEpisodeWorkflow: one episode render (lib/engine/episode.ts), or
 *   one saved character's images and voice sample (lib/engine/character-job.ts)
 * - ProviderGate: the per-provider in-flight counter (lib/engine/gate.ts)
 * - a small authenticated API the app calls: plan an episode, check or
 *   rewrite a script, start and watch renders
 *
 * Providers and ElevenLabs run in mock mode ($0) unless PROVIDER_MODE=live;
 * the planner (PLANNER_MODEL on Atlas, default GLM 5.4) runs only when PLANNER_MODE=live,
 * otherwise plans are built from the brief in code ($0); the final video is
 * put together on Remotion Lambda only when ASSEMBLY_MODE=lambda, otherwise
 * the mock stands the first clip in for it. Nothing here is
 * used by the live app or the prod Workers. Config and deploy:
 * wrangler.studio-engine-dev.jsonc, docs/studio/environments.md.
 */
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { durableGate } from "../lib/engine/gate";
import { runEpisode, type EngineDeps, type EpisodeInput, type StepLike } from "../lib/engine/episode";
import { runCharacterJob, type CharacterJobInput } from "../lib/engine/character-job";
import { copyStock, revoiceLines, runExport, type ExportInput, type RevoiceInput, type StockMatch } from "../lib/engine/timeline-jobs";
import { runCut, type CutInput } from "../lib/engine/cut";
import { orientationFor } from "../lib/engine/stock";
import { providerSetup, type ProviderEnv } from "../lib/providers";
import { r2Copier, r2Saver, type BucketLike } from "../lib/providers/copy";
import { elevenLabs, mockAudio, type AudioClient } from "../lib/audio/elevenlabs";
import { stockSetup } from "../lib/engine/stock";
import { lambdaAssembler, mockAssembler, type Assembler } from "../lib/engine/assemble";
import { parseVoiceList, VOICE_CATALOG_KEY, type VoiceOption } from "../lib/engine/voices";
import type { LlmClient } from "../lib/llm/gemini";
import { atlasPlanner } from "../lib/llm/atlas";
import { mediaFrameUrl } from "../lib/engine/chain";
import { planAndSaveEpisode, PlanRefused } from "../lib/engine/plan-episode";
import { FilmRefused, writeOutline } from "../lib/engine/film";
import { runFilm, type FilmInput } from "../lib/engine/film-run";
import { seriesDraft } from "../lib/engine/series-memory";
import { PlanError, type EngineTier } from "../lib/engine/plan";
import { checkScript, rewriteScript } from "../lib/engine/script-check";
import type { Aspect } from "../lib/providers/types";

export { ProviderGateObject as ProviderGate } from "../lib/engine/gate";

type Env = ProviderEnv & {
  DB: D1Database;
  MEDIA: R2Bucket;
  PROVIDER_GATE: DurableObjectNamespace;
  /** Episode renders, and saved-character jobs (payload kind "character"), share one Workflow (no config change). */
  STUDIO_EPISODE: Workflow<WorkflowInput>;
  /** Shared secret the app sends as a bearer token. */
  ENGINE_TOKEN?: string;
  /** Public base URL of the MEDIA bucket (the dev app's R2_PUBLIC_BASE_URL). */
  MEDIA_PUBLIC_BASE_URL: string;
  PROVIDER_MAX_USD_PER_DAY?: string;
  /** "live" = plan with Gemini 4 Hydrogen (needs ATLAS_API_KEY); anything else = plans built in code, $0. */
  PLANNER_MODE?: string;
  /** Atlas model id for planning (default zai-org/glm-5.4). */
  PLANNER_MODEL?: string;
  /** "on" = a clip that continues the one before starts from its last frame (needs Media Transformations on the media zone). */
  CHAIN_FRAMES?: string;
  /** Narration, voice samples, captions, music (live mode only). */
  ELEVENLABS_API_KEY?: string;
  /** "lambda" = assemble on Remotion Lambda (needs the REMOTION_* settings); anything else = mock. */
  ASSEMBLY_MODE?: string;
  REMOTION_AWS_REGION?: string;
  REMOTION_FUNCTION_NAME?: string;
  /** The dev Remotion site (remotion lambda sites create … --site-name creatvid-studio-dev). */
  REMOTION_SERVE_URL?: string;
  REMOTION_FRAMES_PER_LAMBDA?: string;
  /** R7 · L-D15: the second Remotion function (900 s timeout) for videos over 3 minutes. Unset = long renders are refused. */
  REMOTION_LONG_FUNCTION_NAME?: string;
  /** "live" = search Pexels and Pixabay for stock clips (free; needs a key below); anything else = the fixture clip. */
  STOCK_MODE?: string;
  PEXELS_API_KEY?: string;
  PIXABAY_API_KEY?: string;
};

/** Stand-in voices for mock mode when the voice snapshot isn't in the bucket. */
const MOCK_VOICES: VoiceOption[] = [
  { voiceId: "mock-voice-female", name: "Mock female", description: "warm narrator", labels: { gender: "female", age: "young", use_case: "narration" } },
  { voiceId: "mock-voice-male", name: "Mock male", description: "deep calm", labels: { gender: "male", age: "middle_aged", use_case: "conversational" } },
  { voiceId: "mock-voice-old", name: "Mock elder", description: "gravelly", labels: { gender: "male", age: "old", use_case: "characters" } },
];

function audioClient(env: Env, mock: boolean): AudioClient | null {
  if (mock) return mockAudio({ fixtureBaseUrl: env.MOCK_FIXTURE_BASE_URL?.trim() || "https://media.creatvid.com/studio-fixtures" });
  const key = env.ELEVENLABS_API_KEY?.trim();
  return key ? elevenLabs({ apiKey: key }) : null;
}

function assembler(env: Env): Assembler {
  if (env.ASSEMBLY_MODE?.trim() !== "lambda") return mockAssembler();
  const region = env.REMOTION_AWS_REGION?.trim();
  const functionName = env.REMOTION_FUNCTION_NAME?.trim();
  const serveUrl = env.REMOTION_SERVE_URL?.trim();
  if (!region || !functionName || !serveUrl) throw new Error("ASSEMBLY_MODE=lambda needs REMOTION_AWS_REGION, REMOTION_FUNCTION_NAME and REMOTION_SERVE_URL.");
  const frames = Number(env.REMOTION_FRAMES_PER_LAMBDA);
  const longFunctionName = env.REMOTION_LONG_FUNCTION_NAME?.trim();
  return lambdaAssembler({ region, functionName, serveUrl, ...(Number.isInteger(frames) && frames > 0 ? { framesPerLambda: frames } : {}), ...(longFunctionName ? { longFunctionName } : {}) });
}

async function voiceList(env: Env, mock: boolean): Promise<VoiceOption[]> {
  try {
    const obj = await env.MEDIA.get(VOICE_CATALOG_KEY);
    const voices = obj ? parseVoiceList(await obj.json()) : [];
    if (voices.length) return voices;
  } catch {
    // Missing or broken snapshot: fall through.
  }
  return mock ? MOCK_VOICES : [];
}

function planner(env: Env): LlmClient | null {
  return env.PLANNER_MODE?.trim() === "live" && env.ATLAS_API_KEY?.trim() ? atlasPlanner({ apiKey: env.ATLAS_API_KEY, model: env.PLANNER_MODEL }) : null;
}

type ScriptBody = { text?: string; targetSeconds?: number; format?: string; look?: string; aspect?: string; language?: string; tier?: string; captionStyle?: string };

function scriptInput(b: ScriptBody) {
  const seconds = Number(b.targetSeconds);
  if (typeof b.text !== "string" || b.text.length > 40_000 || !(seconds >= 5 && seconds <= 3600)) return null;
  return {
    text: b.text,
    targetSeconds: Math.round(seconds),
    format: b.format ?? "auto",
    look: b.look ?? "auto",
    aspect: (["9:16", "16:9", "1:1", "4:5"].includes(b.aspect ?? "") ? b.aspect : "9:16") as Aspect,
    language: b.language ?? "en",
    tier: (["good", "better", "best"].includes(b.tier ?? "") ? b.tier : "better") as EngineTier,
    captionStyle: b.captionStyle ?? "auto",
  };
}

const STEP_CONFIG = {
  retries: { limit: 5, delay: "10 seconds", backoff: "exponential" },
  timeout: "10 minutes",
} as const;

export function engineDeps(env: Env): EngineDeps {
  const setup = providerSetup(env);
  const cap = Number(env.PROVIDER_MAX_USD_PER_DAY);
  return {
    d1: env.DB,
    adapters: setup.adapters,
    mock: setup.mock,
    gate: durableGate(env.PROVIDER_GATE, setup.limits),
    copy: r2Copier(env.MEDIA as unknown as BucketLike),
    save: r2Saver(env.MEDIA as unknown as BucketLike),
    audio: audioClient(env, setup.mock),
    assembler: assembler(env),
    voices: () => voiceList(env, setup.mock),
    stock: stockSetup(env),
    mediaBaseUrl: env.MEDIA_PUBLIC_BASE_URL,
    planner: planner(env),
    ...(env.CHAIN_FRAMES?.trim() === "on"
      ? {
          frameGrab: setup.mock
            ? () => `${(env.MOCK_FIXTURE_BASE_URL?.trim() || "https://media.creatvid.com/studio-fixtures").replace(/\/$/, "")}/image.png`
            : (key: string, at: number) => mediaFrameUrl(env.MEDIA_PUBLIC_BASE_URL, key, at),
        }
      : {}),
    // R7 · L5: Make all starts each chapter as its own episode run and reads how it went.
    startChapter: async (episodeId: string, userId: string, runId: string) => {
      try {
        await env.STUDIO_EPISODE.create({ id: `ep-${episodeId}-${runId}`, params: { episodeId, userId, runId } });
      } catch (err) {
        if (!/already exists/i.test(String(err))) throw err;
      }
    },
    runState: async (episodeId: string, runId: string) => {
      const st = await (await env.STUDIO_EPISODE.get(`ep-${episodeId}-${runId}`)).status();
      return typeof st.status === "string" ? st.status : null;
    },
    // No cap set = $0 of live spend allowed (safe default).
    maxUsdPerDay: Number.isFinite(cap) && cap >= 0 ? cap : 0,
  };
}

/** Every payload the one Workflow takes: an episode render, a character job, an export, and (R7) a cut. */
type WorkflowInput = EpisodeInput | CharacterJobInput | ExportInput | CutInput | FilmInput;

export class StudioEpisodeWorkflow extends WorkflowEntrypoint<Env, WorkflowInput> {
  async run(event: WorkflowEvent<WorkflowInput>, step: WorkflowStep) {
    const steps: StepLike = {
      do: (name, fn) => step.do(name, STEP_CONFIG, fn as never) as never,
      sleep: (name, seconds) => step.sleep(name, `${Math.max(1, Math.round(seconds))} seconds`),
    };
    const payload = event.payload;
    if ("kind" in payload && payload.kind === "character") return runCharacterJob(steps, engineDeps(this.env), payload);
    // R4 · E8: Export puts the stored (edited) timeline together; same status endpoint as a render.
    if ("kind" in payload && payload.kind === "export") return runExport(steps, engineDeps(this.env), payload);
    // R7 · L2: a long video's chapters (or a season's episodes) joined into the cut.
    if ("kind" in payload && payload.kind === "cut") return runCut(steps, engineDeps(this.env), payload);
    // R7 · L5: Make all: the chapters not made yet, 2 at a time, then the join.
    if ("kind" in payload && payload.kind === "film") return runFilm(steps, engineDeps(this.env), payload);
    return runEpisode(steps, engineDeps(this.env), payload as EpisodeInput);
  }
}

function authorized(request: Request, env: Env): boolean {
  const token = env.ENGINE_TOKEN?.trim();
  const sent = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token || sent.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i++) diff |= token.charCodeAt(i) ^ sent.charCodeAt(i);
  return diff === 0;
}

const UUID = /^[0-9a-f-]{36}$/i;
const RUN = /^[a-z0-9-]{1,16}$/i;

export default {
  async fetch(request, env): Promise<Response> {
    if (!authorized(request, env)) return Response.json({ error: "unauthorized" }, { status: 401 });
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/episodes/plan") {
      const body = (await request.json().catch(() => ({}))) as { episodeId?: string; userId?: string };
      if (!body.episodeId || !UUID.test(body.episodeId) || !body.userId) return Response.json({ error: "episodeId (uuid) and userId are required" }, { status: 400 });
      try {
        const saved = await planAndSaveEpisode({ d1: env.DB, llm: planner(env), mediaBaseUrl: env.MEDIA_PUBLIC_BASE_URL }, { episodeId: body.episodeId, userId: body.userId });
        return Response.json(saved);
      } catch (err) {
        if (err instanceof PlanRefused) return Response.json({ error: err.message }, { status: err.status });
        if (err instanceof PlanError) return Response.json({ error: err.message }, { status: 422 });
        throw err;
      }
    }
    if (request.method === "POST" && (url.pathname === "/script/check" || url.pathname === "/script/rewrite")) {
      const input = scriptInput((await request.json().catch(() => ({}))) as ScriptBody);
      if (!input) return Response.json({ error: "text (≤ 40,000 chars) and targetSeconds (5–3600) are required" }, { status: 400 });
      const llm = planner(env);
      if (url.pathname === "/script/check") return Response.json(await checkScript(input, llm));
      if (!llm) return Response.json({ error: "Rewrite needs the live planner (PLANNER_MODE=live)." }, { status: 409 });
      return Response.json(await rewriteScript(input, llm));
    }
    if (request.method === "POST" && url.pathname === "/series/draft") {
      const body = (await request.json().catch(() => ({}))) as { episodeId?: string; userId?: string };
      if (!body.episodeId || !UUID.test(body.episodeId) || !body.userId) return Response.json({ error: "episodeId (uuid) and userId are required" }, { status: 400 });
      const draft = await seriesDraft(env.DB, planner(env), { episodeId: body.episodeId, userId: body.userId });
      if (!draft) return Response.json({ error: "This video has no plan yet." }, { status: 404 });
      return Response.json(draft);
    }
    if (request.method === "POST" && url.pathname === "/episodes/start") {
      const body = (await request.json().catch(() => ({}))) as Partial<EpisodeInput>;
      const runId = body.runId ?? crypto.randomUUID().slice(0, 8);
      if (!body.episodeId || !UUID.test(body.episodeId) || !body.userId || !RUN.test(runId)) {
        return Response.json({ error: "episodeId (uuid), userId and an optional runId (a-z0-9-, ≤16) are required" }, { status: 400 });
      }
      const id = `ep-${body.episodeId}-${runId}`;
      try {
        await env.STUDIO_EPISODE.create({ id, params: { episodeId: body.episodeId, userId: body.userId, runId, ...(body.keepEdits === false ? { keepEdits: false } : {}) } });
      } catch (err) {
        // Same runId twice: the render already exists, report it.
        if (!/already exists/i.test(String(err))) throw err;
      }
      return Response.json({ instanceId: id, runId });
    }
    if (request.method === "POST" && url.pathname === "/characters/start") {
      const body = (await request.json().catch(() => ({}))) as Partial<CharacterJobInput>;
      const runId = body.runId ?? crypto.randomUUID().slice(0, 8);
      if (!body.castId || !UUID.test(body.castId) || !body.userId || !RUN.test(runId)) {
        return Response.json({ error: "castId (uuid), userId and an optional runId (a-z0-9-, ≤16) are required" }, { status: 400 });
      }
      const id = `ch-${body.castId}-${runId}`;
      try {
        await env.STUDIO_EPISODE.create({ id, params: { kind: "character", castId: body.castId, userId: body.userId, runId, images: body.images !== false, voice: body.voice !== false } });
      } catch (err) {
        if (!/already exists/i.test(String(err))) throw err;
      }
      return Response.json({ instanceId: id, runId });
    }
    // ------------------------------------------------------------ R4 editor
    if (request.method === "POST" && url.pathname === "/timeline/export") {
      const body = (await request.json().catch(() => ({}))) as Partial<ExportInput>;
      const runId = body.runId ?? `x${crypto.randomUUID().slice(0, 7)}`;
      if (!body.episodeId || !UUID.test(body.episodeId) || !body.userId || !RUN.test(runId)) {
        return Response.json({ error: "episodeId (uuid), userId and an optional runId (a-z0-9-, ≤16) are required" }, { status: 400 });
      }
      const id = `ep-${body.episodeId}-${runId}`;
      try {
        await env.STUDIO_EPISODE.create({ id, params: { kind: "export", episodeId: body.episodeId, userId: body.userId, runId } });
      } catch (err) {
        if (!/already exists/i.test(String(err))) throw err;
      }
      return Response.json({ instanceId: id, runId });
    }
    // ------------------------------------------------------------ R7 long videos
    if (request.method === "POST" && url.pathname === "/cuts/start") {
      const body = (await request.json().catch(() => ({}))) as Partial<CutInput>;
      const runId = body.runId ?? `j${crypto.randomUUID().slice(0, 7)}`;
      if (!body.episodeId || !UUID.test(body.episodeId) || !body.userId || !RUN.test(runId)) {
        return Response.json({ error: "episodeId (the cut, uuid), userId and an optional runId (a-z0-9-, ≤16) are required" }, { status: 400 });
      }
      const id = `ep-${body.episodeId}-${runId}`;
      try {
        await env.STUDIO_EPISODE.create({ id, params: { kind: "cut", episodeId: body.episodeId, userId: body.userId, runId } });
      } catch (err) {
        if (!/already exists/i.test(String(err))) throw err;
      }
      return Response.json({ instanceId: id, runId });
    }
    if (request.method === "POST" && url.pathname === "/films/start") {
      const body = (await request.json().catch(() => ({}))) as Partial<FilmInput>;
      const runId = body.runId ?? `f${crypto.randomUUID().slice(0, 7)}`;
      if (!body.episodeId || !UUID.test(body.episodeId) || !body.userId || !RUN.test(runId)) {
        return Response.json({ error: "episodeId (the cut, uuid), userId and an optional runId (a-z0-9-, ≤16) are required" }, { status: 400 });
      }
      const id = `ep-${body.episodeId}-${runId}`;
      try {
        await env.STUDIO_EPISODE.create({ id, params: { kind: "film", episodeId: body.episodeId, userId: body.userId, runId } });
      } catch (err) {
        if (!/already exists/i.test(String(err))) throw err;
      }
      return Response.json({ instanceId: id, runId });
    }
    if (request.method === "POST" && url.pathname === "/films/outline") {
      const body = (await request.json().catch(() => ({}))) as { episodeId?: string; userId?: string; outline?: unknown };
      if (!body.episodeId || !UUID.test(body.episodeId) || !body.userId) return Response.json({ error: "episodeId (the cut, uuid) and userId are required" }, { status: 400 });
      try {
        const saved = await writeOutline({ d1: env.DB, llm: planner(env) }, { cutId: body.episodeId, userId: body.userId, ...(body.outline !== undefined ? { edited: body.outline } : {}) });
        return Response.json(saved);
      } catch (err) {
        if (err instanceof FilmRefused) return Response.json({ error: err.message }, { status: err.status });
        throw err;
      }
    }
    if (request.method === "POST" && url.pathname === "/lines/revoice") {
      const body = (await request.json().catch(() => ({}))) as Partial<RevoiceInput>;
      if (!body.episodeId || !UUID.test(body.episodeId) || !body.userId || !body.runId || !RUN.test(body.runId) || typeof body.voiceId !== "string" || !Array.isArray(body.lines)) {
        return Response.json({ error: "episodeId (uuid), userId, runId, voiceId and lines are required" }, { status: 400 });
      }
      const out = await revoiceLines(engineDeps(env), {
        episodeId: body.episodeId,
        userId: body.userId,
        runId: body.runId,
        voiceId: body.voiceId.slice(0, 80),
        ...(typeof body.languageCode === "string" ? { languageCode: body.languageCode.slice(0, 12) } : {}),
        lines: body.lines.filter((l) => l && typeof l.id === "string" && typeof l.text === "string"),
      });
      return out.ok ? Response.json(out) : Response.json({ error: out.message }, { status: out.status });
    }
    if (request.method === "POST" && url.pathname === "/stock/search") {
      const body = (await request.json().catch(() => ({}))) as { query?: string; aspect?: string; seconds?: number };
      const query = typeof body.query === "string" ? body.query.trim().slice(0, 80) : "";
      if (!query) return Response.json({ error: "query is required" }, { status: 400 });
      const aspect = ["9:16", "16:9", "1:1", "4:5"].includes(body.aspect ?? "") ? body.aspect! : "9:16";
      const seconds = Math.min(60, Math.max(1, Number(body.seconds) || 5));
      const found = await stockSetup(env).list({ query, aspect, orientation: orientationFor(aspect), seconds }, 12);
      return Response.json({ matches: found.map(({ provider, sourceId, sourceUrl, downloadUrl, seconds: s, width, height, author }) => ({ provider, sourceId, sourceUrl, downloadUrl, seconds: s, width, height, author })) });
    }
    if (request.method === "POST" && url.pathname === "/stock/copy") {
      const body = (await request.json().catch(() => ({}))) as { userId?: string; match?: StockMatch };
      if (!body.userId || !body.match || typeof body.match.downloadUrl !== "string") return Response.json({ error: "userId and match are required" }, { status: 400 });
      const out = await copyStock(engineDeps(env), { userId: body.userId, match: body.match }, env.MOCK_FIXTURE_BASE_URL?.trim() || "https://media.creatvid.com/studio-fixtures");
      return out.ok ? Response.json(out) : Response.json({ error: out.message }, { status: 422 });
    }
    if (request.method === "GET" && url.pathname === "/episodes/status") {
      const id = url.searchParams.get("instance") ?? "";
      if (!/^ep-[0-9a-f-]{36}-[a-z0-9-]{1,16}$/i.test(id)) return Response.json({ error: "instance required" }, { status: 400 });
      const instance = await env.STUDIO_EPISODE.get(id);
      return Response.json(await instance.status());
    }
    return Response.json({ error: "not found" }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
