import { isCharacterStoryPayload } from "../lib/character-story/settings";
import { storySceneSpans, storyClipJobs } from "../lib/character-story/timing";
import { storyCastLine, storySheetUrls, storyShotFor } from "../lib/character-story/plan-helpers";
import type { PersistedStoryPlan } from "../lib/character-story/prepare";
import {
  aiFilmCaptionLocale,
  aiFilmKeyframeModel,
  aiFilmKeyframePrompt,
  aiFilmPlanLanguage,
  AI_FILM_V3_KEYFRAME_RESOLUTION,
  aiFilmKeyframeReferences,
  aiFilmQualityMetrics,
  aiFilmRenderExtras,
  aiFilmScriptPack,
  EMPTY_TRANSCRIPT,
} from "../lib/ai-film/plan-helpers";
import type { AiFilmPlan } from "../lib/ai-film/plan-types";
import { aiFilmQualityVersion, isQualityV3Plan } from "../lib/ai-film/quality";
import { aiFilmKeyframeChain, type AiFilmKeyframeChain } from "../lib/ai-film/continuity";
import {
  isAiWorkflowPayload,
  type AiClipWorkflowPayload,
  type AiFilmWorkflowPayload,
  type AiWorkflowPayload,
} from "../lib/video-workflow/ai-payloads";
import type { AiClipVideoResult } from "../lib/ai-clip/generate";
import {
  WorkflowEntrypoint,
  type WorkflowEvent,
  type WorkflowStep,
  type WorkflowStepConfig,
} from "cloudflare:workers";
import { alignScenesToTranscript } from "../lib/remotion/scene-alignment";
import type { TranscriptionStepResult } from "../lib/captions/types";
import type { VoiceoverStepResult } from "../lib/elevenlabs/voice-step-result";
import type { BackgroundMusicStepResult } from "../lib/music/persist-background-music";
import type {
  LambdaRenderHandle,
  LambdaRenderResult,
} from "../lib/remotion/render-lambda";
import type { MainVideoInputProps } from "../lib/remotion/types";
import type { SceneImageResult } from "../lib/scene-images/persist-scene-image";
import type { SceneVideoResult } from "../lib/scene-videos/persist-scene-video";
import type {
  VideoGenerationScene,
  VideoGenerationTranscript,
} from "../lib/types/database";
import type { VideoScriptPack } from "../lib/video-script/types";
import { continuesPreviousVisual } from "../lib/scene-images/continuity";
import { presenterSpeechTargetDurationSeconds } from "../lib/video-workflow/presenter-timing";
import { buildRenderProfile } from "../lib/video-workflow/render-options";
import {
  CLIP_MARGIN_SECONDS,
  gameplayClipChain,
  naturalClipPlan,
  naturalOutputSeconds,
  naturalSceneWindows,
  PRO_CLIP_LIMITS,
} from "../lib/video-workflow/natural-timing";
import { getGameplayClipById, getGameplayGameById } from "../lib/gameplay/catalog";
import { presenterTakeSpeech } from "../lib/scene-videos/presenter-speech";
import type { ProductFrameResult } from "../lib/ugc-product/composite";
import type { PlannedProductShot } from "../lib/ugc-product/shots";
import { genreDeliveryStyle } from "../lib/video-genres/catalog";
import {
  capacityGateFor,
  capacityProfileForPlan,
  parseCapacityMode,
  renderUnits,
  type CapacityCoordinatorRequest,
  type CapacityGate,
  type CapacityMode,
  type CapacityProfile,
} from "../lib/video-workflow/capacity";
import { QUEUE_MAX_WAIT_MINUTES, queueTimeoutError } from "../lib/video-workflow/queue";

// The capacity coordinator Durable Object is hosted by this Worker.
export { VideoCapacityCoordinator } from "./video-capacity-coordinator";

/** Pipeline v2 UGC/3D: one Pro-avatar take for the whole narration. */
function isPresenterTakeV2(payload: VideoGenerationWorkflowPayload): boolean {
  return payload.pipelineVersion === 2 && !isCharacterStoryPayload(payload) &&
    (payload.generationMode === "avatar" || payload.generationMode === "talking_character");
}

/** v2 take spoken by Pruna's own voice (no ElevenLabs narration). */
function prunaSpeaks(payload: VideoGenerationWorkflowPayload): boolean {
  return isPresenterTakeV2(payload) && payload.voiceEngine === "pruna";
}
import type {
  VideoGenerationWorkflowPayload,
  VideoWorkflowExecutorRequest,
  VideoWorkflowExecutorResult,
  VideoWorkflowVideoResolution,
} from "../lib/video-workflow/types";

const VIDEO_FPS = 30;

const DEFAULT_RETRY: WorkflowStepConfig = {
  retries: { limit: 3, delay: "10 seconds", backoff: "exponential" },
};
const RENDER_RETRY: WorkflowStepConfig = {
  retries: { limit: 4, delay: "30 seconds", backoff: "exponential" },
};
const PERSIST_RETRY: WorkflowStepConfig = {
  retries: { limit: 2, delay: "5 seconds", backoff: "exponential" },
};
// Script generation is several sequential LLM calls in one long request, so
// it is the step most often in flight when an executor isolate is evicted for
// memory (Cloudflare 1102). Give the isolate pool time to recover.
const SCRIPT_RETRY: WorkflowStepConfig = {
  retries: { limit: 5, delay: "20 seconds", backoff: "exponential" },
};
const REPLICATE_P_VIDEO_CREATE_PACE = "12 seconds";
const MAX_RENDER_ATTEMPTS = 3;
const EXECUTOR_TIMEOUT_MS = 9.5 * 60 * 1000;
/** Only the path matters on a service binding; the host is never resolved. */
const EXECUTOR_BINDING_URL = "https://creatvid-video-executor/step";
// Each executor call waits up to ~7 minutes, so 10 rounds covers the longest
// provider waits (45 min Lambda budget, 15 min avatar) with headroom.
const MAX_RESUME_ROUNDS = 10;
const RESUME_PAUSE = "15 seconds";
// Replicate's create-rate limit is easily hit by bursts; two at a time is the
// same pacing Full AI images already use.
const REPLICATE_PARALLEL_LIMIT = 2;
const RENDER_RETRY_PAUSE = "45 seconds";
/** Mirrors RENDER_FAILED_PREFIX in lib/remotion/render-lambda.ts. */
const RENDER_FAILED_PREFIX = "Lambda render failed:";

type Env = {
  VIDEO_GENERATION_WORKFLOW: Workflow<WorkflowPayload>;
  VIDEO_WORKFLOW_TRIGGER_SECRET?: string;
  /** Service binding to the creatvid-video-executor Worker (preferred). */
  VIDEO_EXECUTOR?: Fetcher;
  /**
   * "url" skips the binding and calls VIDEO_WORKFLOW_EXECUTOR_URL instead.
   * Set only by `npm run video-workflow:dev`: locally, wrangler always provides
   * the binding, and it answers 503 unless the executor Worker is also running.
   */
  VIDEO_WORKFLOW_EXECUTOR_MODE?: string;
  VIDEO_WORKFLOW_EXECUTOR_URL?: string;
  NEXT_PUBLIC_APP_URL?: string;
  /** Capacity coordinator Durable Object (one "global" instance). */
  VIDEO_CAPACITY?: DurableObjectNamespace;
  /** "off" (default), "shadow" (measure only) or "on" (steps wait their turn). */
  VIDEO_CAPACITY_MODE?: string;
  VIDEO_CAPACITY_VOICE_UNITS?: string;
  VIDEO_CAPACITY_TRANSCRIPTION_SLOTS?: string;
  VIDEO_CAPACITY_RENDER_UNITS?: string;
  VIDEO_CAPACITY_MEDIA_PER_MINUTE?: string;
};

type StockProviderId = "pexels" | "pixabay";
/** Narrated payloads plus the no-voiceover AI families (branch early in run()). */
type WorkflowPayload = VideoGenerationWorkflowPayload | AiWorkflowPayload;
type ExecutorResponseEnvelope = {
  ok?: boolean;
  data?: unknown;
  message?: string;
  retriable?: boolean;
  error?: string;
};

function json(data: unknown, init?: ResponseInit): Response {
  return Response.json(data, {
    headers: {
      "Cache-Control": "no-store",
      ...init?.headers,
    },
    status: init?.status,
    statusText: init?.statusText,
  });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function stringifyForLog(value: unknown): string {
  if (typeof value === "string") return value.slice(0, 500);
  try {
    return JSON.stringify(value).slice(0, 500);
  } catch {
    return String(value).slice(0, 500);
  }
}

function authorize(request: Request, env: Env): Response | null {
  const expected = env.VIDEO_WORKFLOW_TRIGGER_SECRET?.trim();
  if (!expected) {
    return json(
      { ok: false, error: "Missing VIDEO_WORKFLOW_TRIGGER_SECRET." },
      { status: 500 },
    );
  }
  if (request.headers.get("authorization") !== `Bearer ${expected}`) {
    return json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }
  return null;
}

function executorUrl(env: Env): string {
  if (env.VIDEO_WORKFLOW_EXECUTOR_URL?.trim()) {
    return env.VIDEO_WORKFLOW_EXECUTOR_URL.trim();
  }
  const appUrl = env.NEXT_PUBLIC_APP_URL?.trim();
  if (!appUrl) {
    throw new Error(
      "Missing VIDEO_WORKFLOW_EXECUTOR_URL or NEXT_PUBLIC_APP_URL for workflow executor.",
    );
  }
  return new URL("/api/internal/video-workflow/step", appUrl).toString();
}

function workflowInstanceId(generationId: string): string {
  return `video-${generationId}`;
}

function isWorkflowPayload(value: unknown): value is WorkflowPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<VideoGenerationWorkflowPayload>;
  // The AI families need their settings; AI Clip has no 30/60/90 target.
  if (payload.generationMode === ("ai_clip" as string)) {
    const clip = value as Partial<AiClipWorkflowPayload>;
    return typeof clip.generationId === "string" && typeof clip.userId === "string" &&
      typeof clip.prompt === "string" && typeof clip.aiClip === "object" && clip.aiClip !== null;
  }
  if (payload.generationMode === ("ai_film" as string) &&
    !(typeof (value as Partial<AiFilmWorkflowPayload>).aiFilm === "object" && (value as Partial<AiFilmWorkflowPayload>).aiFilm)) {
    return false;
  }
  return (
    typeof payload.generationId === "string" &&
    typeof payload.userId === "string" &&
    typeof payload.prompt === "string" &&
    typeof payload.generationMode === "string" &&
    (payload.durationSeconds === 30 ||
      payload.durationSeconds === 60 ||
      payload.durationSeconds === 90)
  );
}

