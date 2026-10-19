import { aiObservabilityProperties, createAiObservation, createObservedOpenAI } from "@/lib/analytics/posthog-ai";
import {
  EXAMPLE_TITLES,
  EXAMPLE_TITLE_HOOK,
  EXAMPLE_TITLE_TOPIC,
  STYLE_BY_ID,
  TITLE_CHAR_LIMIT,
  TITLE_CHAR_TARGET,
  TITLE_COUNT,
  TITLE_NICHES,
  TITLE_STYLES,
  type GeneratedTitle,
  type TitleNicheId,
  type TitleStyleId,
} from "@/lib/content/titles";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free YouTube Shorts Title Generator
// (/tools/youtube-shorts-title-generator). Uses the same OpenAI key and model
// as the video script writer, unless OPENAI_TITLES_MODEL overrides it for this
// tool alone.

export type TitleRequest = { topic: string; hook: string; niche: TitleNicheId };

export class TitleGenerationError extends Error {}

function systemPrompt(): string {
  return [
    "You write titles for vertical short-form videos, mainly YouTube Shorts.",
    "A Shorts title is read, not heard: in YouTube search, on the channel's Shorts tab, in suggestions and over the bottom of the video in the player, where long titles get cut off on phones.",
    "The video's spoken hook already does the work in the first seconds of the feed. The title's job is to tell searchers and browsers what the video is and why it's worth a tap.",
    "",
    "Write exactly one title for each of these styles, in this order:",
    ...TITLE_STYLES.map((s) => `- ${s.id}: ${s.rule}`),
    "",
    "Rules for every title:",
    `- ${TITLE_CHAR_TARGET} characters or fewer (the punchy style 30 or fewer). The words that say what the video is about come first.`,
    "- About the viewer's topic only, and specific to it: no title could be pasted onto a different topic unchanged.",
    "- The video must be able to deliver what the title promises. No bait the topic can't pay off.",
    "- Never invent statistics, percentages, quotes, studies, names or events. Use a number or a name only if it's a widely known fact. If you are not sure something is true, write a title that doesn't depend on it. A title with a made-up fact is worse than a plain one.",
    "- If a hook (the video's first spoken line) is given, don't repeat it: share no more than three words in a row with it, and add something it doesn't say (the topic in plain words, a name, a number, a different angle).",
    "- Sentence case: capitalize the first word and proper nouns only. No ALL CAPS words.",
    "- No emojis, hashtags, quotation marks around the whole title, 'Part 1', or '#shorts'.",
    "- No em dashes. Avoid empty hype: 'you won't believe', 'shocking', 'insane', 'mind-blowing', 'secret', 'hack', 'game-changer', 'must watch'.",
    "- No medical, legal or financial promises (cures, guaranteed returns). No content that sexualizes minors, targets real private people, or encourages harm. If the topic itself asks for that, return {\"error\":\"unsafe\"}.",
    "- Write in the language of the topic.",
    "",
    `Example of the quality bar, for the topic "${EXAMPLE_TITLE_TOPIC}" with the hook "${EXAMPLE_TITLE_HOOK}":`,
    JSON.stringify({ titles: EXAMPLE_TITLES }),
    "",
    `Return JSON only: {"titles":[{"style":"<style id>","title":"..."}]} with ${TITLE_COUNT} items.`,
  ].join("\n");
}

function userPrompt(req: TitleRequest): string {
  const niche = TITLE_NICHES.find((n) => n.id === req.niche)?.label ?? "Any niche";
  return [`Topic: ${req.topic}`, `Niche: ${niche}`, req.hook ? `Hook (first spoken line): ${req.hook}` : "Hook: none given"].join("\n");
}

const clean = (s: unknown): string =>
  typeof s === "string"
    ? s
        .replace(/\s*[—–]\s*/g, ", ") // the model still slips in dashes
        .replace(/#\S+/g, "") // and the odd hashtag
        .replace(/\s+/g, " ")
        .replace(/^["“]+|["”]+$/g, "")
        .trim()
    : "";

/** Validates the model's JSON; keeps one title per known style, in the canonical order. */
export function parseTitles(raw: string): GeneratedTitle[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new TitleGenerationError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new TitleGenerationError("unsafe");
  }
  const items = data && typeof data === "object" && "titles" in data && Array.isArray(data.titles) ? (data.titles as unknown[]) : [];
  const byStyle = new Map<TitleStyleId, GeneratedTitle>();
  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const style = typeof rec.style === "string" && rec.style in STYLE_BY_ID ? (rec.style as TitleStyleId) : null;
    const title = clean(rec.title);
    const key = title.toLowerCase();
    if (!style || byStyle.has(style) || title.length < 4 || title.length > TITLE_CHAR_LIMIT || seen.has(key)) continue;
    seen.add(key);
    byStyle.set(style, { style, title });
  }
  const titles = TITLE_STYLES.flatMap((s) => byStyle.get(s.id) ?? []);
  if (titles.length < TITLE_COUNT - 2) {
    throw new TitleGenerationError("The model returned too few usable titles.");
  }
  return titles;
}

export async function generateTitles(req: TitleRequest): Promise<GeneratedTitle[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the title generator.");
  }
  const observation = createAiObservation();
  const { client: openai, flush } = createObservedOpenAI(apiKey, observation, { timeout: 25_000, maxRetries: 1 });
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("titles"), 700),
    ...aiObservabilityProperties(observation),
    store: false,
    temperature: 0.7,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt() },
      { role: "user", content: userPrompt(req) },
    ],
  });
  await flush();
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new TitleGenerationError("The model returned an empty response.");
  }
  return parseTitles(content);
}
