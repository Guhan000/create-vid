import { buildLlmsTxt } from "@/lib/seo/llms";

// /llms.txt - the site map for AI assistants (https://llmstxt.org). Built at
// deploy time from the content registries; see lib/seo/llms.ts.
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(buildLlmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