async function readPayload(request: Request): Promise<WorkflowPayload> {
  if (request.method !== "POST") {
    throw new Error("Use POST to start a video workflow.");
  }
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error("Expected application/json request body.");
  }
  const body = await request.json().catch(() => null);
  if (!isWorkflowPayload(body)) {
    throw new Error("Invalid video workflow payload.");
  }
  return body;
}

async function callExecutor(
  env: Env,
  request: VideoWorkflowExecutorRequest,
): Promise<VideoWorkflowExecutorResult> {
  const secret = env.VIDEO_WORKFLOW_TRIGGER_SECRET?.trim();
  if (!secret) {
    throw new Error("Missing VIDEO_WORKFLOW_TRIGGER_SECRET.");
  }

  // The binding runs steps in the executor Worker's own isolates, away from
  // site traffic; the public Next route is the rollback when it is unbound.
  const executor = env.VIDEO_WORKFLOW_EXECUTOR_MODE?.trim() === "url" ? undefined : env.VIDEO_EXECUTOR;
  const url = executor ? EXECUTOR_BINDING_URL : executorUrl(env);
  const send = executor ? executor.fetch.bind(executor) : fetch;
  const response = await send(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
    // Workflow steps time out at 10 minutes; fail just before that with a
    // clear, retriable message instead of an opaque platform timeout.
    signal: AbortSignal.timeout(EXECUTOR_TIMEOUT_MS),
  });
  const responseText = await response.text();
  let result: ExecutorResponseEnvelope | null = null;
  if (responseText) {
    try {
      result = JSON.parse(responseText) as ExecutorResponseEnvelope;
    } catch {
      result = null;
    }
  }

  if (!result || typeof result.ok !== "boolean") {
    // Cloudflare answers with a bare "error code: 11xx" page when the executor
    // Worker itself dies; 1102 means it exceeded its memory or CPU limit.
    const platformCode = /error code: (1\d{3})/.exec(responseText)?.[1];
    return {
      ok: false,
      retriable: response.status >= 500,
      message: platformCode
        ? `Workflow executor at ${url} was stopped by Cloudflare (${response.status}, error ${platformCode}${platformCode === "1102" ? ": Worker exceeded its memory or CPU limit" : ""}).`
        : `Workflow executor returned an invalid response from ${url} (${response.status}): ${stringifyForLog(result ?? responseText)}`,
    };
  }

  if (!result.ok) {
    return {
      ok: false,
      retriable:
        typeof result.retriable === "boolean"
          ? result.retriable
          : response.status >= 500,
      message:
        typeof result.message === "string" && result.message.trim()
          ? result.message
          : typeof result.error === "string" && result.error.trim()
            ? result.error
            : `Workflow executor failed at ${url} (${response.status}): ${stringifyForLog(result)}`,
    };
  }

  // Every executor action returns a value (null included). A success with no
  // data means an executor older than this workflow skipped the action; using
  // it would crash later on an undefined script, so stop here instead.
  if (result.data === undefined) {
    return {
      ok: false,
      retriable: false,
      message: `Workflow executor returned no data for "${request.action}"; deploy the executor before the workflow.`,
    };
  }

  return {
    ok: true,
    data: result.data,
  };
}

/** Mirrors pendingStepResult in lib/video-workflow/step-deadline.ts. */
function isPendingStepResult(value: unknown): boolean {
  return Boolean(value && typeof value === "object" &&
    (value as { __workflowPending?: unknown }).__workflowPending === true);
}

/** Per-run capacity context: present only for gated instances. */
type CapacityContext = {
  generationId: string;
  userId: string;
  mode: Exclude<CapacityMode, "off">;
  /** Plan priority/caps, fetched once per run (shared by parallel steps). */
  profile?: Promise<CapacityProfile>;
};
const capacityContexts = new WeakMap<WorkflowStep, CapacityContext>();
/** Coordinator calls never fail the video: one quick retry, then fail open. */
const CAPACITY_STEP_RETRY: WorkflowStepConfig = {
  retries: { limit: 1, delay: "2 seconds", backoff: "constant" },
  timeout: "30 seconds",
};
const CAPACITY_CALL_TIMEOUT_MS = 5_000;

function enableCapacityGates(step: WorkflowStep, env: Env, payload: WorkflowPayload): void {
  if (payload.capacityGates !== true || !env.VIDEO_CAPACITY) return;
  const mode = parseCapacityMode(env.VIDEO_CAPACITY_MODE);
  if (mode === "off") return;
  capacityContexts.set(step, { generationId: payload.generationId, userId: payload.userId, mode });
}

/** Ask the coordinator; any failure is logged and treated as "go ahead". */
async function callCapacityCoordinator(env: Env, body: CapacityCoordinatorRequest): Promise<Record<string, unknown>> {
  try {
    const namespace = env.VIDEO_CAPACITY;
    if (!namespace) return { ok: false, failOpen: true };
    const stub = namespace.get(namespace.idFromName("global"));
    const response = await stub.fetch("https://video-capacity/op", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(CAPACITY_CALL_TIMEOUT_MS),
    });
    const result = (await response.json()) as Record<string, unknown>;
    if (!response.ok || result.ok !== true) throw new Error(String(result.error ?? response.status));
    return result;
  } catch (error) {
    console.warn(JSON.stringify({ event: "video_capacity_fail_open", op: body.op, message: errorMessage(error) }));
    return { ok: false, failOpen: true };
  }
}

/** One coordinator call as its own (cached, replay-safe) workflow step. */
async function capacityStep(
  step: WorkflowStep,
  env: Env,
  name: string,
  body: CapacityCoordinatorRequest,
): Promise<Record<string, unknown>> {
  return JSON.parse(await step.do(name, CAPACITY_STEP_RETRY, async () =>
    JSON.stringify(await callCapacityCoordinator(env, body)))) as Record<string, unknown>;
}

/** Queue bookkeeping through the executor; a failure is logged, never fatal. */
async function bestEffortExecutorStep(
  step: WorkflowStep,
  env: Env,
  name: string,
  request: VideoWorkflowExecutorRequest,
): Promise<unknown> {
  const raw = await step.do(name, CAPACITY_STEP_RETRY, async () => {
    try {
      const result = await callExecutor(env, request);
      return JSON.stringify(result.ok ? { data: result.data } : { failed: result.message });
    } catch (error) {
      return JSON.stringify({ failed: errorMessage(error) });
    }
  });
  const parsed = JSON.parse(raw) as { data?: unknown; failed?: string };
  if (parsed.failed) {
    console.warn(JSON.stringify({ event: "video_capacity_bookkeeping_failed", step: name, action: request.action, message: parsed.failed }));
  }
  return parsed.data ?? null;
}

function capacityProfile(step: WorkflowStep, env: Env, context: CapacityContext): Promise<CapacityProfile> {
  context.profile ??= (async () => {
    const data = await bestEffortExecutorStep(step, env, "capacity-profile", {
      action: "get_capacity_profile",
      payload: { userId: context.userId },
    });
    const planId = data && typeof data === "object" ? (data as { planId?: unknown }).planId : null;
    return capacityProfileForPlan(typeof planId === "string" ? planId : null);
  })();
  return context.profile;
}

/** Round shown waits so the dashboard row is rewritten only on real change. */
function shownEta(etaSeconds: unknown): number | null {
  return typeof etaSeconds === "number" && Number.isFinite(etaSeconds) ? Math.ceil(etaSeconds / 15) * 15 : null;
}

/**
 * Run `work` holding a capacity slot (gated instances only).
 * - shadow: take a slot, never wait; the coordinator logs a full gate.
 * - on: while the gate is full, show the place in line on the generation
 *   row and sleep (sleeping instances cost nothing); past the 60-minute
 *   limit, fail with queue_timeout (refunded like any failure).
 * Held gates release the slot when `work` ends, even on failure; `media` is
 * a start rate with nothing to release. Every coordinator problem fails open.
 */
async function withCapacitySlot<T>(
  step: WorkflowStep,
  env: Env,
  name: string,
  spec: { gate: CapacityGate; units: number },
  work: () => Promise<T>,
): Promise<T> {
  const context = capacityContexts.get(step);
  if (!context) return await work();
  // Step names are unique per run, so this id is stable across replays/retries.
  const leaseId = `${context.generationId}:${name}`;
  const profile = context.mode === "on" ? await capacityProfile(step, env, context) : null;
  let queuedAt: number | null = null;
  let lastShown = "";
  for (let round = 0; ; round += 1) {
    const result = await capacityStep(step, env, round === 0 ? `${name}-slot` : `${name}-slot-${round}`, {
      op: "acquire",
      leaseId,
      gate: spec.gate,
      units: spec.units,
      userId: context.userId,
      mode: context.mode,
      ...(profile ? { rank: profile.rank, voiceCalls: profile.voiceCalls } : {}),
    });
    // Granted, or the coordinator failed open (no verdict): go ahead.
    if (result.granted !== false) break;
    // The coordinator's clock (cached in the step) keeps replays deterministic.
    const now = Number(result.now);
    queuedAt ??= now;
    const waitedMs = now - queuedAt;
    if (waitedMs >= QUEUE_MAX_WAIT_MINUTES * 60_000) {
      await capacityStep(step, env, `${name}-slot-leave`, { op: "leave", leaseId });
      throw new Error(queueTimeoutError(spec.gate, waitedMs / 60_000));
    }
    const position = Math.max(1, Number(result.position) || 1);
    const etaSeconds = shownEta(result.etaSeconds);
    const shown = `${position}:${etaSeconds}`;
    if (shown !== lastShown) {
      await bestEffortExecutorStep(step, env, `${name}-queue-${round}`, {
        action: "set_queue_state",
        payload: {
          generationId: context.generationId,
          state: { gate: spec.gate, position, etaSeconds, updatedAt: new Date(now).toISOString() },
          queuedAt: new Date(queuedAt).toISOString(),
        },
      });
      lastShown = shown;
    }
    const retryAfter = Math.max(5, Math.min(60, Math.ceil(Number(result.retryAfterSeconds) || 15)));
    await step.sleep(`${name}-slot-wait-${round}`, `${retryAfter} seconds`);
  }
  if (queuedAt !== null) {
    await bestEffortExecutorStep(step, env, `${name}-queue-clear`, {
      action: "clear_queue_state",
      payload: { generationId: context.generationId },
    });
  }
  if (spec.gate === "media") return await work();
  try {
    return await work();
  } finally {
    await capacityStep(step, env, `${name}-slot-release`, { op: "release", leaseId });
  }
}

