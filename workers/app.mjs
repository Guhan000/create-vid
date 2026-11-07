// Entry for the main app Worker (wrangler.jsonc "main"). It answers the
// PostHog proxy itself and hands every other request to the OpenNext Worker
// unchanged. Plain JS so `tsc` doesn't follow the import into the generated
// .open-next bundle; build with `opennextjs-cloudflare build` first.
import { isPostHogProxyPath, proxyPostHog } from "./posthog-proxy.ts";
import { withPageCache } from "./page-cache.ts";
import nextWorker from "../.open-next/worker.js";

// Same Durable Object exports as the OpenNext Worker.
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "../.open-next/worker.js";

const appWorker = {
  async fetch(request, env, ctx) {
    if (isPostHogProxyPath(new URL(request.url).pathname)) {
      return proxyPostHog(request);
    }
    // Prerendered public pages are kept in the edge cache (workers/page-cache.ts).
    return withPageCache(request, env, ctx, () => nextWorker.fetch(request, env, ctx));
  },
};

export default appWorker;
