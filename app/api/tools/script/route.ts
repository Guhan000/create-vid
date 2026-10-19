import { SCRIPT_FORMATS, SCRIPT_LENGTHS, SCRIPT_TOPIC_MAX, SCRIPT_TOPIC_MIN, type ScriptFormatId, type ScriptLength } from "@/lib/content/shorts-script";
import { ScriptGenerationError, generateScript } from "@/lib/tools/script-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { emitScriptGeneratorLog, flushPostHogLogs } from "@/lib/analytics/posthog-logs";
import { after, NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/youtube-shorts-script-generator (allowlisted
// in lib/supabase/middleware.ts). No sign-in, so every call is rate limited
// per visitor and capped per day across all visitors before it reaches OpenAI.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_SCRIPT_DAILY_CAP) || 2000,
};

const FORMAT_IDS = new Set<string>(SCRIPT_FORMATS.map((f) => f.id));
const LENGTH_IDS = new Set<number>(SCRIPT_LENGTHS.map((l) => l.id));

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
  const format = typeof rec.format === "string" && FORMAT_IDS.has(rec.format) ? (rec.format as ScriptFormatId) : "explainer";
  const length = typeof rec.length === "number" && LENGTH_IDS.has(rec.length) ? (rec.length as ScriptLength) : 60;

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (topic.length < SCRIPT_TOPIC_MIN) {
    return error("Add a topic first, a few words is enough.", 400);
  }
  if (topic.length > SCRIPT_TOPIC_MAX) {
    return error(`Keep the topic under ${SCRIPT_TOPIC_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("script", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/script] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free scripts for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  const startedAt = Date.now();
  emitScriptGeneratorLog({
    event: "script_generator_started",
    format,
    length_seconds: length,
  });

  try {
    const script = await generateScript({ topic, format, length });
    emitScriptGeneratorLog({
      event: "script_generator_completed",
      format,
      length_seconds: length,
      duration_ms: Date.now() - startedAt,
      status_code: 200,
    });
    after(async () => {
      await flushPostHogLogs();
    });
    return NextResponse.json({ script, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const statusCode = e instanceof ScriptGenerationError && e.message === "unsafe" ? 422 : 502;
    emitScriptGeneratorLog({
      event: "script_generator_failed",
      format,
      length_seconds: length,
      duration_ms: Date.now() - startedAt,
      status_code: statusCode,
    });
    after(async () => {
      await flushPostHogLogs();
    });
    if (statusCode === 422) {
      return error("We can't write a script for that topic. Try a different one.", statusCode);
    }
    console.error("[tools/script] generation failed", e);
    return error("Couldn't write a script this time. Try again.", statusCode);
  }
}