/**
 * Run an executor action as a workflow step, inside a capacity slot when the
 * instance is gated and the action uses a gated provider (ElevenLabs voice
 * and speech-to-text, Replicate starts). Ungated actions run unchanged.
 */
async function executorStep<T>(
  step: WorkflowStep,
  env: Env,
  name: string,
  request: VideoWorkflowExecutorRequest,
  config: WorkflowStepConfig = DEFAULT_RETRY,
): Promise<T> {
  const gate = capacityContexts.has(step) ? capacityGateFor(request) : null;
  if (!gate) return await runExecutorStep<T>(step, env, name, request, config);
  return await withCapacitySlot(step, env, name, gate, () => runExecutorStep<T>(step, env, name, request, config));
}

/**
 * The executor call itself. When the executor reports that a recorded
 * provider job (Replicate prediction, Lambda render) is still running, sleep
 * and resume it in a new step instead of holding one request open past the
 * step timeout or paying for a duplicate job on retry.
 */
async function runExecutorStep<T>(
  step: WorkflowStep,
  env: Env,
  name: string,
  request: VideoWorkflowExecutorRequest,
  config: WorkflowStepConfig,
): Promise<T> {
  for (let round = 0; ; round += 1) {
    const data = await executorStepOnce<unknown>(
      step,
      env,
      round === 0 ? name : `${name}-resume-${round}`,
      request,
      config,
    );
    if (!isPendingStepResult(data)) return data as T;
    if (round >= MAX_RESUME_ROUNDS) {
      throw new Error(`${name} (${request.action}) is still running after ${round} resumes.`);
    }
    await step.sleep(`${name}-resume-wait-${round + 1}`, RESUME_PAUSE);
  }
}

async function executorStepOnce<T>(
  step: WorkflowStep,
  env: Env,
  name: string,
  request: VideoWorkflowExecutorRequest,
  config: WorkflowStepConfig,
): Promise<T> {
  const rawResult = await step.do<string>(
    name,
    config,
    async (): Promise<string> => {
      const executorResult = await callExecutor(env, request);
      if (!executorResult.ok && executorResult.retriable) {
        console.error("Retriable video workflow step failed", {
          step: name,
          action: request.action,
          message: executorResult.message,
        });
        throw new Error(
          `${name} (${request.action}) failed: ${executorResult.message}`,
        );
      }
      return JSON.stringify(executorResult);
    },
  );
  const result = JSON.parse(rawResult) as VideoWorkflowExecutorResult;

  if (!result.ok) {
    console.error("Non-retriable video workflow step failed", {
      step: name,
      action: request.action,
      message: result.message,
    });
    throw new Error(`${name} (${request.action}) failed: ${result.message}`);
  }

  return result.data as T;
}

function fullAiQualityToImageQuality(
  quality: VideoGenerationWorkflowPayload["fullAiQuality"],
): VideoGenerationWorkflowPayload["imageQuality"] {
  return quality === "ultra_high" ? "ultra_high" : "high";
}

function fullAiQualityToResolution(
  quality: VideoGenerationWorkflowPayload["fullAiQuality"],
): VideoWorkflowVideoResolution {
  return quality === "ultra_high" ? "1080p" : "720p";
}

function avatarQualityToResolution(
  quality: VideoGenerationWorkflowPayload["avatarQuality"],
): VideoWorkflowVideoResolution {
  return quality === "ultra_high" ? "1080p" : "720p";
}

function talkingCharacterQualityToResolution(
  quality: VideoGenerationWorkflowPayload["talkingCharacterQuality"],
): VideoWorkflowVideoResolution {
  return quality === "ultra_high" ? "1080p" : "720p";
}

function fullAiClipDurationSeconds(params: {
  totalDurationSeconds: 30 | 60 | 90;
  sceneCount: number;
}): number {
  const sceneCount = Math.max(1, params.sceneCount);
  return Math.max(1, Math.min(10, Math.round(params.totalDurationSeconds / sceneCount)));
}

function equalPresenterClipDurationSeconds(params: {
  totalDurationSeconds: 30 | 60 | 90;
  sceneCount: number;
}): number {
  const sceneCount = Math.max(1, params.sceneCount);
  return Math.max(1, Math.min(10, params.totalDurationSeconds / sceneCount));
}

function scenesForTiming(script: VideoScriptPack): VideoGenerationScene[] {
  return script.scenes.map((scene) => ({
    index: scene.index,
    voiceover: scene.voiceover,
    imagePrompt: scene.imagePrompt,
    stockSearchQuery: scene.stockSearchQuery ?? null,
    image: null,
    video: null,
  }));
}

function transcriptDurationSeconds(transcript: VideoGenerationTranscript): number {
  if (transcript.audioDurationSecs && transcript.audioDurationSecs > 0) {
    return transcript.audioDurationSecs;
  }
  return transcript.words.reduce((max, word) => Math.max(max, word.end), 0);
}

function sceneClipDurationMap(params: {
  script: VideoScriptPack;
  transcript: TranscriptionStepResult;
  totalDurationSeconds: 30 | 60 | 90;
}): Map<number, number> {
  if (params.script.editDecisionList) return new Map(params.script.editDecisionList.shots.map((shot) =>
    [shot.index, Math.ceil((shot.endFrame - shot.startFrame + shot.transition.frames) / params.script.editDecisionList!.fps)]));
  const normalizedTranscript: VideoGenerationTranscript = {
    text: params.transcript.text,
    languageCode: params.transcript.languageCode,
    modelId: params.transcript.modelId,
    audioDurationSecs: params.transcript.audioDurationSecs,
    words: params.transcript.words.map((word) => ({
      text: word.text,
      start: word.start,
      end: word.end,
      type: word.type,
    })),
  };
  const aligned = alignScenesToTranscript(
    scenesForTiming(params.script),
    normalizedTranscript,
  );
  const sourceDuration = Math.max(
    0.1,
    transcriptDurationSeconds(normalizedTranscript) ||
      aligned[aligned.length - 1]?.endSec ||
      params.totalDurationSeconds,
  );
  const timingScale = params.totalDurationSeconds / sourceDuration;
  return new Map(
    aligned.map((scene) => [
      scene.index,
      Math.max(
        1,
        Math.min(10, Math.round((scene.endSec - scene.startSec) * timingScale)),
      ),
    ]),
  );
}

function normalizeTranscript(
  transcript: TranscriptionStepResult,
): VideoGenerationTranscript {
  return {
    text: transcript.text,
    languageCode: transcript.languageCode,
    modelId: transcript.modelId,
    audioDurationSecs: transcript.audioDurationSecs,
    words: transcript.words.map((word) => ({
      text: word.text,
      start: word.start,
      end: word.end,
      type: word.type,
    })),
  };
}

function stockProviderOrder(
  stockSettings: VideoGenerationWorkflowPayload["stockSettings"],
): StockProviderId[] {
  const providers: StockProviderId[] = [
    stockSettings?.primaryProvider ?? "pexels",
    stockSettings?.fallbackProvider ?? "pixabay",
  ];
  return providers.filter(
    (provider, index) => providers.indexOf(provider) === index,
  );
}

function renderTransformPreset(payload: VideoGenerationWorkflowPayload) {
  return payload.generationMode === "moving_ai"
    ? payload.transformPreset ?? null
    : null;
}

/** Limit simultaneous Replicate requests and settle each batch before a Workflow retry. */
async function inReplicateBatches<T>(
  scenes: VideoScriptPack["scenes"],
  generate: (scene: VideoScriptPack["scenes"][number]) => Promise<T>,
): Promise<T[]> {
  const results: T[] = [];
  for (let index = 0; index < scenes.length; index += REPLICATE_PARALLEL_LIMIT) {
    const settled = await Promise.allSettled(
      scenes.slice(index, index + REPLICATE_PARALLEL_LIMIT).map(generate),
    );
    const failure = settled.find((result) => result.status === "rejected");
    if (failure?.status === "rejected") throw failure.reason;
    for (const result of settled) {
      if (result.status === "fulfilled") results.push(result.value);
    }
  }
  return results;
}

