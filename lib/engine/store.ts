/**
 * The engine's D1 reads and writes. The engine is trusted server code (a
 * Workflow, no signed-in user), so it uses raw SQL with an explicit user_id
 * on every statement instead of userDb(); every query below is scoped to the
 * episode's owner.
 */
import type { AttemptStatus, JobAttempt, JobStore } from "@/lib/providers/jobs";
import type { MediaRequest } from "@/lib/providers/types";

const nowIso = (now?: () => Date) => (now?.() ?? new Date()).toISOString();

type JobRow = {
  attempt: number;
  provider: JobAttempt["provider"];
  model: string;
  status: AttemptStatus;
  external_id: string | null;
  idempotency_key: string | null;
  gate_held: number;
  cost_usd: number;
  error: string | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
};

/** The runner's attempt log for one render, kept in render_jobs. */
export function d1JobStore(
  d1: D1Database,
  ctx: { renderId: string; userId: string; request: MediaRequest; estimateUsd: number },
): JobStore {
  return {
    async attempts(jobKey) {
      if (jobKey !== ctx.renderId) throw new Error("d1JobStore serves one render");
      const { results } = await d1
        .prepare("SELECT * FROM render_jobs WHERE render_id = ? AND user_id = ? ORDER BY attempt")
        .bind(ctx.renderId, ctx.userId)
        .all<JobRow>();
      return results.map((r) => ({
        jobKey,
        attempt: r.attempt,
        provider: r.provider,
        routeModelId: r.model,
        status: r.status,
        externalId: r.external_id,
        idempotencyKey: r.idempotency_key ?? `${jobKey}-${r.attempt}`,
        gateHeld: Boolean(r.gate_held),
        costUsd: r.cost_usd,
        error: r.error,
        startedAt: r.created_at,
        updatedAt: r.updated_at,
        finishedAt: r.finished_at,
      }));
    },
    async save(a) {
      await d1
        .prepare(
          `INSERT INTO render_jobs (id, user_id, render_id, provider, model, external_id, status, attempt, idempotency_key, gate_held, estimate_usd, cost_usd, request, error, created_at, updated_at, finished_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (render_id, attempt) DO UPDATE SET
             status = excluded.status, external_id = excluded.external_id, gate_held = excluded.gate_held,
             cost_usd = excluded.cost_usd, error = excluded.error, updated_at = excluded.updated_at, finished_at = excluded.finished_at`,
        )
        .bind(
          crypto.randomUUID(), ctx.userId, ctx.renderId, a.provider, a.routeModelId, a.externalId, a.status, a.attempt,
          a.idempotencyKey, a.gateHeld ? 1 : 0, ctx.estimateUsd, a.costUsd, JSON.stringify(ctx.request), a.error,
          a.startedAt, a.updatedAt, a.finishedAt,
        )
        .run();
    },
  };
}

/**
 * Provider USD committed today (UTC): finished jobs at their real cost, jobs
 * still running at their estimate. Compared with PROVIDER_MAX_USD_PER_DAY.
 * Mock jobs cost nothing and never count.
 */
