import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Public pages (landing, mode pages, blog, tools, /videos) are prerendered at
// build. `opennextjs-cloudflare deploy` (npm run deploy) copies them into
// Workers static assets, and cache interception serves them from there
// without running the Next server. Read-only: no ISR or revalidation, so
// content changes ship with the next deploy. Dashboard and API routes are
// dynamic and never touch this cache.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