async function generateImages(params: {
  step: WorkflowStep;
  env: Env;
  payload: VideoGenerationWorkflowPayload;
  script: VideoScriptPack;
  storyPlan?: PersistedStoryPlan | null;
}): Promise<SceneImageResult[]> {
  const { step, env, payload, script, storyPlan } = params;
  const {
    generationMode,
    userId,
    generationId,
    prompt,
    videoStyle,
    fullAiQuality,
    imageQuality,
    aspect,
  } = payload;

  if (
    generationMode === "stock" ||
    generationMode === "avatar" ||
    generationMode === "gameplay"
  ) {
    return [];
  }

  if (storyPlan) {
    // 3D Story: one keyframe per shot, conditioned on the visible characters' sheets.
    return await inReplicateBatches(script.scenes, (scene) => {
      const shot = storyShotFor(storyPlan, scene.index);
      return executorStep<SceneImageResult>(step, env,
        `generate-story-keyframe-scene-${String(scene.index).padStart(2, "0")}`, {
          action: "generate_scene_image",
          payload: {
            userId,
            generationId,
            sceneIndex: scene.index,
            prompt: [shot.keyframe, storyCastLine(storyPlan, shot.characterIds)].filter(Boolean).join("\n"),
            promptMode: "styled",
            videoStyle,
            aspect,
            imageModelId: payload.talkingCharacterQuality === "ultra_high"
              ? "black-forest-labs/flux-2-max" : "black-forest-labs/flux-2-pro",
            referenceImages: storySheetUrls(storyPlan, shot.characterIds),
            pipelineVersion: 2,
          },
        });
    });
  }

  if (generationMode === "talking_character") {
    if (payload.talkingCharacterVoiceSource === "video" && !isPresenterTakeV2(payload)) {
      return await inReplicateBatches(
        script.scenes,
        (scene) => executorStep<SceneImageResult>(
          step,
          env,
          `generate-talking-character-image-scene-${String(scene.index).padStart(2, "0")}`,
          {
            action: "generate_scene_image",
            payload: {
              userId,
              generationId,
              sceneIndex: scene.index,
              prompt: `${prompt}\nScene direction: ${scene.imagePrompt}`,
              promptMode: "talking_character",
              title: script.title,
              aspect,
              imageModelId: "black-forest-labs/flux-2-max",
            },
          },
        ),
      );
    }

    return [
      await executorStep<SceneImageResult>(
        step,
        env,
        "generate-talking-character-anchor-image",
        {
          action: "generate_scene_image",
          payload: {
            userId,
            generationId,
            sceneIndex: 1,
            prompt,
            promptMode: "talking_character",
            title: script.title,
            aspect,
            imageModelId: "black-forest-labs/flux-2-max",
            singleTake: isPresenterTakeV2(payload),
          },
        },
      ),
    ];
  }

  const generateSceneImage = (scene: VideoScriptPack["scenes"][number], referenceImages?: string[]) =>
    executorStep<SceneImageResult>(
      step,
      env,
      `generate-image-scene-${String(scene.index).padStart(2, "0")}`,
      {
        action: "generate_scene_image",
        payload: {
          userId,
          generationId,
          sceneIndex: scene.index,
          referenceImages,
          prompt: scene.imagePrompt,
          promptMode: "styled",
          videoStyle,
          aspect,
          imageQuality:
            generationMode === "full_ai"
              ? fullAiQualityToImageQuality(fullAiQuality)
              : imageQuality,
          ...(payload.pipelineVersion === 2 ? { pipelineVersion: 2 as const } : {}),
        },
      },
    );
  if (!script.scenes.some((scene) => continuesPreviousVisual(script, scene.index))) {
    return await inReplicateBatches(script.scenes, (scene) => generateSceneImage(scene));
  }
  const images: SceneImageResult[] = [];
  for (const scene of script.scenes) {
    const previous = images.at(-1);
    images.push(await generateSceneImage(scene,
      previous && continuesPreviousVisual(script, scene.index) ? [previous.imageUrl] : undefined));
  }
  return images;
}

