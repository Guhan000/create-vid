import OpenAI from "openai";
import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import {
  BANNED_PHRASES,
  ENDING_BY_ID,
  EXAMPLE_ENDING,
  EXAMPLE_GENRE,
  EXAMPLE_IDEA,
  EXAMPLE_LENGTH,
  EXAMPLE_POV,
  EXAMPLE_STORY,
  GENRE_BY_ID,
  POV_BY_ID,
  STORY_BEATS,
  lengthById,
  storyWords,
  type EndingId,
  type GeneratedStory,
  type GenreId,
  type LengthId,
  type PovId,
} from "@/lib/content/stories";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free AI Story Generator (/tools/ai-story-generator).
// Uses the same OpenAI key and model as the other free tools
// (OPENAI_SCRIPT_MODEL, else the default), unless OPENAI_STORY_MODEL
// overrides it for this tool alone. Nothing is stored (store: false, and the
// route doesn't log inputs).

export type StoryRequest = { idea: string; character: string; genre: GenreId; length: LengthId; pov: PovId; ending: EndingId };

export class StoryGenerationError extends Error {}

function systemPrompt(): string {
  return [
    "You write original short fiction for teens and adults. Every story is new, complete and rated PG-13 at most.",
    "",
    "Every story follows these five beats, in order, as flowing paragraphs (don't label them):",
    ...STORY_BEATS.map((b) => `- ${b.name} (about ${Math.round(b.share * 100)}% of the words): ${b.rule}`),
    "",
    "Rules for every story:",
    "- Original: never use characters, names or worlds from existing books, films, TV, games or comics. If the idea names one, write original characters in a similar situation instead.",
    "- No real, living people as characters. Real places and history are fine as settings.",
    "- PG-13: no sexual content (a kiss at most), no graphic gore or torture, no slurs, nothing that glorifies self-harm. Fear, danger and death off the page are fine.",
    "- Specific beats general: real names, places, objects and numbers. US English and US settings unless the idea says otherwise.",
    "- Show feelings through action and dialogue. Nobody explains their feelings in a speech. No moral stated at the end.",
    `- Never use these phrases: ${BANNED_PHRASES.map((p) => `"${p}"`).join(", ")}. No dashes; use commas or periods.`,
    "- Plain text only: no headings, emojis or asterisks. Straight quotes for dialogue. Start a new paragraph for each new speaker.",
    "- Hit the word count you're given. Count only the words of the story.",
    "- Write in the language of the idea.",
    "- If the idea asks for sexual content, content involving minors in romantic or sexual situations, real people being harmed, hate, or instructions for real-world harm, return {\"error\":\"unsafe\"}.",
    "",
    `Example of the quality bar. Idea: "${EXAMPLE_IDEA}". Genre: ${GENRE_BY_ID[EXAMPLE_GENRE].label}. ${POV_BY_ID[EXAMPLE_POV].label}. Ending: ${ENDING_BY_ID[EXAMPLE_ENDING].label}. Length: ${storyWords(EXAMPLE_STORY)} words (the example is a short ${lengthById(EXAMPLE_LENGTH).label.toLowerCase()}; follow the word count you're given, not the example's).`,
    JSON.stringify(EXAMPLE_STORY),
    "",
    'Return JSON only: {"title":"...","logline":"one sentence that sells the story without spoiling the ending","paragraphs":["...","..."]}. Each paragraph 1 to 5 sentences.',
  ].join("\n");
}

function userPrompt(req: StoryRequest): string {
  const { words } = lengthById(req.length);
  const genre = GENRE_BY_ID[req.genre];
  return [
    `Idea: ${req.idea}`,
    req.character ? `Main character: ${req.character}` : "Main character: invent one with a specific name and job.",
    `Genre: ${genre.label}. ${genre.rule}`,
    `Point of view: ${POV_BY_ID[req.pov].rule}`,
    `Ending: ${ENDING_BY_ID[req.ending].label}. ${ENDING_BY_ID[req.ending].rule}`,
    `Length: ${Math.round(words * 0.9)}-${Math.round(words * 1.1)} words, aim for ${words}.`,
    req.length === "narration"
      ? "This is a voiceover for a one-minute vertical video: the first sentence is the hook, sentences are short and easy to say aloud, at most two short lines of dialogue, and every paragraph is one to three sentences."
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const clean = (s: unknown, max: number): string =>
  typeof s === "string"
    ? s
        .replace(/\s*[—–]\s*/g, ", ") // the model still slips in dashes
        .replace(/[*#_]+/g, "")
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

/** Validates the model's JSON into a title, a logline and readable paragraphs. */
export function parseStory(raw: string): GeneratedStory {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new StoryGenerationError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new StoryGenerationError("unsafe");
  }
  const rec = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const title = clean(rec.title, 90).replace(/^"+|"+$/g, "");
  const logline = clean(rec.logline, 240);
  const paragraphs = (Array.isArray(rec.paragraphs) ? rec.paragraphs : []).map((p) => clean(p, 1500)).filter((p) => p.length > 0);
  if (!title || paragraphs.length < 2) {
    throw new StoryGenerationError("The model returned too little story.");
  }
  return { title, logline, paragraphs: paragraphs.slice(0, 60) };
}

async function complete(openai: OpenAI, messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[], maxTokens: number): Promise<string> {
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("story"), maxTokens),
    store: false,
    temperature: 0.9,
    response_format: { type: "json_object" },
    messages,
  });
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new StoryGenerationError("The model returned an empty response.");
  }
  return content;
}

/** A revision pass is skipped when the first draft already took this long, so a request stays well under a minute. */
const REVISE_BUDGET_MS = 25_000;

export async function generateStory(req: StoryRequest): Promise<GeneratedStory> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the story generator.");
  }
  const target = lengthById(req.length).words;
  // ~1.4 tokens per English word plus JSON overhead.
  const maxTokens = Math.round(target * 1.6) + 600;
  const openai = createObservedOpenAI({ apiKey, timeout: 50_000, maxRetries: 1 });
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt() },
    { role: "user", content: userPrompt(req) },
  ];
  const started = Date.now();
  const first = await complete(openai, messages, maxTokens);
  const story = parseStory(first);

  // Long stories come back short; one revision pass fixes most of it.
  const min = Math.round(target * 0.85);
  const max = Math.round(target * 1.2);
  const words = storyWords(story);
  if ((words >= min && words <= max) || Date.now() - started > REVISE_BUDGET_MS) return story;
  try {
    const revised = await complete(
      openai,
      [
        ...messages,
        { role: "assistant", content: first },
        {
          role: "user",
          content: `That story has ${words} words. It must be ${min}-${max}. Rewrite it to fit, ${words < min ? "adding a scene or detail inside the Turn and Crisis beats" : "cutting the least important sentences"}, keeping the same characters, beats and last line. Same JSON shape.`,
        },
      ],
      maxTokens,
    );
    const next = parseStory(revised);
    const miss = (n: number): number => (n < min ? min - n : n > max ? n - max : 0);
    return miss(storyWords(next)) <= miss(words) ? next : story;
  } catch (e) {
    if (e instanceof StoryGenerationError && e.message === "unsafe") throw e;
    return story;
  }
}
