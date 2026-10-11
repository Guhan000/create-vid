import { TITLE_HOOK_MAX, TITLE_NICHES, TITLE_TOPIC_MAX, TITLE_TOPIC_MIN, type TitleNicheId } from "@/lib/content/titles";
import { TitleGenerationError, generateTitles } from "@/lib/tools/title-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/youtube-shorts-title-generator (allowlisted in
// lib/supabase/middleware.ts). No sign-in, so every call is rate limited per
// visitor and capped per day across all visitors before it reaches OpenAI.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_TITLES_DAILY_CAP) || 2000,
};

const NICHE_IDS = new Set<string>(TITLE_NICHES.map((n) => n.id));

function error(message: string, status: number, headers?: HeadersInit): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/** Browsers always send Origin on a cross-site POST; reject other sites calling us. */
function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

function retryText(seconds: number): string {
  if (seconds >= 3600) return `in about ${Math.ceil(seconds / 3600)} hours`;
  if (seconds >= 60) return `in about ${Math.ceil(seconds / 60)} minutes`;
  return "in a minute";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!sameOrigin(request)) {
    return error("Forbidden", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("Invalid JSON body", 400);
  }
  const rec = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const topic = typeof rec.topic === "string" ? rec.topic.replace(/\s+/g, " ").trim() : "";
  const hook = typeof rec.hook === "string" ? rec.hook.replace(/\s+/g, " ").trim() : "";
  const niche = typeof rec.niche === "string" && NICHE_IDS.has(rec.niche) ? (rec.niche as TitleNicheId) : "general";

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (topic.length < TITLE_TOPIC_MIN) {
    return error("Add a topic first, a few words is enough.", 400);
  }
  if (topic.length > TITLE_TOPIC_MAX) {
    return error(`Keep the topic under ${TITLE_TOPIC_MAX} characters.`, 400);
  }
  if (hook.length > TITLE_HOOK_MAX) {
    return error(`Keep the first line under ${TITLE_HOOK_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("titles", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/titles] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free generations for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  try {
    const titles = await generateTitles({ topic, hook, niche });
    return NextResponse.json({ titles, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof TitleGenerationError && e.message === "unsafe") {
      return error("We can't write titles for that topic. Try a different one.", 422);
    }
    console.error("[tools/titles] generation failed", e);
    return error("Couldn't write titles this time. Try again.", 502);
  }
}