export async function providerSpendToday(d1: D1Database, now?: () => Date): Promise<number> {
  const day = nowIso(now).slice(0, 10) + "T00:00:00.000Z";
  const row = await d1
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN status = 'succeeded' THEN cost_usd
                                WHEN status IN ('submitting', 'running') THEN estimate_usd ELSE 0 END), 0) AS usd
       FROM render_jobs WHERE created_at >= ? AND provider <> 'mock'`,
    )
    .bind(day)
    .first<{ usd: number }>();
  return row?.usd ?? 0;
}

/** True when the render has a provider job that may still be running. */
export async function hasLiveAttempt(d1: D1Database, renderId: string, userId: string): Promise<boolean> {
  const row = await d1
    .prepare("SELECT 1 AS live FROM render_jobs WHERE render_id = ? AND user_id = ? AND status IN ('submitting', 'running') LIMIT 1")
    .bind(renderId, userId)
    .first<{ live: number }>();
  return Boolean(row);
}

export type EpisodeRow = {
  id: string;
  user_id: string;
  project_id: string;
  status: string;
  plan: string;
  aspect: string;
  /** R7: episode, chapter or cut. */
  kind: string;
};

export function loadEpisode(d1: D1Database, episodeId: string, userId: string): Promise<EpisodeRow | null> {
  return d1
    .prepare("SELECT id, user_id, project_id, status, plan, aspect, kind FROM studio_episodes WHERE id = ? AND user_id = ?")
    .bind(episodeId, userId)
    .first<EpisodeRow>();
}

export async function setEpisodeStatus(d1: D1Database, episodeId: string, userId: string, status: string, extra: { estimateCredits?: number } = {}, now?: () => Date) {
  await d1
    .prepare("UPDATE studio_episodes SET status = ?, estimate_credits = COALESCE(?, estimate_credits), updated_at = ? WHERE id = ? AND user_id = ?")
    .bind(status, extra.estimateCredits ?? null, nowIso(now), episodeId, userId)
    .run();
}

/**
 * A job the engine runs in one call (ElevenLabs audio, the assembly start):
 * a render row plus one render_jobs attempt, so the lab's cost log and the
 * daily cap see it. Safe to repeat (same render id, attempt 1).
 */
export async function recordDirectJob(
  d1: D1Database,
  a: {
    renderId: string;
    userId: string;
    /** Null for a job that belongs to no episode (a saved character's voice sample, R3). */
    episodeId: string | null;
    kind: "audio" | "episode";
    provider: string;
    model: string;
    status: "running" | "succeeded" | "failed";
    costUsd: number;
    request: unknown;
    error?: string | null;
    r2Key?: string | null;
    externalId?: string | null;
    now?: () => Date;
  },
): Promise<void> {
  const at = nowIso(a.now);
  const finished = a.status === "running" ? null : at;
  const renderStatus = a.status === "running" ? "running" : a.status;
  await d1.batch([
    d1.prepare("INSERT OR IGNORE INTO renders (id, user_id, episode_id, kind, status) VALUES (?, ?, ?, ?, 'queued')").bind(a.renderId, a.userId, a.episodeId, a.kind),
    d1
      .prepare(
        `INSERT INTO render_jobs (id, user_id, render_id, provider, model, external_id, status, attempt, idempotency_key, estimate_usd, cost_usd, request, error, created_at, updated_at, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (render_id, attempt) DO UPDATE SET status = excluded.status, external_id = COALESCE(excluded.external_id, render_jobs.external_id),
           cost_usd = excluded.cost_usd, error = excluded.error, updated_at = excluded.updated_at, finished_at = excluded.finished_at`,
      )
      .bind(crypto.randomUUID(), a.userId, a.renderId, a.provider, a.model, a.externalId ?? null, a.status, `${a.renderId}-1`, a.costUsd, a.costUsd, JSON.stringify(a.request), a.error ?? null, at, at, finished),
    d1
      .prepare("UPDATE renders SET status = ?, r2_key = COALESCE(?, r2_key), error = ?, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ? AND status NOT IN ('succeeded', 'cancelled')")
      .bind(renderStatus, a.r2Key ?? null, a.error ?? null, at, finished, a.renderId, a.userId),
  ]);
}

/** The assembly's Lambda handle, if this render already started one. */
export async function startedAssembly(d1: D1Database, renderId: string, userId: string): Promise<{ externalId: string; request: string } | null> {
  const row = await d1
    .prepare("SELECT external_id, request FROM render_jobs WHERE render_id = ? AND user_id = ? AND attempt = 1 AND external_id IS NOT NULL")
    .bind(renderId, userId)
    .first<{ external_id: string; request: string }>();
  return row ? { externalId: row.external_id, request: row.request } : null;
}
