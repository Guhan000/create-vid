/**
 * What the runner remembers per job, and the per-provider gate. Interfaces
 * plus in-memory versions (tests, local dev); the engine Worker (A2) backs
 * them with D1 (render_jobs) and a Durable Object.
 */
import type { ProviderId } from "./types";

export type AttemptStatus =
  /** Written before the submit call: if it stays, the submit was interrupted. */
  | "submitting"
  | "running"
  | "succeeded"
  | "failed"
  | "refused"
  /** May have started and billed; never re-sent. */
  | "ambiguous"
  | "cancelled"
  /** Provider said busy; nothing started, and the provider may be tried again. */
  | "skipped";

export type JobAttempt = {
  jobKey: string;
  attempt: number;
  provider: ProviderId;
  routeModelId: string;
  status: AttemptStatus;
  externalId: string | null;
  idempotencyKey: string;
  gateHeld: boolean;
  costUsd: number;
  error: string | null;
  startedAt: string;
  updatedAt: string;
  finishedAt: string | null;
};

export interface JobStore {
  /** Attempts for one job, oldest first. */
  attempts(jobKey: string): Promise<JobAttempt[]>;
  /** Insert or replace by (jobKey, attempt). */
  save(attempt: JobAttempt): Promise<void>;
}

export function memoryJobStore(): JobStore & { all(): JobAttempt[] } {
  const rows = new Map<string, JobAttempt>();
  return {
    async attempts(jobKey) {
      return [...rows.values()].filter((a) => a.jobKey === jobKey).sort((a, b) => a.attempt - b.attempt).map((a) => ({ ...a }));
    },
    async save(attempt) {
      rows.set(`${attempt.jobKey}#${attempt.attempt}`, { ...attempt });
    },
    all() {
      return [...rows.values()].map((a) => ({ ...a }));
    },
  };
}

/**
 * Jobs in flight per provider (Loopling allows 10 per account; we keep 8 so
 * the owner can still use its Playground). Holder = job key, so acquire and
 * release are idempotent.
 */
export interface Gate {
  acquire(provider: ProviderId, holder: string): Promise<boolean>;
  release(provider: ProviderId, holder: string): Promise<void>;
}

export const DEFAULT_PROVIDER_LIMITS: Record<ProviderId, number> = {
  loopling: 8,
  atlas: 20,
  replicate: 20,
  mock: 1000,
};

export function memoryGate(limits: Partial<Record<ProviderId, number>> = DEFAULT_PROVIDER_LIMITS): Gate & {
  inFlight(provider: ProviderId): number;
} {
  const held = new Map<ProviderId, Set<string>>();
  const set = (p: ProviderId) => {
    if (!held.has(p)) held.set(p, new Set());
    return held.get(p)!;
  };
  return {
    async acquire(provider, holder) {
      const s = set(provider);
      if (s.has(holder)) return true;
      const limit = limits[provider] ?? Infinity;
      if (s.size >= limit) return false;
      s.add(holder);
      return true;
    },
    async release(provider, holder) {
      set(provider).delete(holder);
    },
    inFlight(provider) {
      return set(provider).size;
    },
  };
}
