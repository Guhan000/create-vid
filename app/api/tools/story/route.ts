import { CHARACTER_MAX, ENDINGS, GENRES, POVS, STORY_IDEA_MAX, STORY_IDEA_MIN, STORY_LENGTHS, type EndingId, type GenreId, type LengthId, type PovId } from "@/lib/content/stories";
import { StoryGenerationError, generateStory } from "@/lib/tools/story-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { flushPostHogLifecycleLogs, logPostHogLifecycle, SeverityNumber } from "@/lib/analytics/posthog-logs";
import { after, NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/ai-story-generator (allowlisted in
// lib/supabase/middleware.ts). No sign-in, so every call is rate limited per
// visitor and capped per day across all visitors before it reaches OpenAI.
// Long reads are the biggest output of any free tool, so the global cap is
// lower. Inputs are never logged.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_STORY_DAILY_CAP) || 1000,
};

const GENRE_IDS = new Set<string>(GENRES.map((g) => g.id));
const LENGTH_IDS = new Set<string>(STORY_LENGTHS.map((l) => l.id));
const POV_IDS = new Set<string>(POVS.map((p) => p.id));
const ENDING_IDS = new Set<string>(ENDINGS.map((e) => e.id));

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

const pick = <T extends string>(value: unknown, ids: Set<string>, fallback: T): T => (typeof value === "string" && ids.has(value) ? (value as T) : fallback);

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
  const idea = typeof rec.idea === "string" ? rec.idea.replace(/\s+/g, " ").trim() : "";
  const character = typeof rec.character === "string" ? rec.character.replace(/\s+/g, " ").trim() : "";
  const genre = pick<GenreId>(rec.genre, GENRE_IDS, "drama");
  const length = pick<LengthId>(rec.length, LENGTH_IDS, "flash");
  const pov = pick<PovId>(rec.pov, POV_IDS, "third");
  const ending = pick<EndingId>(rec.ending, ENDING_IDS, "twist");

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (idea.length < STORY_IDEA_MIN) {
    return error("Say what the story is about first, a few words is enough.", 400);
  }
  if (idea.length > STORY_IDEA_MAX) {
    return error(`Keep the story idea under ${STORY_IDEA_MAX} characters.`, 400);
  }
  if (character.length > CHARACTER_MAX) {
    return error(`Keep the main character under ${CHARACTER_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("story", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/story] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free stories for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  logPostHogLifecycle("story generation requested", SeverityNumber.INFO, {
    workflow: "story_generation",
    route: "/api/tools/story",
    genre,
    length,
  });
  after(flushPostHogLifecycleLogs);

  try {
    const story = await generateStory({ idea, character, genre, length, pov, ending });
    logPostHogLifecycle("story generation completed", SeverityNumber.INFO, {
      workflow: "story_generation",
      route: "/api/tools/story",
      genre,
      length,
    });
    return NextResponse.json({ story, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const failureKind = e instanceof StoryGenerationError && e.message === "unsafe" ? "unsafe_request" : "generation_error";
    logPostHogLifecycle("story generation failed", SeverityNumber.ERROR, {
      workflow: "story_generation",
      route: "/api/tools/story",
      failure_kind: failureKind,
    });
    if (failureKind === "unsafe_request") {
      return error("That isn't something this generator writes. Try a different idea.", 422);
    }
    console.error("[tools/story] generation failed", e instanceof Error ? e.message : "unknown error");
    return error("Couldn't write a story this time. Try again.", 502);
  }
}
