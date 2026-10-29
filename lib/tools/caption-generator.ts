import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import {
  CAPTION_COUNT,
  CAPTION_EMOJI_OPTIONS,
  CAPTION_MAX_LENGTH,
  CAPTION_SHORT_MAX,
  CAPTION_STYLES,
  CAPTION_STYLE_BY_ID,
  CAPTION_TONES,
  EXAMPLE_CAPTIONS,
  EXAMPLE_CAPTION_TOPIC,
  type CaptionEmojiId,
  type CaptionStyleId,
  type CaptionToneId,
  type GeneratedCaption,
} from "@/lib/content/captions";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free Caption Generator (/tools/caption-generator). Uses
// the same OpenAI key and model as the video script writer, unless
// OPENAI_CAPTIONS_MODEL overrides it for this tool alone.

export type CaptionRequest = { topic: string; tone: CaptionToneId; emoji: CaptionEmojiId };

export class CaptionGenerationError extends Error {}

function systemPrompt(): string {
  return [
    "You write post captions for one short vertical video on TikTok and Instagram Reels: the text under the video, not on-screen subtitles.",
    "A caption has three jobs: tell search (in the app and on Google) what the video is, give a viewer who liked it something to do (comment, save), and add what the video itself doesn't say.",
    "Only the first line or so shows before the feed cuts the caption off with 'more', so the first line of every caption must work on its own.",
    "",
    "Write exactly one caption for each of these styles, in this order:",
    ...CAPTION_STYLES.map((s) => `- ${s.id}: ${s.rule}`),
    "",
    "Rules for every caption:",
    "- About the viewer's video only, and specific to it: no caption could be pasted under a different video unchanged.",
    "- Never invent facts about the creator: no family members, jobs, results, follower counts or personal stories. You don't know them.",
    "- Never invent statistics, prices, studies, quotes or names. If you're not sure something is true, leave it out.",
    "- No hashtags (they're picked separately), no @mentions, no 'link in bio'.",
    "- No engagement bait: never 'comment YES', 'like if', 'tag a friend who', 'follow for part 2' or 'wait for it'.",
    "- No em dashes. No empty hype: 'you won't believe', 'game-changer', 'insane', 'mind-blowing', 'secret hack'.",
    "- No medical, legal or financial promises. No content that sexualizes minors, targets a real private person or encourages harm. If the topic itself asks for that, return {\"error\":\"unsafe\"}.",
    `- ${CAPTION_MAX_LENGTH} characters at most; the short style ${CAPTION_SHORT_MAX} at most. Use a line break (\\n) only between the numbered lines of the save style.`,
    "- Write in the language of the topic.",
    "",
    `Example of the quality bar, for the video "${EXAMPLE_CAPTION_TOPIC}" with a friendly tone and no emojis:`,
    JSON.stringify({ captions: EXAMPLE_CAPTIONS }),
    "",
    `Return JSON only: {"captions":[{"style":"<style id>","text":"..."}]} with ${CAPTION_COUNT} items.`,
  ].join("\n");
}

function userPrompt(req: CaptionRequest): string {
  const tone = CAPTION_TONES.find((t) => t.id === req.tone) ?? CAPTION_TONES[0];
  const emoji = CAPTION_EMOJI_OPTIONS.find((e) => e.id === req.emoji) ?? CAPTION_EMOJI_OPTIONS[0];
  return [`Video: ${req.topic}`, `Tone: ${tone.label}. ${tone.rule}`, `Emojis: ${emoji.rule}`].join("\n");
}

/** Normalizes one caption: no dashes or hashtags, tidy spacing, at most six lines. */
function clean(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/\s*[—–]\s*/g, ", ") // the model still slips in dashes
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "$1") // and the odd hashtag
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 6)
    .join("\n")
    .replace(/^["“]+|["”]+$/g, "")
    .trim();
}

/** Validates the model's JSON; keeps one caption per known style, in the canonical order. */
export function parseCaptions(raw: string): GeneratedCaption[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new CaptionGenerationError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new CaptionGenerationError("unsafe");
  }
  const items = data && typeof data === "object" && "captions" in data && Array.isArray(data.captions) ? (data.captions as unknown[]) : [];
  const byStyle = new Map<CaptionStyleId, GeneratedCaption>();
  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const style = typeof rec.style === "string" && rec.style in CAPTION_STYLE_BY_ID ? (rec.style as CaptionStyleId) : null;
    const text = clean(rec.text);
    const key = text.toLowerCase();
    const max = style === "short" ? CAPTION_SHORT_MAX + 20 : CAPTION_MAX_LENGTH;
    if (!style || byStyle.has(style) || text.length < 8 || text.length > max || seen.has(key)) continue;
    seen.add(key);
    byStyle.set(style, { style, text });
  }
  const captions = CAPTION_STYLES.flatMap((s) => byStyle.get(s.id) ?? []);
  if (captions.length < CAPTION_COUNT - 1) {
    throw new CaptionGenerationError("The model returned too few usable captions.");
  }
  return captions;
}

export async function generateCaptions(req: CaptionRequest): Promise<GeneratedCaption[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the caption generator.");
  }
  const openai = createObservedOpenAI({ apiKey, timeout: 25_000, maxRetries: 1 });
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("captions"), 900),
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
    throw new CaptionGenerationError("The model returned an empty response.");
  }
  return parseCaptions(content);
}
