/**
 * Runs one media job (a beat clip, a cast sheet, a frame) across providers.
 * Step-shaped: the engine Workflow calls `advanceJob` once per step and
 * sleeps between calls, so nothing here waits. Every call re-reads the job's
 * attempts from the store, so a retried or replayed step is safe.
 *
 * Rules (docs/studio/r1a-engine-plan.md §4, provider-apis.md §5):
 * - The attempt is saved as "submitting" BEFORE the submit call. If it is
 *   still "submitting" next time, the submit was interrupted: re-sent with the
 *   same key only where the provider is idempotent (Loopling), otherwise
 *   marked "ambiguous" and never re-sent (Atlas, Replicate could bill twice).
 * - A provider is tried at most once per job ("skipped" busy turns aside).
 * - Fallback only when nothing can still bill: not accepted, or a finished
 *   failure. A refusal falls back only from a provider whose own rules are
 *   stricter than the model's (Loopling); an Atlas refusal (1039) is final.
 * - A running job past its deadline is cancelled where possible before a
 *   fallback; Atlas can't cancel, so it keeps waiting (its output lives 14 days).
 * - Sensitive requests (real people, franchise characters) skip providers
 *   whose terms forbid them.
 */
import { generationAspect, jobCostUsd, routeModelId, routesFor, validateRequest, VIDEO_MODELS, IMAGE_MODELS } from "./catalog";
import type { CopyOutput } from "./copy";
import type { Gate, JobAttempt, JobStore } from "./jobs";
import type { Aspect, MediaRequest, ProviderAdapter, ProviderId, Route } from "./types";

export type RunnerDeps = {
  adapters: Partial<Record<ProviderId, ProviderAdapter>>;
  store: JobStore;
  gate: Gate;
  copy: CopyOutput;
  /** PROVIDER_MODE=mock: every model runs on the mock adapter ($0). */
  mock?: boolean;
  now?: () => Date;
};

export type JobSpec = {
  /** Stable id (the beat's render id). */
  key: string;
  request: MediaRequest;
  /** Where the output goes in R2. */
  outputKey: string;
};

export type JobProgress =
  | { state: "running"; provider: ProviderId; progress?: number; cannotCancel?: boolean }
  /** Every eligible provider is at its in-flight limit: try again later. */
  | { state: "waiting"; retryAfterS: number }
  | {
      state: "succeeded";
      provider: ProviderId;
      routeModelId: string;
      outputKey: string;
      costUsd: number;
      /** The shape actually generated; Remotion crops to the wanted shape. */
      generatedAspect: Aspect;
    }
  | { state: "refused"; provider: ProviderId; message: string }
  | { state: "failed"; message: string; ambiguous?: boolean };

const iso = (deps: RunnerDeps) => (deps.now?.() ?? new Date()).toISOString();

function jobRoutes(deps: RunnerDeps, request: MediaRequest): Route[] {
  const routes = routesFor(request);
  if (!deps.mock) return routes;
  const model = request.kind === "image" ? IMAGE_MODELS[request.model] : VIDEO_MODELS[request.model];
  const primary = routes.find((r) => r.provider === model.estimateProvider) ?? routes[0];
  return primary ? [{ ...primary, provider: "mock" }] : [];
}

function routeFor(deps: RunnerDeps, request: MediaRequest, provider: ProviderId): Route | undefined {
  return jobRoutes(deps, request).find((r) => r.provider === provider);
}

function generated(request: MediaRequest): Aspect {
  return request.kind === "image" ? request.aspect : generationAspect(VIDEO_MODELS[request.model].aspects, request.aspect);
}

async function finish(deps: RunnerDeps, attempt: JobAttempt, patch: Partial<JobAttempt>): Promise<JobAttempt> {
  if (attempt.gateHeld) await deps.gate.release(attempt.provider, attempt.jobKey);
  const done = { ...attempt, ...patch, gateHeld: false, updatedAt: iso(deps), finishedAt: iso(deps) };
  await deps.store.save(done);
  return done;
}

/** The job's outcome once no provider is left to try. */
function exhausted(attempts: JobAttempt[], routesExist: boolean): JobProgress {
  const last = [...attempts].reverse().find((a) => a.status !== "skipped");
  if (!last) {
    return { state: "failed", message: routesExist ? "No provider is set up for this model." : "No route fits this request." };
  }
  if (last.status === "refused") return { state: "refused", provider: last.provider, message: last.error ?? "Refused by the provider." };
  if (last.status === "ambiguous") return { state: "failed", message: last.error ?? "Submit outcome unknown.", ambiguous: true };
  return { state: "failed", message: last.error ?? "Generation failed." };
}

