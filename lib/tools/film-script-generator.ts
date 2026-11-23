import OpenAI from "openai";
import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import { fitLine } from "@/lib/ai-film/plan";
import { fitShotDurations, shotCountRange } from "@/lib/ai-film/timing";
import {
  EXAMPLE_CAST,
  EXAMPLE_ENDING,
  EXAMPLE_GENRE,
  EXAMPLE_IDEA,
  EXAMPLE_SCRIPT,
  EXAMPLE_SECONDS,
  FILM_BANNED_PHRASES,
  FILM_ENDING_BY_ID,
  FILM_GENRE_BY_ID,
  FILM_LENGTHS,
  FILM_LOOKS,
  countWords,
  lineBudget,
  type FilmCastSize,
  type FilmEndingId,
  type FilmGenreId,
  type FilmLook,
  type FilmSeconds,
  type FilmShot,
  type GeneratedFilmScript,
} from "@/lib/content/film-scripts";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free Short Film Script Generator
// (/tools/short-film-script-generator). Same OpenAI key as the other free
// tools; OPENAI_FILM_SCRIPT_MODEL overrides the model for this tool alone.
// Nothing is stored (store: false, and the route doesn't log inputs).
//
// The model proposes shots; this file makes them fit AI Film exactly: shot
// lengths are refitted to whole seconds in 5-15 that sum to the film length
// (the same fitShotDurations AI Film uses), and any line over its shot's word
// budget gets one rewrite pass, then the same trim AI Film applies.

export type FilmScriptRequest = {
  idea: string;
  genre: FilmGenreId;
  seconds: FilmSeconds;
  cast: FilmCastSize;
  ending: FilmEndingId;
  look: FilmLook;
};

export class FilmScriptError extends Error {}

function systemPrompt(): string {
  return [
    "You write shot-by-shot scripts for short AI-generated films (30 to 90 seconds) where characters speak their own lines inside each shot. Every script is original, complete and rated PG-13 at most.",
    "",
    "How AI video works, and the rules that follow from it:",
    "- Each shot is generated separately, from 5 to 15 seconds long. Give every shot a length in whole seconds; the lengths must add up to the film length.",
    "- At most ONE character speaks in a shot. Two speakers in one shot get the wrong mouth moving.",
    `- A line must fit its shot: at most ${lineBudget(5)} words in a 5-second shot, ${lineBudget(7)} in 7 seconds, ${lineBudget(10)} in 10 seconds, ${lineBudget(15)} in 15 seconds (1.6 words a second after 1.5 seconds of lead-in and out). Count every word.`,
    "- Characters are described once, in the cast, as a single line: age, build, hair, clothing colors and one detail a viewer would recognize. No names of real people, no famous characters.",
    "- The action says only what the camera sees: who, where, what they do. No thoughts, no backstory, no readable text longer than three words.",
    "- The first shot sets the situation without dialogue or with a short line. The turn lands in the last third. The last shot is a reaction or an image, not an explanation.",
    "- Sound names what we hear: one to three specific sounds, ambience or effects. No music cues.",
    "",
    "Writing rules:",
    "- One scene, one turn. Specific beats general: real places, objects and numbers. US settings and US English unless the idea says otherwise.",
    "- Dialogue sounds spoken: short, interrupted, no one states their feelings or explains the plot.",
    `- Never use: ${FILM_BANNED_PHRASES.map((p) => `"${p}"`).join(", ")}. No dashes; use commas or periods. Straight quotes only, single quotes inside a line.`,
    "- No sexual content, no gore or torture, no slurs, no real people, no minors in danger played for shock. If the idea asks for any of these, or for instructions for real-world harm, return {\"error\":\"unsafe\"}.",
    "",
    `Example of the quality bar. Idea: "${EXAMPLE_IDEA}". Genre: ${FILM_GENRE_BY_ID[EXAMPLE_GENRE].label}. Ending: ${FILM_ENDING_BY_ID[EXAMPLE_ENDING].label}. ${EXAMPLE_SECONDS} seconds, ${EXAMPLE_CAST} characters.`,
    JSON.stringify(EXAMPLE_SCRIPT),
    "",
    'Return JSON only, in this shape: {"title":"...","logline":"one sentence that sells the film without spoiling the ending","look":"...","cast":[{"name":"...","look":"..."}],"shots":[{"seconds":6,"framing":"Close-up","action":"...","speaker":"name or empty","delivery":"how it is said, or empty","line":"words spoken, or empty","sound":"..."}]}.',
  ].join("\n");
}

function userPrompt(req: FilmScriptRequest): string {
  const genre = FILM_GENRE_BY_ID[req.genre];
  const ending = FILM_ENDING_BY_ID[req.ending];
  const length = FILM_LENGTHS.find((l) => l.seconds === req.seconds) ?? FILM_LENGTHS[0];
  const { min, max } = shotCountRange(req.seconds);
  return [
    `Idea: ${req.idea}`,
    `Genre: ${genre.label}. ${genre.rule}`,
    `Ending: ${ending.label}. ${ending.rule}`,
    `Length: exactly ${req.seconds} seconds, in ${length.shots} shots (never fewer than ${min} or more than ${max}).`,
    `Cast: exactly ${req.cast} speaking ${req.cast === 1 ? "character" : "characters"}. Extras may appear but don't speak.`,
    `Look: ${req.look}. Write the cast and actions so they suit a ${req.look.toLowerCase()} look.`,
  ].join("\n");
}