async function generateVideos(params: {
  step: WorkflowStep;
  env: Env;
  payload: VideoGenerationWorkflowPayload;
  script: VideoScriptPack;
  transcript: TranscriptionStepResult;
  voice: VoiceoverStepResult | null;
  images: SceneImageResult[];
  storyPlan?: PersistedStoryPlan | null;
}): Promise<SceneVideoResult[]> {
  const { step, env, payload, script, transcript, voice, images, storyPlan } = params;
  const {
    generationId,
    userId,
    generationMode,
    durationSeconds,
    videoStyle,
    prompt,
    aspect,
  } = payload;

  if (generationMode === "moving_ai") {
    return [];
  }

  await executorStep(
    step,
    env,
    generationMode === "avatar"
      ? "persist-script-scenes-and-mark-avataring"
      : generationMode === "talking_character"
        ? "persist-character-image-and-mark-videoing"
        : "persist-script-scenes-and-mark-videoing",
    {
      action: "persist_images_start_videoing",
      payload: { generationId, script, images },
    },
    PERSIST_RETRY,
  );

  const defaultClipDuration = fullAiClipDurationSeconds({
    totalDurationSeconds: durationSeconds,
    sceneCount: script.scenes.length,
  });
  const presenterClipDuration = equalPresenterClipDurationSeconds({
    totalDurationSeconds: durationSeconds,
    sceneCount: script.scenes.length,
  });
  const clipDurationBySceneIndex = sceneClipDurationMap({
    script,
    transcript,
    totalDurationSeconds: durationSeconds,
  });

  if (storyPlan) {
    if (!voice?.audioUrl) throw new Error("A 3D story needs its narration audio.");
    const keyframes = new Map(images.map((image) => [image.sceneIndex, image.imageUrl]));
    const jobs = storyClipJobs({
      spans: storySceneSpans({ script, transcript, targetSeconds: durationSeconds }),
      shotKinds: new Map(storyPlan.shots.map((shot) => [shot.sceneIndex, shot.kind])),
    });
    const results: SceneVideoResult[] = [];
    for (let i = 0; i < jobs.length; i += 1) {
      const job = jobs[i];
      const shot = storyShotFor(storyPlan, job.sceneIndex);
      const keyframeUrl = keyframes.get(job.sceneIndex);
      if (!keyframeUrl) throw new Error(`Missing keyframe for story scene ${job.sceneIndex}.`);
      const suffix = `${String(job.sceneIndex).padStart(2, "0")}${job.partIndex ? `-part-${job.partIndex + 1}` : ""}`;
      results.push(await executorStep<SceneVideoResult>(step, env, `develop-story-shot-scene-${suffix}`, {
        action: "generate_story_shot",
        payload: {
          userId,
          generationId,
          sceneIndex: job.sceneIndex,
          partIndex: job.partIndex,
          keyframeUrl,
          referenceImageUrls: storySheetUrls(storyPlan, shot.characterIds),
          motionPrompt: shot.motion,
          videoStyle,
          durationSeconds: job.durationSeconds,
          aspect,
          resolution: payload.talkingCharacterQuality === "ultra_high" ? "1080p" : "768p",
          speech: job.speech ? { voiceAudioUrl: voice.audioUrl, ...job.speech } : null,
        },
      }));
      if (i < jobs.length - 1) {
        await step.sleep(`pace-story-shot-after-scene-${suffix}`, REPLICATE_P_VIDEO_CREATE_PACE);
      }
    }
    return results;
  }

  if (generationMode === "full_ai") {
    const imageBySceneIndex = new Map(
      images.map((image) => [image.sceneIndex, image]),
    );
    const results: SceneVideoResult[] = [];

    // v2: clips sized to the natural scene windows; long scenes get extra
    // shots instead of one slowed-down clip.
    const naturalPlan = payload.pipelineVersion === 2
      ? naturalClipPlan({ script, transcript, targetSeconds: durationSeconds, ...PRO_CLIP_LIMITS })
      : null;
    const clipJobs = script.scenes.flatMap((scene) => {
      const parts = naturalPlan?.get(scene.index)
        ?? [clipDurationBySceneIndex.get(scene.index) ?? defaultClipDuration];
      return parts.map((seconds, partIndex) => ({ scene, seconds, partIndex, partCount: parts.length }));
    });

    for (let i = 0; i < clipJobs.length; i += 1) {
      const { scene, seconds, partIndex, partCount } = clipJobs[i];
      const sceneIdPadded = String(scene.index).padStart(2, "0");
      const partSuffix = partIndex ? `-part-${partIndex + 1}` : "";
      const image = imageBySceneIndex.get(scene.index);
      if (!image?.imageUrl) {
        throw new Error(`Missing image anchor for Full AI scene ${scene.index}.`);
      }

      results.push(
        await executorStep<SceneVideoResult>(
          step,
          env,
          `develop-video-from-image-scene-${sceneIdPadded}${partSuffix}`,
          {
            action: "generate_scene_video",
            payload: {
              minimumDurationSeconds: naturalPlan ? undefined : scene.editDurationSeconds,
              userId,
              generationId,
              sceneIndex: scene.index,
              imageUrl: image.imageUrl,
              prompt: scene.imagePrompt,
              videoPrompt: scene.videoPrompt,
              videoStyle,
              durationSeconds: seconds,
              resolution: fullAiQualityToResolution(payload.fullAiQuality),
              ...(naturalPlan ? { partIndex, partCount, pipelineVersion: 2 as const, aspect } : {}),
            },
          },
        ),
      );

      if (i < clipJobs.length - 1) {
        await step.sleep(
          `pace-p-video-create-after-scene-${sceneIdPadded}${partSuffix}`,
          REPLICATE_P_VIDEO_CREATE_PACE,
        );
      }
    }

    return results;
  }

  if (generationMode === "stock") {
    const usedSourceIds: string[] = [];
    const results: SceneVideoResult[] = [];
    // v2: real-time stock footage; a clip shorter than its scene is followed
    // by another clip instead of being slowed down.
    const naturalWindows = payload.pipelineVersion === 2
      ? naturalSceneWindows({ script, transcript, targetSeconds: durationSeconds })
      : null;
    for (const scene of script.scenes) {
      const sceneIdPadded = String(scene.index).padStart(2, "0");
      const windowSeconds = naturalWindows?.get(scene.index);
      let coveredSeconds = 0;
      for (let partIndex = 0; partIndex < (naturalWindows ? 3 : 1); partIndex++) {
        if (partIndex > 0 && (windowSeconds === undefined || coveredSeconds >= windowSeconds - 0.3)) break;
        const result = await executorStep<SceneVideoResult>(
          step,
          env,
          `find-and-persist-stock-video-scene-${sceneIdPadded}${partIndex ? `-part-${partIndex + 1}` : ""}`,
          {
            action: "find_stock_video",
            payload: {
              userId,
              generationId,
              scene,
              title: script.title,
              originalPrompt: prompt,
              aspect,
              targetDurationSeconds: windowSeconds !== undefined
                ? Math.max(1, Math.ceil(windowSeconds - coveredSeconds + CLIP_MARGIN_SECONDS))
                : clipDurationBySceneIndex.get(scene.index) ?? defaultClipDuration,
              excludeSourceIds: usedSourceIds,
              providerOrder: stockProviderOrder(payload.stockSettings),
              ...(partIndex ? { partIndex } : {}),
            },
          },
        );
        usedSourceIds.push(result.sourceId ?? result.predictionId);
        results.push(result);
        coveredSeconds += result.sourceDurationSeconds ?? result.durationSeconds;
      }
    }
    return results;
  }

  if (generationMode === "gameplay") {
    // v2: chain further clips of the same game instead of looping one clip.
    const selected = getGameplayClipById(payload.gameplayClipId);
    const game = selected ? getGameplayGameById(selected.gameId) : null;
    const chain = payload.pipelineVersion === 2 && selected && game
      ? gameplayClipChain({ clips: game.clips, startClipId: selected.id,
          neededSeconds: naturalOutputSeconds(transcript, durationSeconds) })
      : [{ id: payload.gameplayClipId ?? "" }];
    const videos: SceneVideoResult[] = [];
    for (const [partIndex, clip] of chain.entries()) {
      videos.push(await executorStep<SceneVideoResult>(step, env,
        `resolve-gameplay-video-clip${partIndex ? `-part-${partIndex + 1}` : ""}`, {
          action: "resolve_gameplay_video",
          payload: {
            gameplayClipId: partIndex ? clip.id : payload.gameplayClipId,
            durationSeconds,
            ...(partIndex ? { partIndex } : {}),
          },
        }));
    }
    return videos;
  }

  if (isPresenterTakeV2(payload)) {
    const imageUrl = generationMode === "avatar" ? undefined : images[0]?.imageUrl;
    if (generationMode !== "avatar" && !imageUrl) throw new Error("The 3D character image is missing.");
    if (!prunaSpeaks(payload) && !voice?.audioUrl) {
      throw new Error("The presenter take requires a public voiceover URL.");
    }
    // UGC product: the creator-with-product first frame (never fails the
    // video: its fallback is the unchanged preset).
    const productFrame = generationMode === "avatar" && payload.product && payload.avatarPresetId
      ? await executorStep<ProductFrameResult>(step, env, "compose-product-frame", {
          action: "compose_product_frame",
          payload: { userId, generationId, avatarPresetId: payload.avatarPresetId, aspect },
        })
      : null;
    // UGC product: 3D product shots run next to the take (one at a time, so at
    // most two Replicate jobs are in flight). A shot that fails for good becomes
    // the renderer's 2.5D product card; shots never fail the video. Shots off:
    // nothing runs, unless the creator-with-product frame failed; then free
    // 2.5D cards (the user's own photo) keep the product in the video.
    const shotsOn = payload.product?.shots !== false;
    const runShots = generationMode === "avatar" && payload.product && (shotsOn || productFrame?.usedComposite === false);
    const productShots = runShots
      ? (async () => {
          const plan = await executorStep<PlannedProductShot[]>(step, env, "plan-product-shots", {
            action: "plan_product_shots",
            payload: { userId, generationId, durationSeconds,
              scenes: script.scenes.map((scene) => ({ index: scene.index, voiceover: scene.voiceover, productBeat: scene.productBeat ?? null })) },
          }, PERSIST_RETRY).catch(() => [] as PlannedProductShot[]);
          const resolution = payload.avatarQuality === "ultra_high" ? "1080p" as const : "768p" as const;
          for (const shot of plan) {
            const stepName = `generate-product-shot-scene-${String(shot.sceneIndex).padStart(2, "0")}`;
            if (!shotsOn) {
              await executorStep(step, env, `${stepName}-card`, {
                action: "generate_product_shot",
                payload: { userId, generationId, shot, aspect, resolution, fallbackReason: "shots_off_no_composite" },
              }, PERSIST_RETRY).catch(() => undefined);
              continue;
            }
            await executorStep(step, env, stepName, {
              action: "generate_product_shot",
              payload: { userId, generationId, shot, aspect, resolution },
            }).catch((error: unknown) => executorStep(step, env, `${stepName}-card`, {
              action: "generate_product_shot",
              payload: { userId, generationId, shot, aspect, resolution,
                fallbackReason: `step_failed: ${error instanceof Error ? error.message.slice(0, 160) : "unknown"}` },
            }, PERSIST_RETRY).catch(() => undefined));
          }
        })()
      : Promise.resolve();
    const takeStep = executorStep<SceneVideoResult>(step, env, "generate-presenter-take", {
        action: "generate_presenter_take",
        payload: {
          userId,
          generationId,
          kind: generationMode === "avatar" ? "ugc" : "3d",
          ...(generationMode === "avatar" ? { avatarPresetId: payload.avatarPresetId } : { imageUrl }),
          ...(productFrame?.usedComposite ? { imageUrl: productFrame.imageUrl, productClause: productFrame.takeClause } : {}),
          speech: presenterTakeSpeech({
            voiceEngine: payload.voiceEngine ?? "elevenlabs",
            script: script.fullVoiceoverScript,
            prunaVoice: payload.prunaVoice,
            prunaVoiceLanguage: payload.prunaVoiceLanguage,
            narrationLocale: script.narrationLocale ?? payload.narrationLocale,
            voiceDeliveryStyle: genreDeliveryStyle(payload.voiceDeliveryStyle, script.genre),
            audioUrl: voice?.audioUrl,
          }),
          speechDurationSeconds: voice?.audioDurationSecs ?? null,
          resolution: (generationMode === "avatar" ? payload.avatarQuality : payload.talkingCharacterQuality) === "ultra_high"
            ? "1080p" : "768p",
          ...(generationMode === "avatar" ? {} : { searchQuery: script.title }),
          targetSeconds: durationSeconds,
          narrationLocale: script.narrationLocale ?? payload.narrationLocale,
        },
      });
    // The take decides the video; shot outcomes are already caught above. Both
    // settle before continuing so no step is left in flight.
    const [takeResult] = await Promise.allSettled([takeStep, productShots]);
    if (takeResult.status === "rejected") throw takeResult.reason;
    const take = takeResult.value;
    if (productFrame?.usedComposite && payload.product) {
      // Log-only product consistency check; a QA outage never fails the video.
      await executorStep(step, env, "check-product-take", {
        action: "check_product_take",
        payload: { generationId, takeUrl: take.videoUrl, productUrl: payload.product.imageUrl },
      }, PERSIST_RETRY).catch(() => undefined);
    }
    return [take];
  }

  if (generationMode === "avatar") {
    if (!payload.elevenLabsVoiceId) {
      throw new Error("Avatar video generation requires an ElevenLabs voice.");
    }
    if (!voice?.audioUrl) {
      throw new Error("Avatar video generation requires a public voiceover URL.");
    }
    return [
      await executorStep<SceneVideoResult>(step, env, "generate-avatar-video", {
        action: "generate_avatar_video",
        payload: {
          userId,
          generationId,
          avatarPresetId: payload.avatarPresetId,
          title: script.title,
          userPrompt: prompt,
          fullScript: script.fullVoiceoverScript,
          audioUrl: voice.audioUrl,
          audioDurationSeconds: voice.audioDurationSecs ?? durationSeconds,
          targetDurationSeconds: durationSeconds,
          resolution: avatarQualityToResolution(payload.avatarQuality),
        },
      }),
    ];
  }

  if (generationMode === "talking_character") {
    const voiceSource = payload.talkingCharacterVoiceSource ?? "manual";
    const resolution = talkingCharacterQualityToResolution(
      payload.talkingCharacterQuality,
    );

    if (voiceSource === "manual" && !payload.elevenLabsVoiceId) {
      throw new Error(
        "Manual talking-character generation requires an ElevenLabs voice.",
      );
    }

    if (voiceSource === "video") {
      const imageBySceneIndex = new Map(
        images.map((image) => [image.sceneIndex, image]),
      );
      return await inReplicateBatches(
        script.scenes,
        (scene) => {
          const image = imageBySceneIndex.get(scene.index);
          const targetDurationSeconds = presenterClipDuration;
          if (!image?.imageUrl) {
            throw new Error(
              `Missing talking-character image for scene ${scene.index}.`,
            );
          }
          return executorStep<SceneVideoResult>(
            step,
            env,
            `generate-talking-character-video-scene-${String(scene.index).padStart(2, "0")}`,
            {
              action: "generate_talking_character_video",
              payload: {
                userId,
                generationId,
                sceneIndex: scene.index,
                image,
                prompt,
                script,
                speechText: scene.voiceover,
                voiceSource,
                audioUrl: null,
                targetDurationSeconds,
                resolution,
              },
            },
          );
        },
      );
    }

    const image = images[0];
    if (!image?.imageUrl) {
      throw new Error(
        "Talking-character generation is missing its Flux character image.",
      );
    }
    const talkingCharacterVideos: SceneVideoResult[] = [];
    // Each scene performs its own ElevenLabs TTS request. Keep these
    // sequential so one video cannot consume several shared TTS slots.
    for (const scene of script.scenes) {
      const sceneIdPadded = String(scene.index).padStart(2, "0");
      const targetDurationSeconds = presenterClipDuration;
      const speechTargetDurationSeconds =
        presenterSpeechTargetDurationSeconds(targetDurationSeconds);
      const sceneVoice = await executorStep<VoiceoverStepResult & { spokenText?: string }>(
        step,
        env,
        `generate-talking-character-scene-voice-${sceneIdPadded}`,
        {
          action: "generate_voice",
          payload: {
            userId,
            generationId,
            text: scene.voiceover,
            elevenLabsVoiceId: payload.elevenLabsVoiceId!,
            audioFilename: `voiceover-scene-${sceneIdPadded}.mp3`,
            targetDurationSeconds: speechTargetDurationSeconds,
            maxDurationSeconds: targetDurationSeconds,
            fitPresenterScene: true,
            narrationLocale: payload.narrationLocale,
            voiceDeliveryStyle: genreDeliveryStyle(payload.voiceDeliveryStyle, script.genre),
          },
        },
      );
      if (!sceneVoice.audioUrl) {
        throw new Error(
          `Talking-character scene ${scene.index} voice requires a public audio URL.`,
        );
      }
      if (sceneVoice.spokenText && sceneVoice.spokenText !== scene.voiceover) {
        scene.voiceover = sceneVoice.spokenText;
        script.fullVoiceoverScript = script.scenes.map((part) => part.voiceover).join(" ");
      }
      const sceneVideo = await executorStep<SceneVideoResult>(
        step,
        env,
        `generate-talking-character-video-scene-${sceneIdPadded}`,
        {
          action: "generate_talking_character_video",
          payload: {
            userId,
            generationId,
            sceneIndex: scene.index,
            image,
            prompt,
            script,
            speechText: scene.voiceover,
            voiceSource,
            audioUrl: sceneVoice.audioUrl,
            audioDurationSeconds:
              sceneVoice.audioDurationSecs ?? targetDurationSeconds,
            targetDurationSeconds,
            resolution,
          },
        },
      );
      talkingCharacterVideos.push(sceneVideo);
    }
    return talkingCharacterVideos;
  }

  return [];
}

