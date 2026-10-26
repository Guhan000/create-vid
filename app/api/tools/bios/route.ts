import {
  BIO_EMOJI_OPTIONS,
  BIO_FACTS_MAX,
  BIO_GOALS,
  BIO_PLATFORMS,
  BIO_TONES,
  BIO_TOPIC_MAX,
  BIO_TOPIC_MIN,
  type BioEmojiId,
  type BioGoalId,
  type BioPlatformId,
  type BioToneId,
} from "@/lib/content/bios";
import { BioGenerationError, generateBios } from "@/lib/tools/bio-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/bio-generator (allowlisted in
// lib/supabase/middleware.ts). No sign-in, so every call is rate limited per
// visitor and capped per day across all visitors before it reaches OpenAI.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_BIOS_DAILY_CAP) || 2000,
};

const PLATFORM_IDS = new Set<string>(BIO_PLATFORMS.map((p) => p.id));
const TONE_IDS = new Set<string>(BIO_TONES.map((t) => t.id));
const GOAL_IDS = new Set<string>(BIO_GOALS.map((g) => g.id));
const EMOJI_IDS = new Set<string>(BIO_EMOJI_OPTIONS.map((e) => e.id));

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

function text(value: unknown): string {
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
  const topic = text(rec.topic);
  const facts = text(rec.facts);
  const platform = typeof rec.platform === "string" && PLATFORM_IDS.has(rec.platform) ? (rec.platform as BioPlatformId) : "instagram";
  const tone = typeof rec.tone === "string" && TONE_IDS.has(rec.tone) ? (rec.tone as BioToneId) : "friendly";
  const goal = typeof rec.goal === "string" && GOAL_IDS.has(rec.goal) ? (rec.goal as BioGoalId) : "follow";
  const emoji = typeof rec.emoji === "string" && EMOJI_IDS.has(rec.emoji) ? (rec.emoji as BioEmojiId) : "none";

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (topic.length < BIO_TOPIC_MIN) {
    return error("Say what you post first, a few words is enough.", 400);
  }
  if (topic.length > BIO_TOPIC_MAX) {
    return error(`Keep the description under ${BIO_TOPIC_MAX} characters.`, 400);
  }
  if (facts.length > BIO_FACTS_MAX) {
    return error(`Keep the facts under ${BIO_FACTS_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("bios", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/bios] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free generations for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  try {
    const bios = await generateBios({ topic, facts, platform, tone, goal, emoji });
    return NextResponse.json({ bios, platform, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof BioGenerationError && e.message === "unsafe") {
      return error("We can't write a bio for that. Try describing the account differently.", 422);
    }
    console.error("[tools/bios] generation failed", e);
    return error("Couldn't write bios this time. Try again.", 502);
  }
}
