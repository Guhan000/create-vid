import { handleExecutorRequest } from "../lib/video-workflow/executor";

/**
 * Video workflow step executor, deployed apart from the Next.js app so its
 * isolates carry only this ~5 MB bundle instead of the full OpenNext server.
 * Sharing the site's 128 MB isolates made steps fail with Cloudflare 1102.
 * Reachable only through the workflow's service binding (no public route);
 * the bearer secret is still checked by handleExecutorRequest.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname !== "/step") {
      return new Response("Not found", { status: 404 });
    }
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
    }
    return handleExecutorRequest(request);
  },
} satisfies ExportedHandler;
