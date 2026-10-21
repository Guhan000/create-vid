import { IDEA_AUDIENCE_MAX, IDEA_NICHES, IDEA_TOPIC_MAX, IDEA_TOPIC_MIN, type IdeaNicheId } from "@/lib/content/video-ideas";
import { IdeaGenerationError, generateIdeas } from "@/lib/tools/video-ideas-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/video-ideas-generator (allowlisted in
// lib/supabase/middleware.ts). No sign-in, so every call is rate limited per
// visitor and capped per day across all visitors before it reaches OpenAI.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_VIDEO_IDEAS_DAILY_CAP) || 1000,
};

const NICHE_IDS = new Set<string>(IDEA_NICHES.map((n) => n.id));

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
  const audience = typeof rec.audience === "string" ? rec.audience.replace(/\s+/g, " ").trim() : "";
  const niche = typeof rec.niche === "string" && NICHE_IDS.has(rec.niche) ? (rec.niche as IdeaNicheId) : "general";

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (topic.length < IDEA_TOPIC_MIN) {
    return error("Add your niche first, a few words is enough.", 400);
  }
  if (topic.length > IDEA_TOPIC_MAX) {
    return error(`Keep the niche under ${IDEA_TOPIC_MAX} characters.`, 400);
  }
  if (audience.length > IDEA_AUDIENCE_MAX) {
    return error(`Keep the audience under ${IDEA_AUDIENCE_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("video-ideas", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/video-ideas] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free generations for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  try {
    const ideas = await generateIdeas({ topic, audience, niche });
    return NextResponse.json({ ideas, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof IdeaGenerationError && e.message === "unsafe") {
      return error("We can't suggest ideas for that niche. Try a different one.", 422);
    }
    console.error("[tools/video-ideas] generation failed", e);
    return error("Couldn't write ideas this time. Try again.", 502);
  }
}
