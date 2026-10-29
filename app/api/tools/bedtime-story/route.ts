import {
  AGE_BANDS,
  CHILD_NAME_MAX,
  STORY_LENGTHS,
  STORY_THEMES,
  STORY_TOPIC_MAX,
  STORY_TOPIC_MIN,
  type AgeBandId,
  type StoryMinutes,
  type ThemeId,
} from "@/lib/content/bedtime-stories";
import { StoryGenerationError, generateStory } from "@/lib/tools/bedtime-story-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { flushPostHogLifecycleLogs, logPostHogLifecycle, SeverityNumber } from "@/lib/analytics/posthog-logs";
import { after, NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/bedtime-story-generator (allowlisted in
// lib/supabase/middleware.ts). No sign-in, so every call is rate limited per
// visitor and capped per day across all visitors before it reaches OpenAI.
// Stories are the longest output of any free tool, so the global cap is lower.
// Inputs (the child's name especially) are never logged.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_BEDTIME_DAILY_CAP) || 1000,
};

const AGE_IDS = new Set<string>(AGE_BANDS.map((a) => a.id));
const THEME_IDS = new Set<string>(STORY_THEMES.map((t) => t.id));
const MINUTES = new Set<number>(STORY_LENGTHS.map((l) => l.minutes));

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
  // Letters, spaces, apostrophes and hyphens only: it goes into the prompt.
  const name = typeof rec.name === "string" ? rec.name.replace(/[^\p{L}\p{M}' -]/gu, "").replace(/\s+/g, " ").trim() : "";
  const age = typeof rec.age === "string" && AGE_IDS.has(rec.age) ? (rec.age as AgeBandId) : "5-7";
  const theme = typeof rec.theme === "string" && THEME_IDS.has(rec.theme) ? (rec.theme as ThemeId) : "none";
  const minutes = typeof rec.minutes === "number" && MINUTES.has(rec.minutes) ? (rec.minutes as StoryMinutes) : 5;

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (topic.length < STORY_TOPIC_MIN) {
    return error("Say what the story is about first, a few words is enough.", 400);
  }
  if (topic.length > STORY_TOPIC_MAX) {
    return error(`Keep the story idea under ${STORY_TOPIC_MAX} characters.`, 400);
  }
  if (name.length > CHILD_NAME_MAX) {
    return error(`Keep the name under ${CHILD_NAME_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("bedtime", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/bedtime-story] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free stories for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  logPostHogLifecycle("bedtime story generation requested", SeverityNumber.INFO, {
    workflow: "bedtime_story_generation",
    route: "/api/tools/bedtime-story",
  });
  after(flushPostHogLifecycleLogs);

  try {
    const story = await generateStory({ topic, name, age, theme, minutes });
    logPostHogLifecycle("bedtime story generation completed", SeverityNumber.INFO, {
      workflow: "bedtime_story_generation",
      route: "/api/tools/bedtime-story",
    });
    return NextResponse.json({ story, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const failureKind = e instanceof StoryGenerationError && e.message === "unsafe" ? "unsafe_request" : "generation_error";
    logPostHogLifecycle("bedtime story generation failed", SeverityNumber.ERROR, {
      workflow: "bedtime_story_generation",
      route: "/api/tools/bedtime-story",
      failure_kind: failureKind,
    });
    if (failureKind === "unsafe_request") {
      return error("That isn't something we can write a bedtime story about. Try a different idea.", 422);
    }
    console.error("[tools/bedtime-story] generation failed", e instanceof Error ? e.message : "unknown error");
    return error("Couldn't write a story this time. Try again.", 502);
  }
}
