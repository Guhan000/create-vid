import {
  DESCRIPTION_FORMAT_BY_ID,
  DESCRIPTION_KEYWORD_MAX,
  DESCRIPTION_TOPIC_MAX,
  DESCRIPTION_TOPIC_MIN,
  type DescriptionFormatId,
} from "@/lib/content/descriptions";
import { DescriptionGenerationError, generateDescription } from "@/lib/tools/description-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/youtube-description-generator (allowlisted in
// lib/supabase/middleware.ts). No sign-in, so every call is rate limited per
// visitor and capped per day across all visitors before it reaches OpenAI.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_DESCRIPTIONS_DAILY_CAP) || 2000,
};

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

function oneLine(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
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
  const topic = oneLine(rec.topic);
  const keyword = oneLine(rec.keyword);
  const format = typeof rec.format === "string" && rec.format in DESCRIPTION_FORMAT_BY_ID ? (rec.format as DescriptionFormatId) : "long";

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (topic.length < DESCRIPTION_TOPIC_MIN) {
    return error("Describe the video first, a sentence is enough.", 400);
  }
  if (topic.length > DESCRIPTION_TOPIC_MAX) {
    return error(`Keep the video description under ${DESCRIPTION_TOPIC_MAX} characters.`, 400);
  }
  if (keyword.length > DESCRIPTION_KEYWORD_MAX) {
    return error(`Keep the search phrase under ${DESCRIPTION_KEYWORD_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("descriptions", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/descriptions] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free generations for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  try {
    const description = await generateDescription({ format, topic, keyword });
    return NextResponse.json({ description, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof DescriptionGenerationError && e.message === "unsafe") {
      return error("We can't write a description for that topic. Try a different one.", 422);
    }
    console.error("[tools/descriptions] generation failed", e);
    return error("Couldn't write a description this time. Try again.", 502);
  }
}