async function submitNext(deps: RunnerDeps, spec: JobSpec, attempts: JobAttempt[]): Promise<JobProgress> {
  const tried = new Set(attempts.filter((a) => a.status !== "skipped").map((a) => a.provider));
  const all = jobRoutes(deps, spec.request);
  const routes = all.filter((r) => {
    const adapter = deps.adapters[r.provider];
    return adapter && !tried.has(r.provider) && (!spec.request.sensitive || adapter.allowsSensitive);
  });
  let busyFor: number | null = null;
  for (const route of routes) {
    const adapter = deps.adapters[route.provider]!;
    if (!(await deps.gate.acquire(route.provider, spec.key))) {
      busyFor = Math.max(busyFor ?? 0, 15);
      continue;
    }
    const n = (attempts.at(-1)?.attempt ?? 0) + 1;
    const attempt: JobAttempt = {
      jobKey: spec.key,
      attempt: n,
      provider: route.provider,
      routeModelId: routeModelId(route, spec.request),
      status: "submitting",
      externalId: null,
      idempotencyKey: `${spec.key}-${n}`,
      gateHeld: true,
      costUsd: 0,
      error: null,
      startedAt: iso(deps),
      updatedAt: iso(deps),
      finishedAt: null,
    };
    await deps.store.save(attempt);
    const step = await submitAttempt(deps, spec, route, adapter, attempt);
    attempts.push(step.attempt);
    if ("stop" in step) return step.stop;
    if (step.busyForS !== undefined) busyFor = Math.max(busyFor ?? 0, step.busyForS);
  }
  if (busyFor !== null) return { state: "waiting", retryAfterS: busyFor };
  return exhausted(attempts, all.length > 0);
}

type SubmitStep =
  | { attempt: JobAttempt; stop: JobProgress }
  /** Go on to the next route; the attempt is saved as failed/refused/skipped. */
  | { attempt: JobAttempt; busyForS?: number };

/** Sends one submit for an attempt already saved as "submitting". */
async function submitAttempt(
  deps: RunnerDeps,
  spec: JobSpec,
  route: Route,
  adapter: ProviderAdapter,
  attempt: JobAttempt,
): Promise<SubmitStep> {
  const result = await adapter.submit(route, spec.request, { idempotencyKey: attempt.idempotencyKey });
  if (result.kind === "accepted") {
    const running = { ...attempt, status: "running" as const, externalId: result.externalId, updatedAt: iso(deps) };
    await deps.store.save(running);
    return { attempt: running, stop: { state: "running", provider: route.provider } };
  }
  if (result.kind === "ambiguous") {
    // Idempotent: leave it "submitting"; the next step re-sends the same key.
    if (adapter.idempotent) return { attempt, stop: { state: "running", provider: route.provider } };
    const done = await finish(deps, attempt, { status: "ambiguous", error: `${result.message} Not re-sent: the provider may already be running it.` });
    return { attempt: done, stop: { state: "failed", message: done.error!, ambiguous: true } };
  }
  if (result.reason === "busy") {
    return { attempt: await finish(deps, attempt, { status: "skipped", error: result.message }), busyForS: result.retryAfterS ?? 15 };
  }
  if (result.reason === "refused") {
    const done = await finish(deps, attempt, { status: "refused", error: result.message });
    return adapter.refusalFallback ? { attempt: done } : { attempt: done, stop: { state: "refused", provider: route.provider, message: result.message } };
  }
  return { attempt: await finish(deps, attempt, { status: "failed", error: `${result.reason}: ${result.message}` }) };
}

