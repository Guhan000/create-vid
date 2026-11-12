// Edge cache for prerendered public pages (landing, modes, blog, tools...).
//
// OpenNext already serves these without rendering (cache interception), but
// every request still reads the page's cache entry from Workers static asset
// storage, which took 1-2.5s per page view in production while the Worker
// itself answered in ~0.3s. This keeps a copy of the finished HTML in the
// colo's Cache API, so repeat visits and crawlers skip that read.
//
// Only documents are stored: GET, no RSC/router headers, status 200, and
// marked x-nextjs-prerender by Next (so dashboard and other dynamic pages
// are never cached). The key includes the deployed version, so a deploy
// never serves HTML that points at the previous build's JS chunks.

type VersionMetadata = { id: string };
type Env = { CF_VERSION_METADATA?: VersionMetadata };

/** Edge lifetime of a stored page. Content only changes on deploy, and the version key handles that. */
const EDGE_TTL_SECONDS = 86_400;

const SKIP_PREFIXES = ["/api/", "/dashboard", "/auth/", "/_next/", "/cdn-cgi/", "/ingest"];

/** A plain page load, not a Next client navigation, prefetch or server action. */
export function isCacheablePageRequest(request: Request): boolean {
  if (request.method !== "GET") return false;
  const h = request.headers;
  if (h.has("rsc") || h.has("next-router-prefetch") || h.has("next-router-state-tree") || h.has("next-action")) return false;
  const url = new URL(request.url);
  if (url.searchParams.has("_rsc")) return false;
  return !SKIP_PREFIXES.some((p) => url.pathname === p.replace(/\/$/, "") || url.pathname.startsWith(p));
}

/**
 * Cache key: path plus deploy version. The query string is dropped because a
 * prerendered page is the same HTML for every query (?utm_*, ?topic=...);
 * tools read their prefill in the browser.
 */
function cacheKey(request: Request, env: Env): Request | null {
  const version = env.CF_VERSION_METADATA?.id;
  if (!version) return null;
  const url = new URL(request.url);
  return new Request(`${url.origin}${url.pathname}?__v=${version}`, { method: "GET" });
}

function isStorable(response: Response): boolean {
  return (
    response.status === 200 &&
    response.headers.get("x-nextjs-prerender") === "1" &&
    (response.headers.get("content-type") ?? "").startsWith("text/html") &&
    !response.headers.has("set-cookie")
  );
}

/** Requests this isolate has handled; the first one paid the Worker's cold start. */
let isolateRequests = 0;

/**
 * Speed measurement only: the browser exposes Server-Timing on the page's
 * navigation entry (x-edge-cache is not readable from JS), so the
 * page_load_timing event can split slow first bytes into cache miss vs cold start.
 */
function serverTiming(edge: "HIT" | "MISS", cold: boolean): string {
  return `edge;desc="${edge}", isolate;desc="${cold ? "cold" : "warm"}"`;
}

export async function withPageCache(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  next: () => Promise<Response>,
): Promise<Response> {
  const key = isCacheablePageRequest(request) ? cacheKey(request, env) : null;
  const cold = isolateRequests++ === 0;
  if (!key) return next();

  const cache = (caches as unknown as { default: Cache }).default;
  const hit = await cache.match(key);
  if (hit) {
    const res = new Response(hit.body, hit);
    res.headers.set("x-edge-cache", "HIT");
    res.headers.append("server-timing", serverTiming("HIT", cold));
    return res;
  }

  const response = await next();
  if (!isStorable(response)) return response;

  // Store a copy with an edge-only lifetime; the visitor gets Next's own headers.
  const stored = new Response(response.clone().body, response);
  stored.headers.set("cache-control", `public, max-age=${EDGE_TTL_SECONDS}`);
  ctx.waitUntil(cache.put(key, stored));

  const res = new Response(response.body, response);
  res.headers.set("x-edge-cache", "MISS");
  res.headers.append("server-timing", serverTiming("MISS", cold));
  return res;
}
