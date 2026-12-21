import { handleExecutorRequest } from "../lib/video-workflow/executor";
import { setCloudflareEnv } from "../lib/db/d1/binding";
import type { DbWorkerBindings } from "../lib/db/worker";

/**
 * Video workflow step executor, deployed apart from the Next.js app so its
 * isolates carry only this ~5 MB bundle instead of the full OpenNext server.
 * Sharing the site's 128 MB isolates made steps fail with Cloudflare 1102.
 * Reachable only through the workflow's service binding (no public route);
 * the bearer secret is still checked by handleExecutorRequest.
 */
export default {
  async fetch(request: Request, env: DbWorkerBindings): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname !== "/step") {
      return new Response("Not found", { status: 404 });
    }
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
    }
    // DB_BACKEND=d1 (a wrangler var, read through process.env by lib/db/backend.ts): the shared
    // lib code finds the D1 binding here. Without a binding, nothing changes.
    if (env?.DB) setCloudflareEnv(env);
    return handleExecutorRequest(request);
  },
} satisfies ExportedHandler<DbWorkerBindings>;
