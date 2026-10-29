// PostHog reverse proxy. The browser sends analytics to /ingest on our own
// domain, so ad blockers that block PostHog's hosts don't drop the events. It
// runs in the app Worker before Next (workers/app.mjs): no middleware, no Next
// routing, and no trailing-slash redirect (PostHog's endpoints end in "/").
// Hosts match NEXT_PUBLIC_POSTHOG_HOST (PostHog US cloud).

export const POSTHOG_PROXY_PATH = "/ingest";

const API_HOST = "us.i.posthog.com";
const ASSET_HOST = "us-assets.i.posthog.com";

export function isPostHogProxyPath(pathname: string): boolean {
  return pathname === POSTHOG_PROXY_PATH || pathname.startsWith(`${POSTHOG_PROXY_PATH}/`);
}

export async function proxyPostHog(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.slice(POSTHOG_PROXY_PATH.length) || "/";
  // Scripts (recorder, web vitals) and remote config come from the asset host.
  const host = path.startsWith("/static/") || path.startsWith("/array/") ? ASSET_HOST : API_HOST;

  const headers = new Headers(request.headers);
  // Our session cookies must never reach PostHog.
  headers.delete("cookie");
  headers.delete("host");
  // Keeps PostHog's GeoIP on the visitor, not on Cloudflare.
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) headers.set("x-forwarded-for", ip);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  try {
    return await fetch(`https://${host}${path}${url.search}`, {
      method: request.method,
      headers,
      body: hasBody ? request.body : null,
      redirect: "manual",
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
