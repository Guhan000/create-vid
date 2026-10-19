import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Cloudflare Workflow steps time out at 10 minutes. The executor route runs
 * each action under a deadline well inside that window; long provider waits
 * check it and hand back a "pending" result so the workflow can sleep and
 * resume the same recorded job in a fresh step. Callers outside the executor
 * (Inngest, scripts, tests) have no deadline and wait as before.
 */
// One store per process even if bundling duplicates this module, so the
// route that sets the deadline and the pollers that read it always agree.
const STORE_KEY = Symbol.for("creatvid.workflowStepDeadline");
const globalStores = globalThis as typeof globalThis & {
  [STORE_KEY]?: AsyncLocalStorage<{ deadline: number }>;
};
const deadlineStore = (globalStores[STORE_KEY] ??= new AsyncLocalStorage<{ deadline: number }>());

export function runWithStepDeadline<T>(deadline: number, fn: () => Promise<T>): Promise<T> {
  return deadlineStore.run({ deadline }, fn);
}

/** Milliseconds left in the current executor call, or null when unbounded. */
export function stepTimeRemainingMs(): number | null {
  const current = deadlineStore.getStore();
  return current ? current.deadline - Date.now() : null;
}

export class StepPendingError extends Error {
  readonly stepPending = true;

  constructor(message: string) {
    super(message);
    this.name = "StepPendingError";
  }
}

export function isStepPending(error: unknown): error is StepPendingError {
  return Boolean(error && typeof error === "object" && (error as { stepPending?: unknown }).stepPending === true);
}

/** Throw "pending" when less than `reserveMs` of the executor deadline is left. */
export function pauseIfStepDeadlineNear(label: string, reserveMs = 0): void {
  const remaining = stepTimeRemainingMs();
  if (remaining !== null && remaining <= reserveMs) {
    throw new StepPendingError(`${label} is still running; resuming in a new workflow step.`);
  }
}

/** Marker the executor returns instead of data while a job is still running. */
export type PendingStepResult = { __workflowPending: true; message: string };

export function pendingStepResult(message: string): PendingStepResult {
  return { __workflowPending: true, message };
}

export function isPendingStepResult(value: unknown): value is PendingStepResult {
  return Boolean(value && typeof value === "object" &&
    (value as { __workflowPending?: unknown }).__workflowPending === true);
}
