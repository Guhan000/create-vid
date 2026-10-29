import { buildLlmsFullTxt } from "@/lib/seo/llms";

// /llms-full.txt - every live page with its summary, key facts and FAQs, for
// AI assistants. Built at deploy time; see lib/seo/llms.ts.
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(buildLlmsFullTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