async function persistScenes(params: {
  step: WorkflowStep;
  env: Env;
  payload: VideoGenerationWorkflowPayload;
  script: VideoScriptPack;
  images: SceneImageResult[];
  videos: SceneVideoResult[];
}): Promise<VideoGenerationScene[]> {
  const { step, env, payload, script, images, videos } = params;
  const generationId = payload.generationId;

  if ((payload.generationMode === "avatar" || isPresenterTakeV2(payload)) && videos.length === 1) {
    const video = videos[0];
    if (!video) throw new Error("Missing generated avatar video.");
    return await executorStep<VideoGenerationScene[]>(
      step,
      env,
      "persist-avatar-video-and-mark-rendering",
      {
        action: "persist_avatar_video_start_rendering",
        payload: { generationId, script, video },
      },
      PERSIST_RETRY,
    );
  }

  if (
    payload.generationMode === "talking_character" &&
    !isCharacterStoryPayload(payload) &&
    payload.talkingCharacterVoiceSource !== "video" &&
    videos.length === 1
  ) {
    const video = videos[0];
    if (!video) throw new Error("Missing generated talking-character video.");
    return await executorStep<VideoGenerationScene[]>(
      step,
      env,
      "persist-talking-character-video-and-mark-rendering",
      {
        action: "persist_avatar_video_start_rendering",
        payload: { generationId, script, video },
      },
      PERSIST_RETRY,
    );
  }

  if (payload.generationMode === "gameplay") {
    const [video, ...parts] = videos;
    if (!video) throw new Error("Missing selected gameplay video.");
    return await executorStep<VideoGenerationScene[]>(
      step,
      env,
      "persist-gameplay-video-and-mark-rendering",
      {
        action: "persist_gameplay_video_start_rendering",
        payload: { generationId, script, video, ...(parts.length ? { parts } : {}) },
      },
      PERSIST_RETRY,
    );
  }

  return await executorStep<VideoGenerationScene[]>(
    step,
    env,
    "persist-scenes-and-mark-rendering",
    {
      action: "persist_images_start_rendering",
      payload: { generationId, script, images, videos },
    },
    PERSIST_RETRY,
  );
}

/**
 * A fatal Lambda render (chunk crash, mid-render throttling) leaves a dead
 * renderId; polling it again can never succeed. Start a fresh render a
 * bounded number of times instead. Step names keep attempt 1 unchanged so
 * in-flight instances replay their existing results.
 */
async function renderWithFreshAttempts(params: {
  step: WorkflowStep;
  env: Env;
  generationId: string;
  inputProps: MainVideoInputProps;
}): Promise<LambdaRenderResult> {
  const { step, env, generationId, inputProps } = params;
  // Concurrent Lambda functions this render needs; held from trigger to finish.
  const lambdaUnits = renderUnits(inputProps.durationInFrames);
  for (let attempt = 1; ; attempt += 1) {
    const suffix = attempt === 1 ? "" : `-attempt-${attempt}`;
    try {
      return await withCapacitySlot(step, env, `remotion-render${suffix}`, { gate: "render", units: lambdaUnits }, async () => {
        const renderHandle = await executorStep<LambdaRenderHandle>(
          step,
          env,
          `trigger-remotion-render${suffix}`,
          {
            action: "trigger_render",
            payload: { inputProps, outName: `${generationId}.mp4`, generationId, attempt },
          },
          RENDER_RETRY,
        );
        await executorStep(
          step,
          env,
          `persist-render-handle${suffix}`,
          {
            action: "persist_render_handle",
            payload: { generationId, handle: renderHandle },
          },
          PERSIST_RETRY,
        );
        return await executorStep<LambdaRenderResult>(
          step,
          env,
          `wait-for-remotion-render${suffix}`,
          { action: "wait_render", payload: { handle: renderHandle } },
          RENDER_RETRY,
        );
      });
    } catch (error) {
      if (attempt >= MAX_RENDER_ATTEMPTS || !errorMessage(error).includes(RENDER_FAILED_PREFIX)) {
        throw error;
      }
      console.error("Lambda render failed; starting a fresh render", {
        generationId,
        attempt,
        message: errorMessage(error),
      });
      // Give AWS concurrency a moment to drain if throttling killed the render.
      await step.sleep(`pause-before-render-attempt-${attempt + 1}`, RENDER_RETRY_PAUSE);
    }
  }
}

async function markFailed(params: {
  step: WorkflowStep;
  env: Env;
  generationId: string;
  error: unknown;
}) {
  await executorStep(
    params.step,
    params.env,
    "mark-generation-failed",
    {
      action: "mark_failed",
      payload: {
        generationId: params.generationId,
        errorMessage: errorMessage(params.error),
      },
    },
    PERSIST_RETRY,
  );
}

/** Same up-front checks as the Inngest fallback, before any paid step runs. */
function assertRunnablePayload(payload: VideoGenerationWorkflowPayload): void {
  if (payload.generationMode === "avatar" && !payload.elevenLabsVoiceId && !prunaSpeaks(payload)) {
    throw new Error("Avatar video generation requires a voiceover.");
  }
  if (payload.generationMode === "gameplay" && !payload.elevenLabsVoiceId) {
    throw new Error("Gameplay video generation requires a voiceover.");
  }
  if (
    payload.generationMode === "talking_character" &&
    (isPresenterTakeV2(payload) ? !prunaSpeaks(payload) : (payload.talkingCharacterVoiceSource ?? "manual") === "manual") &&
    !payload.elevenLabsVoiceId
  ) {
    throw new Error("Manual talking-character generation requires a voiceover.");
  }
}

/**
 * AI Film: plan → keyframes → shots (own dialogue and sound, audio-checked)
 * → stitched render: exactly the planned length with no music, or (quality v2)
 * natural length with trimmed lead-ins and a ducked library score.
 */
async function runAiFilm(params: {
  step: WorkflowStep;
  env: Env;
  payload: AiFilmWorkflowPayload;
}): Promise<{ ok: true; generationId: string; videoUrl: string }> {
  const { step, env, payload } = params;
  const { generationId, userId, aspect } = payload;
  const settings = payload.aiFilm;
  const plan = await executorStep<AiFilmPlan>(step, env, "prepare-ai-film-plan", {
    action: "prepare_ai_film",
    payload: { generationId },
  }, SCRIPT_RETRY);
  const script = aiFilmScriptPack(plan);
  const shotFor = (index: number) => {
    const shot = plan.shots.find((item) => item.index === index);
    if (!shot) throw new Error(`AI Film shot ${index} is missing from the plan.`);
    return shot;
  };

  const keyframeStep = (index: number, chain?: AiFilmKeyframeChain) => {
    const shot = shotFor(index);
    return executorStep<SceneImageResult>(step, env,
      `generate-ai-film-keyframe-shot-${String(shot.index).padStart(2, "0")}`, {
        action: "generate_scene_image",
        payload: {
          userId,
          generationId,
          sceneIndex: shot.index,
          prompt: aiFilmKeyframePrompt(shot, plan, settings, chain),
          // v3: the structured keyframe is sent as-is, at 2 MP; older plans unchanged.
          promptMode: isQualityV3Plan(plan) ? "raw" : "styled",
          videoStyle: payload.videoStyle,
          aspect,
          imageModelId: aiFilmKeyframeModel(plan, settings.quality),
          referenceImages: aiFilmKeyframeReferences(shot, plan, settings, chain),
          pipelineVersion: 2,
          ...(isQualityV3Plan(plan) ? { fluxResolution: AI_FILM_V3_KEYFRAME_RESOLUTION } : {}),
        },
      });
  };
  let images: SceneImageResult[];
  if (isQualityV3Plan(plan)) {
    // v3 (D2): one after another, each frame edited from the previous one in the same place.
    images = [];
    for (const [i, scene] of script.scenes.entries()) {
      images.push(await keyframeStep(scene.index, aiFilmKeyframeChain(plan.shots, i, images.map((image) => image.imageUrl))));
    }
  } else {
    images = await inReplicateBatches(script.scenes, (scene) => keyframeStep(scene.index));
  }
  await executorStep(step, env, "persist-ai-film-keyframes-and-mark-videoing", {
    action: "persist_images_start_videoing",
    payload: { generationId, script, images },
  }, PERSIST_RETRY);

  // One shot at a time, paced like 3D Story, to stay under Replicate's create rate.
  const videos: SceneVideoResult[] = [];
  for (const [i, shot] of plan.shots.entries()) {
    const keyframe = images.find((image) => image.sceneIndex === shot.index);
    if (!keyframe?.imageUrl) throw new Error(`Missing keyframe for AI Film shot ${shot.index}.`);
    const suffix = String(shot.index).padStart(2, "0");
    videos.push(await executorStep<SceneVideoResult>(step, env, `develop-ai-film-shot-${suffix}`, {
      action: "generate_ai_film_video",
      payload: { userId, generationId, shotIndex: shot.index, keyframeUrl: keyframe.imageUrl },
    }));
    if (i < plan.shots.length - 1) {
      await step.sleep(`pace-ai-film-shot-after-${suffix}`, REPLICATE_P_VIDEO_CREATE_PACE);
    }
  }
  const scenes = await executorStep<VideoGenerationScene[]>(step, env, "persist-ai-film-scenes-and-mark-rendering", {
    action: "persist_images_start_rendering",
    payload: { generationId, script, images, videos },
  }, PERSIST_RETRY);

  // v3: captions in the language the film actually speaks (older plans: the settings' language).
  const captionLocale = aiFilmCaptionLocale(aiFilmPlanLanguage(plan, settings));
  const renderInput: Extract<VideoWorkflowExecutorRequest, { action: "build_remotion_input" }>["payload"] = {
    aspect,
    title: plan.title,
    voiceAudioUrl: "",
    scenes,
    targetDurationSeconds: payload.durationSeconds,
    transcript: EMPTY_TRANSCRIPT,
    musicTrackId: null,
    musicAudioUrl: null,
    musicSettings: null,
    captionStyleId: payload.captionStyleId,
    captionSettings: payload.captionSettings,
    pipelineVersion: 2,
    fps: 24,
    hookText: null,
    emphasisPhrases: [],
    transitionSound: false,
    grade: null,
    // Shots carry their own audio: hard cuts, like a film edit.
    transitionPreset: "off",
    preferSceneVideo: true,
    sceneTimingMode: "scene_duration",
    sceneSound: true,
    aiFilm: true,
    // Captions in the dialogue language (English films: unchanged).
    ...(captionLocale ? { narrationLocale: captionLocale } : {}),
    // Quality v2 films only: natural length and the plan's score (older plans: nothing).
    ...aiFilmRenderExtras(plan),
  };
  if (payload.captionStyleId && payload.captionStyleId !== "off") {
    // Captions follow what the characters actually say in the final clips.
    const preliminary = await executorStep<MainVideoInputProps>(step, env, "build-preliminary-ai-film-input",
      { action: "build_remotion_input", payload: renderInput }, PERSIST_RETRY);
    const spoken = await executorStep<TranscriptionStepResult>(step, env, "transcribe-ai-film-dialogue", {
      action: "transcribe_final_scene_videos",
      payload: { inputProps: preliminary, ...(captionLocale ? { languageCode: captionLocale } : {}) },
    }, DEFAULT_RETRY);
    await executorStep(step, env, "persist-ai-film-caption-transcript", {
      action: "persist_final_caption_transcript",
      payload: { generationId, transcript: spoken },
    }, PERSIST_RETRY);
    renderInput.transcript = normalizeTranscript(spoken);
  }
  const inputProps = await executorStep<MainVideoInputProps>(step, env, "build-ai-film-remotion-input",
    { action: "build_remotion_input", payload: renderInput }, PERSIST_RETRY);
  const renderResult = await renderWithFreshAttempts({ step, env, generationId, inputProps });
  const filmSeconds = inputProps.durationInFrames / (inputProps.fps || VIDEO_FPS);
  await executorStep(step, env, "persist-ai-film-and-complete", {
    action: "persist_complete",
    payload: {
      generationId,
      renderResult,
      durationSecs: filmSeconds,
      // Quality v2 films only: how the film came out (PostHog, after completion).
      ...(aiFilmQualityVersion(plan) >= 2 ? { qualityEvent: { distinctId: userId, properties: aiFilmQualityMetrics({
        generationId, plan, settings, scenes, filmSeconds, targetSeconds: payload.durationSeconds }) } } : {}),
    },
  }, PERSIST_RETRY);
  return { ok: true, generationId, videoUrl: renderResult.outputUrl };
}

