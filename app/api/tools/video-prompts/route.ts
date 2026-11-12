import { LOOKS, PROMPT_ASPECTS, PROMPT_IDEA_MAX, PROMPT_IDEA_MIN, PROMPT_LENGTHS, TARGETS, type LookId, type PromptAspect, type PromptSeconds, type TargetId } from "@/lib/content/video-prompts";
import { VideoPromptError, generateVideoPrompts } from "@/lib/tools/video-prompt-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { flushPostHogLifecycleLogs, logPostHogLifecycle, SeverityNumber } from "@/lib/analytics/posthog-logs";
import { after, NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/ai-video-prompt-generator (allowlisted in
// lib/supabase/middleware.ts). No sign-in, so every call is rate limited per
// visitor and capped per day across all visitors before it reaches OpenAI.
// Inputs are never logged.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_VIDEO_PROMPTS_DAILY_CAP) || 2000,
};

const TARGET_IDS = new Set<string>(TARGETS.map((t) => t.id));
const LOOK_IDS = new Set<string>(LOOKS.map((l) => l.id));
const ASPECT_IDS = new Set<string>(PROMPT_ASPECTS.map((a) => a.id));
const SECONDS = new Set<number>(PROMPT_LENGTHS.map((l) => l.seconds));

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
  const target = pick<TargetId>(rec.target, TARGET_IDS, "seedance");
  const look = pick<LookId>(rec.look, LOOK_IDS, "cinematic");
  const aspect = pick<PromptAspect>(rec.aspect, ASPECT_IDS, "9:16");
  const seconds = (typeof rec.seconds === "number" && SECONDS.has(rec.seconds) ? rec.seconds : 5) as PromptSeconds;
  const sound = rec.sound !== false;

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (idea.length < PROMPT_IDEA_MIN) {
    return error("Describe the shot first, a few words is enough.", 400);
  }
  if (idea.length > PROMPT_IDEA_MAX) {
    return error(`Keep the idea under ${PROMPT_IDEA_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("video-prompts", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/video-prompts] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free prompts for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  logPostHogLifecycle("video prompt generation requested", SeverityNumber.INFO, {
    workflow: "video_prompt_generation",
    route: "/api/tools/video-prompts",
    target,
    look,
    seconds,
  });
  after(flushPostHogLifecycleLogs);

  try {
    const prompts = await generateVideoPrompts({ idea, target, look, aspect, seconds, sound });
    logPostHogLifecycle("video prompt generation completed", SeverityNumber.INFO, {
      workflow: "video_prompt_generation",
      route: "/api/tools/video-prompts",
      target,
      count: prompts.length,
    });
    return NextResponse.json({ prompts, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const failureKind = e instanceof VideoPromptError && e.message === "unsafe" ? "unsafe_request" : "generation_error";
    logPostHogLifecycle("video prompt generation failed", SeverityNumber.ERROR, {
      workflow: "video_prompt_generation",
      route: "/api/tools/video-prompts",
      failure_kind: failureKind,
    });
    if (failureKind === "unsafe_request") {
      return error("That isn't something this generator writes. Try a different idea.", 422);
    }
    console.error("[tools/video-prompts] generation failed", e instanceof Error ? e.message : "unknown error");
    return error("Couldn't write prompts this time. Try again.", 502);
  }
}
