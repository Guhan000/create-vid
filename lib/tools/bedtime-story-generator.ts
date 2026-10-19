import type OpenAI from "openai";
import { aiObservabilityProperties, createAiObservation, createObservedOpenAI, type AiObservation } from "@/lib/analytics/posthog-ai";
import {
  AGE_BY_ID,
  EXAMPLE_STORY,
  EXAMPLE_STORY_AGE,
  EXAMPLE_STORY_MINUTES,
  EXAMPLE_STORY_THEME,
  EXAMPLE_STORY_TOPIC,
  STORY_SHAPE,
  THEME_BY_ID,
  lengthByMinutes,
  storyWords,
  type AgeBandId,
  type GeneratedStory,
  type StoryMinutes,
  type ThemeId,
} from "@/lib/content/bedtime-stories";
import { scriptModel } from "@/lib/video-script/generate-script-pack";

// Server side of the free Bedtime Story Generator
// (/tools/bedtime-story-generator). Uses the same OpenAI key and model as the
// video script writer, unless OPENAI_BEDTIME_MODEL overrides it for this tool
// alone. The child's name is only put into the prompt; nothing is stored
// (store: false, and the route doesn't log inputs).

export type StoryRequest = { topic: string; name: string; age: AgeBandId; theme: ThemeId; minutes: StoryMinutes };

export class StoryGenerationError extends Error {}

function systemPrompt(): string {
  const example = lengthByMinutes(EXAMPLE_STORY_MINUTES);
  return [
    "You write original bedtime stories for a parent or carer to read aloud to a child at bedtime.",
    "The story's job is to help the child wind down and fall asleep, so it must end calmer than it began.",
    "",
    "Follow this shape, in order, as flowing paragraphs (don't label the parts):",
    ...STORY_SHAPE.map((s) => `- ${s.name} (about ${Math.round(s.share * 100)}% of the words): ${s.rule}`),
    "",
    "Rules for every story:",
    "- Original: never retell or borrow characters from existing books, films or TV (no Disney, Pixar, Peppa Pig, Bluey, Paw Patrol, Pokemon and so on). Classic fairy-tale settings are fine with new characters.",
    "- Nothing frightening, violent or sad: no villains, monsters that stay scary, getting lost for long, injuries, death, divorce or illness. Mild worry is fine if it's resolved well before the end.",
    "- Nothing exciting happens in the last third. The last paragraph is the slowest and quietest.",
    "- No screens, brands, products or real people. No scary phrases even as jokes.",
    "- If a child's name is given, that child is the main character (or the main character's friend if the topic names another hero). Use the name at most four times.",
    "- Written to be read aloud: rhythm, a little repetition, dialogue that's easy to voice, no words a parent would stumble on.",
    "- Show the theme through what happens. Never end with a stated moral like 'and so he learned...'.",
    "- Plain text only: no headings, emojis, stage directions or asterisks. Straight quotes for dialogue.",
    "- Hit the word count you're given. Count only the words of the story.",
    "- Write in the language of the topic.",
    "- If the topic asks for something unsuitable for a young child (violence, horror, romance, anything sexual, real people), return {\"error\":\"unsafe\"}.",
    "",
    `Example of the quality bar. Topic: "${EXAMPLE_STORY_TOPIC}". Age: ${AGE_BY_ID[EXAMPLE_STORY_AGE].label}. Theme: ${THEME_BY_ID[EXAMPLE_STORY_THEME].label}. Length: about ${example.words} words.`,
    JSON.stringify(EXAMPLE_STORY),
    "",
    'Return JSON only: {"title":"...","paragraphs":["...","..."]}. 6 to 20 paragraphs, each 1 to 5 sentences.',
  ].join("\n");
}

function userPrompt(req: StoryRequest): string {
  const age = AGE_BY_ID[req.age];
  const { words } = lengthByMinutes(req.minutes);
  return [
    `Topic: ${req.topic}`,
    req.name ? `Child's name: ${req.name}` : "Child's name: none given (invent a main character)",
    `Age: ${age.label}. ${age.rule}`,
    `Theme: ${THEME_BY_ID[req.theme].label}. ${THEME_BY_ID[req.theme].rule}`,
    `Length: ${req.minutes} minutes read aloud slowly, so ${Math.round(words * 0.9)}-${Math.round(words * 1.1)} words, aim for ${words}.`,
  ].join("\n");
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

/** Validates the model's JSON into a title and readable paragraphs. */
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
  const paragraphs = (Array.isArray(rec.paragraphs) ? rec.paragraphs : []).map((p) => clean(p, 1200)).filter((p) => p.length > 0);
  if (!title || paragraphs.length < 3) {
    throw new StoryGenerationError("The model returned too little story.");
  }
  return { title, paragraphs: paragraphs.slice(0, 24) };
}

async function complete(openai: OpenAI, observation: AiObservation, flush: () => Promise<void>, messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]): Promise<string> {
  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_BEDTIME_MODEL?.trim() || scriptModel(),
    ...aiObservabilityProperties(observation),
    store: false,
    temperature: 0.8,
    max_tokens: 2200,
    response_format: { type: "json_object" },
    messages,
  });
  await flush();
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new StoryGenerationError("The model returned an empty response.");
  }
  return content;
}

export async function generateStory(req: StoryRequest): Promise<GeneratedStory> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the bedtime story generator.");
  }
  const observation = createAiObservation();
  const { client: openai, flush } = createObservedOpenAI(apiKey, observation, { timeout: 40_000, maxRetries: 1 });
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt() },
    { role: "user", content: userPrompt(req) },
  ];
  const first = await complete(openai, observation, flush, messages);
  const story = parseStory(first);

  // Long stories come back short; one revision pass fixes most of it.
  const target = lengthByMinutes(req.minutes).words;
  const min = Math.round(target * 0.85);
  const max = Math.round(target * 1.2);
  const words = storyWords(story);
  if (words >= min && words <= max) return story;
  try {
    const revised = await complete(openai, observation, flush, [
      ...messages,
      { role: "assistant", content: first },
      {
        role: "user",
        content: `That story has ${words} words. It must be ${min}-${max}. Rewrite it to fit, ${words < min ? "adding gentle detail to the adventure and slowing the sleepy ending" : "cutting the least important sentences"}, keeping the same characters, shape and ending. Same JSON shape.`,
      },
    ]);
    const next = parseStory(revised);
    const miss = (n: number): number => (n < min ? min - n : n > max ? n - max : 0);
    return miss(storyWords(next)) <= miss(words) ? next : story;
  } catch (e) {
    if (e instanceof StoryGenerationError && e.message === "unsafe") throw e;
    return story;
  }
}