/**
 * AI Clip: one model run streamed to R2. A clip at or above the model's
 * minimum is the final video; a shorter pick is trimmed by a quick render.
 */
async function runAiClip(params: {
  step: WorkflowStep;
  env: Env;
  payload: AiClipWorkflowPayload;
}): Promise<{ ok: true; generationId: string; videoUrl: string }> {
  const { step, env, payload } = params;
  const { generationId, userId } = payload;
  const clip = await executorStep<AiClipVideoResult>(step, env, "generate-ai-clip", {
    action: "generate_ai_clip_video",
    payload: { userId, generationId },
  });
  const scenes = await executorStep<VideoGenerationScene[]>(step, env, "persist-ai-clip", {
    action: "persist_ai_clip",
    payload: { generationId, clip },
  }, PERSIST_RETRY);
  if (!clip.needsTrim) return { ok: true, generationId, videoUrl: clip.videoUrl };

  const inputProps = await executorStep<MainVideoInputProps>(step, env, "build-ai-clip-trim-input", {
    action: "build_remotion_input",
    payload: {
      aspect: payload.aspect,
      title: null,
      voiceAudioUrl: "",
      scenes,
      // Ignored with exactSeconds; the output is exactly the picked length.
      targetDurationSeconds: 30,
      exactSeconds: payload.aiClip.durationSeconds,
      transcript: EMPTY_TRANSCRIPT,
      musicTrackId: null,
      musicAudioUrl: null,
      musicSettings: null,
      captionStyleId: "off",
      captionSettings: null,
      pipelineVersion: 2,
      fps: 30,
      hookText: null,
      emphasisPhrases: [],
      transitionSound: false,
      grade: null,
      transitionPreset: "off",
      preferSceneVideo: true,
      sceneTimingMode: "scene_duration",
      sceneSound: true,
      aiFilm: true,
    },
  }, PERSIST_RETRY);
  const renderResult = await renderWithFreshAttempts({ step, env, generationId, inputProps });
  await executorStep(step, env, "persist-ai-clip-and-complete", {
    action: "persist_complete",
    payload: { generationId, renderResult, durationSecs: inputProps.durationInFrames / (inputProps.fps || VIDEO_FPS) },
  }, PERSIST_RETRY);
  return { ok: true, generationId, videoUrl: renderResult.outputUrl };
}

/** AI families: run their own pipeline and mark the row failed (refunding credits) on error. */
async function runAiWorkflow(step: WorkflowStep, env: Env, payload: AiWorkflowPayload) {
  try {
    if (payload.generationMode === "ai_clip") return await runAiClip({ step, env, payload });
    return await runAiFilm({ step, env, payload });
  } catch (error) {
    try {
      await markFailed({ step, env, generationId: payload.generationId, error });
    } catch (markFailedError) {
      console.error("Video workflow could not mark generation failed", {
        generationId: payload.generationId,
        originalError: errorMessage(error),
        markFailedError: errorMessage(markFailedError),
      });
    }
    throw error;
  }
}

export class VideoGenerationWorkflow extends WorkflowEntrypoint<
  Env,
  WorkflowPayload