const clean = (s: unknown, max: number): string =>
  typeof s === "string"
    ? s
        .replace(/\s*[—–]\s*/g, ", ")
        .replace(/[*#_]+/g, "")
        .replace(/[“”]/g, "")
        .replace(/"/g, "")
        .replace(/[‘’]/g, "'")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

/** Validates the model's JSON into a script; shot lengths are fitted separately. */
export function parseFilmScript(raw: string, look: FilmLook): GeneratedFilmScript {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new FilmScriptError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new FilmScriptError("unsafe");
  }
  const rec = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const title = clean(rec.title, 80);
  const logline = clean(rec.logline, 240);
  const cast = (Array.isArray(rec.cast) ? rec.cast : [])
    .map((c) => {
      const r = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
      return { name: clean(r.name, 40), look: clean(r.look, 300) };
    })
    .filter((c) => c.name && c.look)
    .slice(0, 4);
  const names = new Set(cast.map((c) => c.name.toLowerCase()));
  const shots: FilmShot[] = (Array.isArray(rec.shots) ? rec.shots : []).map((s) => {
    const r = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
    const seconds = typeof r.seconds === "number" && Number.isFinite(r.seconds) ? Math.round(r.seconds) : 7;
    let speaker = clean(r.speaker, 40);
    let line = clean(r.line, 400);
    // A line nobody in the cast can say is dropped rather than guessed at.
    if (!line || !speaker || !names.has(speaker.toLowerCase())) {
      speaker = "";
      line = "";
    }
    return {
      seconds: Math.min(15, Math.max(5, seconds)),
      framing: clean(r.framing, 40) || "Medium shot",
      action: clean(r.action, 500),
      speaker,
      delivery: line ? clean(r.delivery, 40) : "",
      line,
      sound: clean(r.sound, 160),
    };
  });
  const parsedLook = FILM_LOOKS.find((l) => l.toLowerCase() === clean(rec.look, 40).toLowerCase());
  if (!title || !cast.length || shots.length < 2 || shots.some((s) => !s.action)) {
    throw new FilmScriptError("The model returned an incomplete script.");
  }
  return { title, logline, look: parsedLook ?? look, cast, shots };
}

/** Refit shot lengths to the film length; drops trailing shots past the most AI Film allows. */
export function fitScript(script: GeneratedFilmScript, seconds: FilmSeconds): GeneratedFilmScript {
  const { min, max } = shotCountRange(seconds);
  let shots = script.shots.slice(0, max);
  if (shots.length < min) {
    throw new FilmScriptError("The model returned too few shots.");
  }
  const lengths = fitShotDurations(
    shots.map((s) => s.seconds),
    seconds,
  );
  shots = shots.map((s, i) => ({ ...s, seconds: lengths[i] }));
  return { ...script, shots };
}

/** Shots whose line is longer than its shot's budget. */
export function overBudget(script: GeneratedFilmScript): { index: number; words: number; budget: number }[] {
  return script.shots.flatMap((s, index) => {
    const words = countWords(s.line);
    const budget = lineBudget(s.seconds);
    return s.line && words > budget ? [{ index, words, budget }] : [];
  });
}

/** Last resort: the same trim AI Film applies to a line that doesn't fit. */
function trimLines(script: GeneratedFilmScript): GeneratedFilmScript {
  return {
    ...script,
    shots: script.shots.map((s) => {
      if (!s.line) return s;
      const line = fitLine(s.line, lineBudget(s.seconds));
      return line ? { ...s, line } : { ...s, speaker: "", delivery: "", line: "" };
    }),
  };
}

async function complete(openai: OpenAI, messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]): Promise<string> {
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("film_script"), 2600),
    store: false,
    temperature: 0.9,
    response_format: { type: "json_object" },
    messages,
  });
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new FilmScriptError("The model returned an empty response.");
  }
  return content;
}

/** The fix pass is skipped when the first draft already took this long, so a request stays well under a minute. */
const REVISE_BUDGET_MS = 25_000;

export async function generateFilmScript(req: FilmScriptRequest): Promise<GeneratedFilmScript> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the film script generator.");
  }
  const openai = createObservedOpenAI({ apiKey, timeout: 50_000, maxRetries: 1 });
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt() },
    { role: "user", content: userPrompt(req) },
  ];
  const started = Date.now();
  const first = await complete(openai, messages);
  const script = fitScript(parseFilmScript(first, req.look), req.seconds);

  const long = overBudget(script);
  if (!long.length) return script;
  if (Date.now() - started > REVISE_BUDGET_MS) return trimLines(script);
  try {
    const revised = await complete(openai, [
      ...messages,
      { role: "assistant", content: JSON.stringify(script) },
      {
        role: "user",
        content: `These lines are too long for their shots: ${long
          .map((l) => `shot ${l.index + 1} has ${l.words} words, the limit is ${l.budget}`)
          .join("; ")}. Rewrite only those lines to fit, keeping what they mean and who says them. Keep every shot's seconds, and everything else, exactly the same. Same JSON shape.`,
      },
    ]);
    const next = fitScript(parseFilmScript(revised, req.look), req.seconds);
    return trimLines(overBudget(next).length <= long.length ? next : script);
  } catch (e) {
    if (e instanceof FilmScriptError && e.message === "unsafe") throw e;
    return trimLines(script);
  }
}
