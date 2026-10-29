import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import {
  EXAMPLE_HASHTAGS,
  EXAMPLE_HASHTAG_TOPIC,
  HASHTAG_NICHES,
  HASHTAG_TIERS,
  REACH_TAGS,
  normalizeHashtag,
  type GeneratedHashtags,
  type HashtagNicheId,
} from "@/lib/content/hashtags";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free Hashtag Generator (/tools/hashtag-generator). Uses
// the same OpenAI key and model as the video script writer, unless
// OPENAI_HASHTAGS_MODEL overrides it for this tool alone.

export type HashtagRequest = { topic: string; niche: HashtagNicheId };

export class HashtagGenerationError extends Error {}

const REACH = new Set(REACH_TAGS.map((t) => t.toLowerCase()));

function systemPrompt(): string {
  return [
    "You pick hashtags for one short vertical video (YouTube Shorts, TikTok, Instagram Reels).",
    "Hashtags are labels: they tell the platform and searchers what the video is about. They don't create reach on their own, and an unrelated tag can get a video hidden. So every tag must describe this video truthfully.",
    "",
    "Return three tiers, most specific first:",
    ...HASHTAG_TIERS.map((t) => `- ${t.id} (exactly ${t.count}): ${t.rule}`),
    "",
    "Also return:",
    '- tiktok: one widely used TikTok community tag for this kind of video, like #BookTok, #FoodTok or #GymTok, or null if no well-known one fits. Never invent one.',
    '- instagram: the Instagram equivalent, like #bookstagram or #foodstagram, or null if none fits. Never invent one.',
    "",
    "Rules for every tag:",
    "- A tag people actually use or search, in plain words. No invented brand-new phrases, no sentence-length tags.",
    "- One word or a few words joined, CamelCase (#MealPrep), no spaces, no punctuation, 25 characters or fewer.",
    `- Never these reach tags, or variants of them: ${REACH_TAGS.join(" ")}.`,
    "- No tag repeated across tiers. No year unless the video is about that year.",
    "- Don't name real private people. Only name a brand, show, game or public figure if the topic does.",
    "- No sexual, hateful or harmful tags. If the topic itself is sexual content involving minors, targets a private person or encourages harm, return {\"error\":\"unsafe\"}.",
    "- Use the language of the topic.",
    "",
    `Example of the quality bar, for the video "${EXAMPLE_HASHTAG_TOPIC}":`,
    JSON.stringify(EXAMPLE_HASHTAGS),
    "",
    'Return JSON only: {"specific":["#..."],"community":["#..."],"broad":["#..."],"tiktok":"#..." or null,"instagram":"#..." or null}.',
  ].join("\n");
}

function userPrompt(req: HashtagRequest): string {
  const niche = HASHTAG_NICHES.find((n) => n.id === req.niche)?.label ?? "Any niche";
  return [`Video: ${req.topic}`, `Niche: ${niche}`].join("\n");
}

/** Normalizes one tier: valid, not a reach tag, not seen in an earlier tier. */
function tier(raw: unknown, max: number, seen: Set<string>): string[] {
  const out: string[] = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const tag = normalizeHashtag(item);
    const key = tag?.toLowerCase();
    if (!tag || !key || REACH.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length === max) break;
  }
  return out;
}

function single(raw: unknown, seen: Set<string>): string | null {
  const tag = normalizeHashtag(raw);
  if (!tag || REACH.has(tag.toLowerCase())) return null;
  // A platform tag that repeats a tier tag adds nothing.
  return seen.has(tag.toLowerCase()) ? null : tag;
}

/** Validates the model's JSON; keeps only usable, unique tags in each tier. */
export function parseHashtags(raw: string): GeneratedHashtags {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new HashtagGenerationError("The model returned invalid JSON.");
  }
  if (!data || typeof data !== "object") throw new HashtagGenerationError("The model returned no tags.");
  if ("error" in data) throw new HashtagGenerationError("unsafe");
  const rec = data as Record<string, unknown>;
  const seen = new Set<string>();
  const counts = Object.fromEntries(HASHTAG_TIERS.map((t) => [t.id, t.count]));
  const result: GeneratedHashtags = {
    specific: tier(rec.specific, counts.specific, seen),
    community: tier(rec.community, counts.community, seen),
    broad: tier(rec.broad, counts.broad, seen),
    tiktok: null,
    instagram: null,
  };
  result.tiktok = single(rec.tiktok, seen);
  result.instagram = single(rec.instagram, seen);
  if (result.specific.length < 2 || result.community.length < 2 || result.broad.length < 1) {
    throw new HashtagGenerationError("The model returned too few usable tags.");
  }
  return result;
}

export async function generateHashtags(req: HashtagRequest): Promise<GeneratedHashtags> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the hashtag generator.");
  }
  const openai = createObservedOpenAI({ apiKey, timeout: 25_000, maxRetries: 1 });
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("hashtags"), 400),
    store: false,
    temperature: 0.5,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt() },
      { role: "user", content: userPrompt(req) },
    ],
  });
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new HashtagGenerationError("The model returned an empty response.");
  }
  return parseHashtags(content);
}