> {
  async run(
    event: WorkflowEvent<WorkflowPayload>,
    step: WorkflowStep,
  ) {
    // AI Film / AI Clip never enter the narrated pipeline below.
    // Readonly<Union> doesn't narrow; widen to the plain union first (same values).
    const input: WorkflowPayload = event.payload;
    enableCapacityGates(step, this.env, input);
    if (isAiWorkflowPayload(input)) return await runAiWorkflow(step, this.env, input);
    const payload = input;
    try {
      assertRunnablePayload(payload);
      const presenterTakeV2 = isPresenterTakeV2(payload);
      const characterStory = isCharacterStoryPayload(payload);
      const usesPresenterSceneVoice =
        !presenterTakeV2 &&
        !characterStory &&
        payload.generationMode === "talking_character" &&
        (payload.talkingCharacterVoiceSource ?? "manual") !== "video";
      let script = await executorStep<VideoScriptPack>(
        step,
        this.env,
        "generate-video-script",
        {
          action: "generate_script",
          payload: {
            generationId: payload.generationId,
            prompt: payload.prompt,
            scriptMode: payload.scriptMode,
            durationSeconds: payload.durationSeconds,
            videoStyle: payload.videoStyle,
            generationMode: payload.generationMode,
          },
        },
        SCRIPT_RETRY,
      );

      await executorStep(
        step,
        this.env,
        "persist-script",
        {
          action: "persist_script",
          payload: {
            generationId: payload.generationId,
            script,
            nextStep:
              payload.elevenLabsVoiceId && !usesPresenterSceneVoice && !prunaSpeaks(payload)
                ? "voicing"
                : "transcribing",
          },
        },
        PERSIST_RETRY,
      );

      let voice = payload.elevenLabsVoiceId && !usesPresenterSceneVoice && !prunaSpeaks(payload)
        ? await executorStep<VoiceoverStepResult>(
            step,
            this.env,
            "generate-voice-elevenlabs-tts",
            {
              action: "generate_voice",
              payload: {
                userId: payload.userId,
                generationId: payload.generationId,
                text: script.fullVoiceoverScript,
                // v2 takes follow natural narration; v1 UGC fitted it to the tier.
                storySegments:
                  payload.generationMode === "avatar" && !presenterTakeV2
                    ? undefined
                    : script.scenes.map((scene) => ({
                        index: scene.index,
                        text: scene.voiceover,
                      })),
                elevenLabsVoiceId: payload.elevenLabsVoiceId,
                targetDurationSeconds:
                  payload.generationMode === "avatar" && !presenterTakeV2
                    ? payload.durationSeconds
                    : undefined,
                narrationLocale: payload.narrationLocale,
                voiceDeliveryStyle: genreDeliveryStyle(payload.voiceDeliveryStyle, script.genre),
              },
            },
          )
        : null;

      if (voice) {
        await executorStep(
          step,
          this.env,
          "persist-voice",
          {
            action: "persist_voice",
            payload: { generationId: payload.generationId, voice },
          },
          PERSIST_RETRY,
        );
      }

      let transcript: TranscriptionStepResult;
      if (voice) {
        if (!voice.audioUrl) {
          throw new Error(
            "STT requires the voice MP3 to be hosted at a public URL; R2 is not configured.",
          );
        }
        transcript = await executorStep<TranscriptionStepResult>(
          step,
          this.env,
          "transcribe-voice-with-elevenlabs-stt",
          {
            action: "transcribe_voice",
            payload: { audioUrl: voice.audioUrl, narrationLocale: payload.narrationLocale },
          },
        );
      } else {
        transcript = await executorStep<TranscriptionStepResult>(
          step,
          this.env,
          "build-script-timed-transcript",
          {
            action: "build_synthetic_transcript",
            payload: { script, durationSeconds: payload.durationSeconds },
          },
        );
      }

      if (voice) {
        const corrected = await executorStep<Awaited<ReturnType<typeof import("../lib/video-script/reconcile-narration").reconcileNarrationTiming>>>(
          step, this.env, "reconcile-narration-timing", { action: "reconcile_narration_timing",
            payload: { script, transcript, voice, targetSeconds: payload.durationSeconds,
              userId: payload.userId, generationId: payload.generationId,
              narrationLocale: script.narrationLocale ?? payload.narrationLocale ?? "en-US", voiceDeliveryStyle: genreDeliveryStyle(payload.voiceDeliveryStyle, script.genre),
              generationMode: payload.generationMode, videoStyle: payload.videoStyle, aspect: payload.aspect,
              mediaMode: payload.generationMode === "moving_ai" ? "moving" :
                characterStory ? "full_ai" :
                payload.generationMode === "full_ai" || payload.generationMode === "stock" ? payload.generationMode : undefined,
              pipelineVersion: payload.pipelineVersion },
          },
        );
        if (corrected.revised) {
          script = corrected.script;
          voice = corrected.voice;
          transcript = corrected.transcript;
          await executorStep(step, this.env, "persist-timing-revised-script", {
            action: "persist_script", payload: { generationId: payload.generationId, script, nextStep: "voicing" },
          }, PERSIST_RETRY);
          await executorStep(step, this.env, "persist-timing-revised-voice", {
            action: "persist_voice", payload: { generationId: payload.generationId, voice },
          }, PERSIST_RETRY);
        }
      }

      await executorStep(
        step,
        this.env,
        "persist-transcript",
        {
          action: "persist_transcript",
          payload: {
            generationId: payload.generationId,
            transcript,
            nextStep: payload.musicTrackId ? "music" : "imaging",
          },
        },
        PERSIST_RETRY,
      );

      script = await executorStep<VideoScriptPack>(step, this.env, "prepare-shot-edit", {
        action: "prepare_edit", payload: { generationId: payload.generationId, script },
      }, PERSIST_RETRY);

      // Music is decoration: a refused prompt or provider outage must not cost
      // the user the whole video, so render without it after retries run out.
      let music: BackgroundMusicStepResult | null = null;
      try {
        music = await executorStep<BackgroundMusicStepResult | null>(
          step,
          this.env,
          "generate-and-persist-background-music",
          {
            action: "generate_music",
            payload: {
              userId: payload.userId,
              generationId: payload.generationId,
              musicTrackId: payload.musicTrackId,
              musicSettings: payload.musicSettings,
              title: script.title,
              videoPrompt: payload.prompt,
              // v2: score the natural length plus its fade-out.
              durationSeconds: payload.pipelineVersion === 2
                ? Math.ceil(naturalOutputSeconds(transcript, payload.durationSeconds) + 1.5)
                : payload.durationSeconds,
            },
          },
          PERSIST_RETRY,
        );
      } catch (error) {
        console.error("Background music failed; rendering without music", {
          generationId: payload.generationId,
          message: errorMessage(error),
        });
        music = null;
      }

      await executorStep(
        step,
        this.env,
        "persist-music",
        {
          action: "persist_music",
          payload: { generationId: payload.generationId, music },
        },
        PERSIST_RETRY,
      );

      // 3D Story: plan every shot and draw one sheet per character first.
      const storyPlan = characterStory
        ? await executorStep<PersistedStoryPlan>(step, this.env, "prepare-story-plan", {
            action: "prepare_story_plan",
            payload: { generationId: payload.generationId, script },
          })
        : null;
      const images = await generateImages({
        step,
        env: this.env,
        payload,
        script,
        storyPlan,
      });
      const videos = await generateVideos({
        step,
        env: this.env,
        payload,
        script,
        transcript,
        voice,
        images,
        storyPlan,
      });
      const persistedScenes = await persistScenes({
        step,
        env: this.env,
        payload,
        script,
        images,
        videos,
      });
      const useSceneVideoAudio =
        payload.generationMode === "avatar" ||
        ((payload.generationMode === "talking_character" &&
          !characterStory &&
          payload.talkingCharacterVoiceSource !== "video") &&
          persistedScenes.length > 1);

      const renderProfile = buildRenderProfile(payload, script);
      const renderInput: Extract<VideoWorkflowExecutorRequest, { action: "build_remotion_input" }>["payload"] = {
            editDecisionList: script.editDecisionList,
            narrationLocale: payload.narrationLocale,
            aspect: payload.aspect,
            title: script.title,
            voiceAudioUrl: useSceneVideoAudio ? "" : voice?.audioUrl ?? "",
            scenes: persistedScenes,
            targetDurationSeconds: payload.durationSeconds,
            transcript: normalizeTranscript(transcript),
            musicTrackId: payload.musicTrackId,
            musicAudioUrl: music?.audioUrl ?? null,
            musicSettings: payload.musicSettings,
            captionStyleId: payload.captionStyleId,
            captionSettings: payload.captionSettings,
            ...renderProfile,
            transformPreset: renderTransformPreset(payload),
            preferSceneVideo:
              payload.generationMode === "full_ai" ||
              payload.generationMode === "stock" ||
              payload.generationMode === "avatar" ||
              payload.generationMode === "talking_character" ||
              payload.generationMode === "gameplay",
            // v2 chains gameplay clips; only legacy renders loop one clip.
            loopSceneVideo:
              payload.pipelineVersion !== 2 &&
              payload.generationMode === "gameplay" &&
              payload.durationSeconds > 30,
            transitionBetweenParts: payload.generationMode === "gameplay",
            presenterTake: presenterTakeV2,
            ...(presenterTakeV2 && payload.generationMode === "avatar" && payload.product ? { productGenerationId: payload.generationId } : {}),
            sceneSound: payload.sceneSound !== false,
            ...(characterStory ? { characterStory: true } : {}),
            sceneTimingMode: presenterTakeV2
              ? "scene_duration"
              : characterStory
                ? "transcript"
              : payload.generationMode === "talking_character"
                ? "equal"
                : payload.generationMode === "avatar"
                  ? "scene_duration"
                  : "transcript",
      };
      const presenterCaptions =
        !presenterTakeV2 &&
        !characterStory &&
        (payload.generationMode === "avatar" || payload.generationMode === "talking_character") &&
        renderInput.captionStyleId && renderInput.captionStyleId !== "off";
      if (presenterTakeV2) {
        // Captions, emphasis and shot cuts all follow the take's real speech.
        const takeTranscript = await executorStep<TranscriptionStepResult>(step, this.env,
          "transcribe-presenter-take", {
            action: "transcribe_presenter_take",
            payload: { takeUrl: persistedScenes[0]?.video?.url ?? "", languageCode: payload.narrationLocale },
          }, DEFAULT_RETRY);
        await executorStep(step, this.env, "persist-final-caption-transcript", {
          action: "persist_final_caption_transcript",
          payload: { generationId: payload.generationId, transcript: takeTranscript },
        }, PERSIST_RETRY);
        renderInput.transcript = normalizeTranscript(takeTranscript);
      } else if (presenterCaptions) {
        const preliminaryProps = await executorStep<MainVideoInputProps>(step, this.env,
          "build-preliminary-presenter-input", { action: "build_remotion_input", payload: renderInput }, PERSIST_RETRY);
        const finalTranscript = await executorStep<TranscriptionStepResult>(step, this.env,
          "transcribe-final-presenter-clips", {
            action: "transcribe_final_scene_videos",
            payload: { inputProps: preliminaryProps, languageCode: payload.narrationLocale },
          }, DEFAULT_RETRY);
        await executorStep(step, this.env, "persist-final-caption-transcript", {
          action: "persist_final_caption_transcript",
          payload: { generationId: payload.generationId, transcript: finalTranscript },
        }, PERSIST_RETRY);
        renderInput.transcript = normalizeTranscript(finalTranscript);
      }
      const inputProps = await executorStep<MainVideoInputProps>(step, this.env,
        "build-remotion-input-props", { action: "build_remotion_input", payload: renderInput }, PERSIST_RETRY);

      const renderResult = await renderWithFreshAttempts({
        step,
        env: this.env,
        generationId: payload.generationId,
        inputProps,
      });

      await executorStep(
        step,
        this.env,
        "persist-video-and-complete",
        {
          action: "persist_complete",
          payload: {
            generationId: payload.generationId,
            renderResult,
            durationSecs: inputProps.durationInFrames / (inputProps.fps || VIDEO_FPS),
          },
        },
        PERSIST_RETRY,
      );

      return {
        ok: true,
        generationId: payload.generationId,
        videoUrl: renderResult.outputUrl,
      };
    } catch (error) {
      try {
        await markFailed({
          step,
          env: this.env,
          generationId: payload.generationId,
          error,
        });
      } catch (markFailedError) {
        console.error("Video workflow could not mark generation failed", {
          generationId: payload.generationId,
          originalError: errorMessage(error),
          markFailedError: errorMessage(markFailedError),
        });
      }
      throw error;
    }
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return json({
        ok: true,
        service: "creatvid-video-workflow",
      });
    }

    const authError = authorize(request, env);
    if (authError) return authError;

    if (url.pathname === "/status") {
      const generationId = url.searchParams.get("generationId");
      const instanceId =
        url.searchParams.get("instanceId") ??
        (generationId ? workflowInstanceId(generationId) : null);
      if (!instanceId) {
        return json(
          { ok: false, error: "Missing instanceId or generationId." },
          { status: 400 },
        );
      }

      const instance = await env.VIDEO_GENERATION_WORKFLOW.get(instanceId);
      return json({
        ok: true,
        instanceId: instance.id,
        status: await instance.status(),
      });
    }

    if (url.pathname === "/capacity") {
      const snapshot = await callCapacityCoordinator(env, { op: "snapshot" });
      return json({ mode: parseCapacityMode(env.VIDEO_CAPACITY_MODE), ...snapshot });
    }

    if (url.pathname === "/start" || url.pathname === "/") {
      try {
        const payload = await readPayload(request);
        const instanceId = workflowInstanceId(payload.generationId);
        let instance: WorkflowInstance;
        try {
          instance = await env.VIDEO_GENERATION_WORKFLOW.create({
            id: instanceId,
            // New instances opt in to capacity gates (inactive while VIDEO_CAPACITY_MODE=off).
            params: { ...payload, capacityGates: true },
          });
        } catch (error) {
          const message = errorMessage(error).toLowerCase();
          if (!message.includes("already") && !message.includes("exist")) {
            throw error;
          }
          instance = await env.VIDEO_GENERATION_WORKFLOW.get(instanceId);
        }
        return json({
          ok: true,
          instanceId: instance.id,
        });
      } catch (error) {
        return json({ ok: false, error: errorMessage(error) }, { status: 400 });
      }
    }

    return json({ ok: false, error: "Not found." }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