async function check(deps: RunnerDeps, spec: JobSpec, cur: JobAttempt): Promise<JobProgress> {
  const adapter = deps.adapters[cur.provider];
  const route = routeFor(deps, spec.request, cur.provider);
  if (!adapter || !route || !cur.externalId) {
    await finish(deps, cur, { status: "failed", error: `Provider ${cur.provider} is no longer set up.` });
    return { state: "failed", message: `Provider ${cur.provider} is no longer set up.` };
  }
  const st = await adapter.status(route, spec.request, cur.externalId);
  if (st.kind === "running") return { state: "running", provider: cur.provider, ...(st.progress !== undefined ? { progress: st.progress } : {}) };
  if (st.kind === "succeeded") {
    const contentType = spec.request.kind === "image" ? "image/png" : "video/mp4";
    try {
      await deps.copy({ url: st.url, key: spec.outputKey, contentType });
    } catch (err) {
      // Signed links expire (Loopling: 15 min): ask for a fresh one once.
      const fresh = adapter.freshUrl ? await adapter.freshUrl(cur.externalId) : null;
      if (!fresh) throw err;
      await deps.copy({ url: fresh, key: spec.outputKey, contentType });
    }
    const done = await finish(deps, cur, { status: "succeeded", costUsd: route.provider === "mock" ? 0 : jobCostUsd(route, spec.request, st.billedSeconds) });
    return succeeded(spec, done);
  }
  if (st.reason === "refused") {
    await finish(deps, cur, { status: "refused", error: st.message });
    if (!adapter.refusalFallback) return { state: "refused", provider: cur.provider, message: st.message };
    return submitNext(deps, spec, await deps.store.attempts(spec.key));
  }
  await finish(deps, cur, { status: "failed", error: st.message });
  return submitNext(deps, spec, await deps.store.attempts(spec.key));
}

function succeeded(spec: JobSpec, a: JobAttempt): JobProgress {
  return {
    state: "succeeded",
    provider: a.provider,
    routeModelId: a.routeModelId,
    outputKey: spec.outputKey,
    costUsd: a.costUsd,
    generatedAspect: generated(spec.request),
  };
}

/** One step of a job: start it, check it, or report how it ended. */
export async function advanceJob(deps: RunnerDeps, spec: JobSpec): Promise<JobProgress> {
  validateRequest(spec.request);
  const attempts = await deps.store.attempts(spec.key);
  const cur = [...attempts].reverse().find((a) => a.status !== "skipped");
  if (!cur) return submitNext(deps, spec, attempts);
  switch (cur.status) {
    case "succeeded":
      return succeeded(spec, cur);
    case "running":
      return check(deps, spec, cur);
    case "submitting": {
      const adapter = deps.adapters[cur.provider];
      const route = routeFor(deps, spec.request, cur.provider);
      if (adapter?.idempotent && route) {
        const step = await submitAttempt(deps, spec, route, adapter, cur);
        return "stop" in step ? step.stop : submitNext(deps, spec, await deps.store.attempts(spec.key));
      }
      const done = await finish(deps, cur, {
        status: "ambiguous",
        error: "The submit was interrupted and this provider can't safely take it twice, so it was not re-sent.",
      });
      return { state: "failed", message: done.error!, ambiguous: true };
    }
    case "refused": {
      const adapter = deps.adapters[cur.provider];
      if (!adapter?.refusalFallback) return { state: "refused", provider: cur.provider, message: cur.error ?? "Refused by the provider." };
      return submitNext(deps, spec, attempts);
    }
    case "ambiguous":
      return { state: "failed", message: cur.error ?? "Submit outcome unknown.", ambiguous: true };
    case "failed":
    case "cancelled":
    case "skipped":
      return submitNext(deps, spec, attempts);
  }
}

/**
 * The engine's per-job deadline passed. Cancel and fall back where the
 * provider can cancel; otherwise keep waiting, because a fallback could
 * bill twice.
 */
export async function overdueJob(deps: RunnerDeps, spec: JobSpec): Promise<JobProgress> {
  const attempts = await deps.store.attempts(spec.key);
  const cur = [...attempts].reverse().find((a) => a.status !== "skipped");
  if (!cur || cur.status !== "running" || !cur.externalId) return advanceJob(deps, spec);
  const adapter = deps.adapters[cur.provider];
  if (!adapter?.canCancel || !adapter.cancel) return { state: "running", provider: cur.provider, cannotCancel: true };
  if (!(await adapter.cancel(cur.externalId))) return { state: "running", provider: cur.provider, cannotCancel: true };
  await finish(deps, cur, { status: "cancelled", error: "Cancelled after the deadline." });
  return submitNext(deps, spec, await deps.store.attempts(spec.key));
}

/** Give up on a job for good (engine hard cap). Its provider job may still bill. */
export async function abandonJob(deps: RunnerDeps, spec: JobSpec, reason: string): Promise<JobProgress> {
  const attempts = await deps.store.attempts(spec.key);
  const cur = [...attempts].reverse().find((a) => a.status !== "skipped");
  if (cur && (cur.status === "running" || cur.status === "submitting")) {
    await finish(deps, cur, { status: "failed", error: reason });
  }
  return { state: "failed", message: reason };
}
