import { WYR_TOPIC_MAX, WYR_TOPIC_MIN, WYR_VIBES, type WyrVibeId } from "@/lib/content/would-you-rather";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { WyrGenerationError, generateWouldYouRather } from "@/lib/tools/would-you-rather-generator";
import { NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/would-you-rather-generator (allowlisted in
// lib/supabase/middleware.ts). No sign-in, so every call is rate limited per
// visitor and capped per day across all visitors before it reaches OpenAI.
// The tool's Shuffle runs in the browser and never calls this.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_WOULD_YOU_RATHER_DAILY_CAP) || 2000,
};

const VIBE_IDS = new Set<string>(WYR_VIBES.map((v) => v.id));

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
  const vibe = typeof rec.vibe === "string" && VIBE_IDS.has(rec.vibe) ? (rec.vibe as WyrVibeId) : "funny";

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (topic.length < WYR_TOPIC_MIN) {
    return error("Type a topic first, one or two words is enough.", 400);
  }
  if (topic.length > WYR_TOPIC_MAX) {
    return error(`Keep the topic under ${WYR_TOPIC_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("would-you-rather", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/would-you-rather] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute, or use Shuffle.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free AI runs for now. Try again ${retryText(limit.retry_after_seconds)}, or keep using Shuffle.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  try {
    const questions = await generateWouldYouRather({ topic, vibe });
    return NextResponse.json({ questions, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof WyrGenerationError && e.message === "unsafe") {
      return error("We can't write questions for that topic. Try a different one.", 422);
    }
    console.error("[tools/would-you-rather] generation failed", e);
    return error("Couldn't write questions this time. Try again.", 502);
  }
}
