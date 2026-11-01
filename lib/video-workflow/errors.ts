/**
 * Typed workflow-step failures. The executor route checks these before its
 * legacy message matching, so providers can say exactly whether a retry can
 * help instead of relying on substrings in error text.
 */
export type StepErrorKind = "permanent" | "retriable";

export class WorkflowStepError extends Error {
  readonly stepErrorKind: StepErrorKind;
  readonly provider?: string;
  readonly status?: number;
  readonly retryAfterSeconds?: number;

  constructor(
    kind: StepErrorKind,
    message: string,
    options: {
      cause?: unknown;
      provider?: string;
      status?: number;
      retryAfterSeconds?: number;
    } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = kind === "permanent" ? "PermanentStepError" : "RetriableStepError";
    this.stepErrorKind = kind;
    this.provider = options.provider;
    this.status = options.status;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export function permanentStepError(
  message: string,
  options?: ConstructorParameters<typeof WorkflowStepError>[2],
): WorkflowStepError {
  return new WorkflowStepError("permanent", message, options);
}

export function retriableStepError(
  message: string,
  options?: ConstructorParameters<typeof WorkflowStepError>[2],
): WorkflowStepError {
  return new WorkflowStepError("retriable", message, options);
}

/** Duck-typed so the check survives separate bundles of this module. */
export function stepErrorKind(error: unknown): StepErrorKind | null {
  if (!error || typeof error !== "object") return null;
  const kind = (error as { stepErrorKind?: unknown }).stepErrorKind;
  return kind === "permanent" || kind === "retriable" ? kind : null;
}

/** Client errors a retry with the same input cannot fix. 408/409/425/429 stay retriable. */
export function isPermanentHttpStatus(status: number): boolean {
  return [400, 401, 402, 403, 404, 405, 410, 413, 415, 422].includes(status);
}

export function retryAfterSeconds(headers: Headers): number | undefined {
  const raw = headers.get("retry-after");
  if (!raw) return undefined;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(raw);
  return Number.isFinite(date) ? Math.max(0, (date - Date.now()) / 1000) : undefined;
}

/** Wrap a failed provider HTTP response with the right retry classification. */
export function providerHttpError(params: {
  provider: string;
  message: string;
  status: number;
  headers?: Headers;
}): WorkflowStepError {
  return new WorkflowStepError(
    isPermanentHttpStatus(params.status) ? "permanent" : "retriable",
    params.message,
    {
      provider: params.provider,
      status: params.status,
      retryAfterSeconds: params.headers ? retryAfterSeconds(params.headers) : undefined,
    },
  );
}

/** Provider safety filters return the same verdict for the same prompt. */
export function isContentModerationMessage(message: string): boolean {
  return /\bnsfw\b|flagged as sensitive|\bE005\b|content moderation|safety (?:filter|checker|system)|moderat(?:ed|ion) (?:block|reject)|inappropriate content/i.test(message);
}

/**
 * Abort a transfer only when it STALLS (no bytes for `idleMs`), with a hard
 * cap. A slow but moving download (a home uplink in local dev) finishes; a
 * stuck one fails fast. Call `touch()` on every chunk; `dispose()` when done.
 */
export function stallSignal(params: { idleMs: number; maxMs: number; label: string }): {
  signal: AbortSignal;
  touch: () => void;
  dispose: () => void;
} {
  const controller = new AbortController();
  const fail = (reason: string) => {
    if (!controller.signal.aborted) controller.abort(retriableStepError(`${params.label} ${reason}`));
  };
  const cap = setTimeout(() => fail(`did not finish within ${Math.round(params.maxMs / 1000)}s.`), params.maxMs);
  let idle = setTimeout(() => fail(`stalled (no data for ${Math.round(params.idleMs / 1000)}s).`), params.idleMs);
  return {
    signal: controller.signal,
    touch: () => {
      clearTimeout(idle);
      idle = setTimeout(() => fail(`stalled (no data for ${Math.round(params.idleMs / 1000)}s).`), params.idleMs);
    },
    dispose: () => {
      clearTimeout(cap);
      clearTimeout(idle);
    },
  };
}

/** Fetch with a hard deadline; combines with an optional caller signal. */
export function timeoutSignal(ms: number, signal?: AbortSignal): AbortSignal {
  const deadline = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, deadline]) : deadline;
}
