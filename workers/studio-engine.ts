/**
 * Studio engine Worker (R1a · A2), DEV ONLY: creatvid-studio-engine-dev on
 * the dev D1. Hosts:
 * - StudioEpisodeWorkflow: one episode render (lib/engine/episode.ts)
 * - ProviderGate: the per-provider in-flight counter (lib/engine/gate.ts)
 * - a small authenticated API the app calls to start and watch renders
 *
 * Providers run in mock mode ($0) unless PROVIDER_MODE=live. Nothing here is
 * used by the live app or the prod Workers. Config and deploy:
 * wrangler.studio-engine-dev.jsonc, docs/studio/environments.md.
 */
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { durableGate } from "../lib/engine/gate";
import { runEpisode, type EngineDeps, type EpisodeInput, type StepLike } from "../lib/engine/episode";
import { providerSetup, type ProviderEnv } from "../lib/providers";
import { r2Copier, type BucketLike } from "../lib/providers/copy";

export { ProviderGateObject as ProviderGate } from "../lib/engine/gate";

type Env = ProviderEnv & {
  DB: D1Database;
  MEDIA: R2Bucket;
  PROVIDER_GATE: DurableObjectNamespace;
  STUDIO_EPISODE: Workflow<EpisodeInput>;
  /** Shared secret the app sends as a bearer token. */
  ENGINE_TOKEN?: string;
  /** Public base URL of the MEDIA bucket (the dev app's R2_PUBLIC_BASE_URL). */
  MEDIA_PUBLIC_BASE_URL: string;
  PROVIDER_MAX_USD_PER_DAY?: string;
};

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
    mediaBaseUrl: env.MEDIA_PUBLIC_BASE_URL,
    // No cap set = $0 of live spend allowed (safe default).
    maxUsdPerDay: Number.isFinite(cap) && cap >= 0 ? cap : 0,
  };
}

export class StudioEpisodeWorkflow extends WorkflowEntrypoint<Env, EpisodeInput> {
  async run(event: WorkflowEvent<EpisodeInput>, step: WorkflowStep) {
    const steps: StepLike = {
      do: (name, fn) => step.do(name, STEP_CONFIG, fn as never) as never,
      sleep: (name, seconds) => step.sleep(name, `${Math.max(1, Math.round(seconds))} seconds`),
    };
    return runEpisode(steps, engineDeps(this.env), event.payload);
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
    if (request.method === "POST" && url.pathname === "/episodes/start") {
      const body = (await request.json().catch(() => ({}))) as Partial<EpisodeInput>;
      const runId = body.runId ?? crypto.randomUUID().slice(0, 8);
      if (!body.episodeId || !UUID.test(body.episodeId) || !body.userId || !RUN.test(runId)) {
        return Response.json({ error: "episodeId (uuid), userId and an optional runId (a-z0-9-, ≤16) are required" }, { status: 400 });
      }
      const id = `ep-${body.episodeId}-${runId}`;
      try {
        await env.STUDIO_EPISODE.create({ id, params: { episodeId: body.episodeId, userId: body.userId, runId } });
      } catch (err) {
        // Same runId twice: the render already exists, report it.
        if (!/already exists/i.test(String(err))) throw err;
      }
      return Response.json({ instanceId: id, runId });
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
