import { FILM_CAST_SIZES, FILM_ENDINGS, FILM_GENRES, FILM_IDEA_MAX, FILM_IDEA_MIN, FILM_LENGTHS, FILM_LOOKS, type FilmCastSize, type FilmEndingId, type FilmGenreId, type FilmLook, type FilmSeconds } from "@/lib/content/film-scripts";
import { FilmScriptError, generateFilmScript } from "@/lib/tools/film-script-generator";
import { clientIp, consumeToolRateLimit, type ToolLimits } from "@/lib/tools/rate-limit";
import { flushPostHogLifecycleLogs, logPostHogLifecycle, SeverityNumber } from "@/lib/analytics/posthog-logs";
import { after, NextResponse, type NextRequest } from "next/server";

// Public endpoint behind /tools/short-film-script-generator (every
// /api/tools/* route is allowlisted in lib/supabase/middleware.ts). No
// sign-in, so every call is rate limited per visitor and capped per day across
// all visitors before it reaches OpenAI. Inputs are never logged.

const LIMITS: ToolLimits = {
  burst: { limit: 5, windowSeconds: 300 },
  daily: 10,
  globalDaily: Number(process.env.TOOLS_FILM_SCRIPTS_DAILY_CAP) || 2000,
};

const GENRE_IDS = new Set<string>(FILM_GENRES.map((g) => g.id));
const ENDING_IDS = new Set<string>(FILM_ENDINGS.map((e) => e.id));
const LOOKS = new Set<string>(FILM_LOOKS);
const SECONDS = new Set<number>(FILM_LENGTHS.map((l) => l.seconds));
const CAST = new Set<number>(FILM_CAST_SIZES);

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
  const genre = pick<FilmGenreId>(rec.genre, GENRE_IDS, "comedy");
  const ending = pick<FilmEndingId>(rec.ending, ENDING_IDS, "twist");
  const look = pick<FilmLook>(rec.look, LOOKS, "Cinematic");
  const seconds = (typeof rec.seconds === "number" && SECONDS.has(rec.seconds) ? rec.seconds : 30) as FilmSeconds;
  const cast = (typeof rec.cast === "number" && CAST.has(rec.cast) ? rec.cast : 2) as FilmCastSize;

  // Validate before counting, so a typo never costs a visitor one of their runs.
  if (idea.length < FILM_IDEA_MIN) {
    return error("Describe the film first, one sentence is enough.", 400);
  }
  if (idea.length > FILM_IDEA_MAX) {
    return error(`Keep the idea under ${FILM_IDEA_MAX} characters.`, 400);
  }

  let limit;
  try {
    limit = await consumeToolRateLimit("film-scripts", clientIp(request.headers), LIMITS);
  } catch (e) {
    console.error("[tools/film-scripts] rate limiter failed", e);
    return error("The generator is busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error(`You've used the free scripts for now. Try again ${retryText(limit.retry_after_seconds)}.`, 429, {
      "Retry-After": String(Math.max(1, limit.retry_after_seconds)),
    });
  }

  logPostHogLifecycle("film script generation requested", SeverityNumber.INFO, {
    workflow: "film_script_generation",
    route: "/api/tools/film-scripts",
    genre,
    seconds,
    cast,
  });
  after(flushPostHogLifecycleLogs);

  try {
    const script = await generateFilmScript({ idea, genre, seconds, cast, ending, look });
    logPostHogLifecycle("film script generation completed", SeverityNumber.INFO, {
      workflow: "film_script_generation",
      route: "/api/tools/film-scripts",
      shots: script.shots.length,
    });
    return NextResponse.json({ script, remaining: limit.remaining }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const failureKind = e instanceof FilmScriptError && e.message === "unsafe" ? "unsafe_request" : "generation_error";
    logPostHogLifecycle("film script generation failed", SeverityNumber.ERROR, {
      workflow: "film_script_generation",
      route: "/api/tools/film-scripts",
      failure_kind: failureKind,
    });
    if (failureKind === "unsafe_request") {
      return error("That isn't something this generator writes. Try a different idea.", 422);
    }
    console.error("[tools/film-scripts] generation failed", e instanceof Error ? e.message : "unknown error");
    return error("Couldn't write a script this time. Try again.", 502);
  }
}
