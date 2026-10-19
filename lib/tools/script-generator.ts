import type OpenAI from "openai";
import { aiObservabilityProperties, createAiObservation, createObservedOpenAI, type AiObservation } from "@/lib/analytics/posthog-ai";
import {
  EXAMPLE_SCRIPT,
  EXAMPLE_SCRIPT_FORMAT,
  EXAMPLE_SCRIPT_LENGTH,
  EXAMPLE_SCRIPT_TOPIC,
  FORMAT_BY_ID,
  SCRIPT_FORMATS,
  countWords,
  lengthById,
  type GeneratedScript,
  type ScriptBeat,
  type ScriptFormatId,
  type ScriptLength,
} from "@/lib/content/shorts-script";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free Shorts Script Generator
// (/tools/youtube-shorts-script-generator). Uses the same OpenAI key and model
// as the video script writer, unless OPENAI_SHORTS_SCRIPT_MODEL overrides it
// for this tool alone.

export type ScriptRequest = { topic: string; format: ScriptFormatId; length: ScriptLength };

export class ScriptGenerationError extends Error {}

function systemPrompt(): string {
  const example = FORMAT_BY_ID[EXAMPLE_SCRIPT_FORMAT];
  return [
    "You write narration scripts for vertical short-form videos: YouTube Shorts, TikTok, Instagram Reels.",
    "A narrator reads the script over visuals. There is no on-camera host. Every word you write is spoken aloud.",
    "",
    "Formats (the user picks one). Write exactly one beat per label, in this order:",
    ...SCRIPT_FORMATS.map((f) => `- ${f.id} [${f.beats.join(", ")}]: ${f.rule}`),
    "",
    "Rules:",
    "- Hit the spoken word range you're given for the whole script. Count only the words in the lines. Short scripts are the most common failure: a 60-second script is about 150 words, so most beats need two or three full sentences.",
    "- The hook is the first beat. The surprising or emotional part must come within its first 10 words. No 'Did you know', 'In this video', 'Hey guys', 'Have you ever wondered', 'Let's dive in'.",
    "- Plain spoken English: short sentences, contractions, words a 12-year-old knows. It must sound natural read aloud at a steady pace.",
    "- Every line moves the video forward. No recap, no 'make sure to like and subscribe', no 'stay tuned'.",
    "- Explainers must be internally consistent and accurate: describe one mechanism the way reliable sources do. If you don't know the details, explain it at a level you're sure of rather than guessing.",
    "- Never invent statistics, studies, quotes, dates or events. Use only facts that are widely known. If you're not sure a fact is true, write around it. Don't attribute quotes to famous people.",
    "- No medical, legal or financial promises. No content that sexualizes minors, targets real private people, or encourages harm. If the topic asks for that, return {\"error\":\"unsafe\"}.",
    "- No em dashes. No hashtags, emojis or stage directions inside the lines.",
    "- visual: one sentence describing what is on screen while the line is spoken, concrete enough to find stock footage or generate an image for. No camera jargon beyond 'close-up' or 'slow push-in'.",
    "- title: a YouTube Shorts title, under 60 characters, no clickbait the script can't pay off.",
    "",
    `Example of the quality bar, format "${example.id}", ${EXAMPLE_SCRIPT_LENGTH} seconds, topic "${EXAMPLE_SCRIPT_TOPIC}":`,
    JSON.stringify(EXAMPLE_SCRIPT),
    "",
    'Return JSON only: {"title":"...","beats":[{"label":"<beat label>","line":"...","visual":"..."}]}.',
  ].join("\n");
}

function userPrompt(req: ScriptRequest): string {
  const format = FORMAT_BY_ID[req.format];
  const { words } = lengthById(req.length);
  const perBeat = Math.round(words.target / format.beats.length);
  return [
    `Topic: ${req.topic}`,
    `Format: ${format.id} (beats: ${format.beats.join(", ")})`,
    `Length: ${req.length} seconds. Spoken words for the whole script: ${words.min}-${words.max}, aim for ${words.target} (about ${perBeat} words per beat; the hook can be shorter).`,
  ].join("\n");
}

const clean = (s: unknown, max: number): string =>
  typeof s === "string"
    ? s
        .replace(/\s*[—–]\s*/g, ", ") // the model still slips in dashes; they read badly in captions
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

/** Validates the model's JSON; keeps the format's beats in order and relabels them canonically. */
export function parseScript(raw: string, format: ScriptFormatId): GeneratedScript {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new ScriptGenerationError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new ScriptGenerationError("unsafe");
  }
  const rec = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const items = Array.isArray(rec.beats) ? (rec.beats as unknown[]) : [];
  const labels = FORMAT_BY_ID[format].beats;
  const beats: ScriptBeat[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const b = item as Record<string, unknown>;
    const line = clean(b.line, 700);
    if (countWords(line) < 3) continue;
    beats.push({ label: labels[beats.length] ?? "Beat", line, visual: clean(b.visual, 240) });
  }
  if (beats.length < labels.length - 1) {
    throw new ScriptGenerationError("The model returned too few usable beats.");
  }
  const title = clean(rec.title, 100).replace(/^["“]+|["”]+$/g, "");
  return { title, beats: beats.slice(0, labels.length + 1) };
}

async function complete(openai: OpenAI, observation: AiObservation, flush: () => Promise<void>, messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]): Promise<string> {
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("shorts_script"), 1400),
    ...aiObservabilityProperties(observation),
    store: false,
    temperature: 0.7,
    response_format: { type: "json_object" },
    messages,
  });
  await flush();
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new ScriptGenerationError("The model returned an empty response.");
  }
  return content;
}

export async function generateScript(req: ScriptRequest): Promise<GeneratedScript> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the script generator.");
  }
  const observation = createAiObservation();
  const { client: openai, flush } = createObservedOpenAI(apiKey, observation, { timeout: 30_000, maxRetries: 1 });
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt() },
    { role: "user", content: userPrompt(req) },
  ];
  const first = await complete(openai, observation, flush, messages);
  const script = parseScript(first, req.format);

  // Models undershoot word counts badly; one revision pass fixes most of it.
  const { min, max } = lengthById(req.length).words;
  const words = countWords(script.beats.map((b) => b.line).join(" "));
  if (words >= min && words <= max) return script;
  try {
    const revised = await complete(openai, observation, flush, [
      ...messages,
      { role: "assistant", content: first },
      {
        role: "user",
        content: `That script has ${words} spoken words. It must be ${min}-${max}. Rewrite it to fit, ${words < min ? "adding concrete detail to each beat" : "cutting the least important sentences"}, keeping the same beats, hook and facts. Same JSON shape.`,
      },
    ]);
    const next = parseScript(revised, req.format);
    const nextWords = countWords(next.beats.map((b) => b.line).join(" "));
    // Keep whichever is closer to the range.
    const miss = (n: number): number => (n < min ? min - n : n > max ? n - max : 0);
    return miss(nextWords) <= miss(words) ? next : script;
  } catch (e) {
    if (e instanceof ScriptGenerationError && e.message === "unsafe") throw e;
    return script;
  }
}
