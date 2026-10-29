type CloudflareRequestContext = {
  ctx?: { waitUntil?: (promise: Promise<unknown>) => void };
  cf?: { colo?: unknown; country?: unknown };
};

/**
 * The current request's Cloudflare context on the OpenNext Worker, which
 * exposes it under this symbol. Undefined elsewhere (the video executor
 * Worker, `next dev`, tests, scripts).
 */
export function cloudflareRequestContext(): CloudflareRequestContext | undefined {
  try {
    return (globalThis as Record<symbol, CloudflareRequestContext | undefined>)[
      Symbol.for("__cloudflare-context__")
    ];
  } catch {
    return undefined;
  }
}

/** Keeps a background send alive after the response; elsewhere it just runs. */
export function keepAlive(promise: Promise<unknown>): void {
  try {
    cloudflareRequestContext()?.ctx?.waitUntil?.(promise);
  } catch {
    // Outside a request: nothing to keep alive.
  }
}
