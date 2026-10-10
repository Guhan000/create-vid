import { INTERESTS_MAX, INTERESTS_MIN, LOOKS, PACES, type LookId, type PaceId } from "@/lib/content/channel-ideas";
import { ChannelIdeasError, generateChannelIdeas } from "@/lib/tools/channel-ideas-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/faceless-channel-ideas (allowlisted in
// lib/supabase/middleware.ts with the other /api/tools/ routes). No sign-in,
// so every call is rate limited per visitor and capped per day across all
// visitors before it reaches OpenAI. Each run writes three full concepts, so
// the global cap is lower than the script tool's.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_CHANNEL_IDEAS_DAILY_CAP) || 1000,
};

const LOOK_IDS = new Set<string>(LOOKS.map((l) => l.id));
const PACE_IDS = new Set<string>(PACES.map((p) => p.id));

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
  const interests = typeof rec.interests === "string" ? rec.interests.replace(/\s+/g, " ").trim() : "";
  const look = typeof rec.look === "string" && LOOK_IDS.has(rec.look) ? (rec.look as LookId) : "any";
  const pace = typeof rec.pace === "string" && PACE_IDS.has(rec.pace) ? (rec.pace as PaceId) : "daily";

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (interests.length < INTERESTS_MIN) {
    return error("Add what you're into first, a few words is enough.", 400);
  }
  if (interests.length > INTERESTS_MAX) {
    return error(`Keep it under ${INTERESTS_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("channel-ideas", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/channel-ideas] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free runs for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  try {
    const result = await generateChannelIdeas({ interests, look, pace });
    return NextResponse.json({ result, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ChannelIdeasError && e.message === "unsafe") {
      return error("We can't suggest channels for that. Try different interests.", 422);
    }
    console.error("[tools/channel-ideas] generation failed", e);
    return error("Couldn't come up with ideas this time. Try again.", 502);
  }
}
