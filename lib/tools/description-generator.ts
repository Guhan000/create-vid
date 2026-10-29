import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import {
  DESCRIPTION_CTA_MAX,
  DESCRIPTION_FORMAT_BY_ID,
  DESCRIPTION_POINT_MAX,
  EXAMPLE_DESCRIPTIONS,
  EXAMPLE_KEYWORD,
  EXAMPLE_TOPIC,
  OPENING_STYLES,
  OPENING_STYLE_BY_ID,
  type DescriptionFormatId,
  type GeneratedDescription,
  type GeneratedOpening,
  type OpeningStyleId,
} from "@/lib/content/descriptions";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free YouTube Description Generator
// (/tools/youtube-description-generator). Uses the same OpenAI key and model as
// the video script writer, unless OPENAI_DESCRIPTIONS_MODEL overrides it for
// this tool alone. Chapters and links never reach this file: the browser adds
// them, so the model can't invent a timestamp or a URL.

export type DescriptionRequest = { format: DescriptionFormatId; topic: string; keyword: string };

export class DescriptionGenerationError extends Error {}

function systemPrompt(): string {
  const long = DESCRIPTION_FORMAT_BY_ID.long;
  const short = DESCRIPTION_FORMAT_BY_ID.short;
  return [
    "You write YouTube video descriptions: the text under a video on the watch page, part of which also shows in YouTube search results.",
    "YouTube's own advice: the first lines are what viewers see before 'more', so they must describe the video; every video needs its own description; the video's one or two main words should appear in both the title and the description.",
    "",
    "Write these parts:",
    "1. openings: exactly one opening for each style below, in this order. Each is the first one or two sentences of the description and must make sense on its own.",
    ...OPENING_STYLES.map((s) => `   - ${s.id}: ${s.rule}`),
    "2. summary: plain sentences that add what the openings don't say: who the video is for, what's different about this approach, or the mistake it helps avoid. Never restate an opening in other words.",
    "3. points: short lines, each naming one specific part or idea the video covers, in concrete words a viewer might search for on its own. No numbering or bullets, and no line that only repeats the format, length or topic already stated in the opening (never 'A 20-minute workout' or 'How to follow along').",
    "4. cta: one closing line that invites a specific, genuine action (a comment question viewers can answer in a few words, or subscribing for this kind of video).",
    "",
    `For a long video: openings up to ${long.openingMax} characters, summary 2 or 3 sentences up to ${long.summaryMax}, exactly ${long.points} points of ${DESCRIPTION_POINT_MAX} characters at most.`,
    `For a Short: openings up to ${short.openingMax} characters, summary 1 sentence up to ${short.summaryMax}, an empty points list.`,
    `cta up to ${DESCRIPTION_CTA_MAX} characters for both.`,
    "",
    "Rules for every part:",
    "- If a main search phrase is given, use it word for word (case may change) in the first sentence of the search and result openings and the first or second sentence of the question opening. Use it at most once more in the rest of the description. Never list keywords or repeat the phrase to fill space; YouTube treats that as spam.",
    "- Only describe what the topic says the video contains. Never invent facts about the creator, the channel, other videos, sponsors, giveaways, prices, statistics, studies, quotes or results.",
    "- Never write timestamps, chapters, links, URLs, email addresses, @mentions or hashtags: the creator adds those separately.",
    "- No engagement bait: never 'smash that like button', 'comment YES', 'like if', 'turn on notifications' or 'watch till the end'.",
    "- No em dashes. No empty hype: 'ultimate', 'game-changer', 'you won't believe', 'insane', 'mind-blowing', 'secret'.",
    "- No medical, legal or financial promises. Nothing that sexualizes minors, targets a real private person or encourages harm. If the topic itself asks for that, return {\"error\":\"unsafe\"}.",
    "- Never use the characters < or >; YouTube rejects them.",
    "- Write in the language of the topic.",
    "",
    `Example of the quality bar, for a long video about "${EXAMPLE_TOPIC}" with the main search phrase "${EXAMPLE_KEYWORD}":`,
    JSON.stringify(EXAMPLE_DESCRIPTIONS.long),
    "",
    'Return JSON only: {"openings":[{"style":"<style id>","text":"..."}],"summary":"...","points":["..."],"cta":"..."}.',
  ].join("\n");
}

function userPrompt(req: DescriptionRequest): string {
  const format = DESCRIPTION_FORMAT_BY_ID[req.format];
  return [
    `Format: ${format.name}. ${format.rule}`,
    `Video: ${req.topic}`,
    req.keyword ? `Main search phrase: ${req.keyword}` : "Main search phrase: none given. Use the words a viewer would most likely type to find this video.",
  ].join("\n");
}

/** Normalizes one line: no dashes, hashtags, links or invalid characters, tidy spacing. */
function clean(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\s*[—–]\s*/g, ", ") // the model still slips in dashes
    .replace(/https?:\/\/\S+|www\.\S+/gi, "") // and the odd link
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "$1") // and hashtags
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^["“]+|["”]+$/g, "")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
}

/** Validates the model's JSON for one format; keeps one opening per known style, in the canonical order. */
export function parseDescription(raw: string, format: DescriptionFormatId): GeneratedDescription {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new DescriptionGenerationError("The model returned invalid JSON.");
  }
  if (!data || typeof data !== "object") {
    throw new DescriptionGenerationError("The model returned an empty object.");
  }
  if ("error" in data) {
    throw new DescriptionGenerationError("unsafe");
  }
  const rec = data as Record<string, unknown>;
  const rules = DESCRIPTION_FORMAT_BY_ID[format];

  const byStyle = new Map<OpeningStyleId, GeneratedOpening>();
  for (const item of Array.isArray(rec.openings) ? rec.openings : []) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const style = typeof o.style === "string" && o.style in OPENING_STYLE_BY_ID ? (o.style as OpeningStyleId) : null;
    const text = clean(o.text);
    if (!style || byStyle.has(style) || text.length < 20 || text.length > rules.openingMax + 40) continue;
    byStyle.set(style, { style, text });
  }
  const openings = OPENING_STYLES.flatMap((s) => byStyle.get(s.id) ?? []);
  if (openings.length < OPENING_STYLES.length - 1) {
    throw new DescriptionGenerationError("The model returned too few usable openings.");
  }

  const summary = clean(rec.summary).slice(0, rules.summaryMax + 60);
  const seen = new Set<string>();
  const points =
    rules.points === 0
      ? []
      : (Array.isArray(rec.points) ? rec.points : [])
          .map((p) => clean(p).replace(/^(?:[-*•]|\d+[.)])\s+/, "")) // list markers
          .filter((p) => {
            const key = p.toLowerCase();
            if (p.length < 4 || p.length > DESCRIPTION_POINT_MAX + 20 || seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .slice(0, rules.points + 1);
  const cta = clean(rec.cta);

  if (summary.length < 20) {
    throw new DescriptionGenerationError("The model returned no usable summary.");
  }
  return { openings, summary, points, cta: cta.length <= DESCRIPTION_CTA_MAX + 30 ? cta : "" };
}

export async function generateDescription(req: DescriptionRequest): Promise<GeneratedDescription> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the description generator.");
  }
  const openai = createObservedOpenAI({ apiKey, timeout: 25_000, maxRetries: 1 });
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("descriptions"), 1000),
    store: false,
    temperature: 0.7,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt() },
      { role: "user", content: userPrompt(req) },
    ],
  });
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new DescriptionGenerationError("The model returned an empty response.");
  }
  return parseDescription(content, req.format);
}
