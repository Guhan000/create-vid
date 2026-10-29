import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import {
  EXAMPLE_IDEAS,
  EXAMPLE_IDEA_TOPIC,
  FORMAT_BY_ID,
  IDEA_COUNT,
  IDEA_FORMATS,
  IDEA_NICHES,
  type GeneratedIdea,
  type IdeaFormatId,
  type IdeaNicheId,
} from "@/lib/content/video-ideas";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free Video Ideas Generator (/tools/video-ideas-generator).
// Uses the same OpenAI key and model as the video script writer, unless
// OPENAI_VIDEO_IDEAS_MODEL overrides it for this tool alone.

export type IdeaRequest = { topic: string; audience: string; niche: IdeaNicheId };

export class IdeaGenerationError extends Error {}

const TITLE_MAX = 80;
const HOOK_MAX = 200;
const TEXT_MAX = 320;

function systemPrompt(): string {
  return [
    "You suggest video ideas for a creator's short-form channel (YouTube Shorts, TikTok, Instagram Reels, 15 to 90 seconds).",
    "The creator already knows their niche. They need their next videos: specific, makeable this week, and different from each other.",
    "",
    "Write exactly one idea for each of these formats, in this order:",
    ...IDEA_FORMATS.map((f) => `- ${f.id}: ${f.rule}`),
    "",
    "Each idea has:",
    "- title: a working title, 60 characters or fewer, sentence case, the topic words first.",
    "- hook: the first spoken line, under 25 words, that makes a viewer stay. It must not repeat the title word for word.",
    "- angle: one or two sentences on what the video actually covers, concrete enough to write the script from.",
    "- visual: one sentence on what's on screen, makeable without filming a face (stock footage, illustration, screen recording, close-ups of hands or objects).",
    "",
    "Rules:",
    "- Every idea must be about the creator's niche and audience, and specific: no idea could be pasted onto a different niche unchanged.",
    "- Ten different subjects. Don't reuse one subject across formats.",
    "- Never invent statistics, percentages, studies, quotes, prices or events. If you are not sure something is true, write an idea that doesn't depend on it.",
    "- No medical, legal or financial promises (cures, guaranteed income, returns). Money and health ideas explain and inform, they don't prescribe.",
    "- Nothing that copies other creators' videos, re-uploads clips or reacts to copyrighted footage. Every idea is original.",
    "- No em dashes. No hype words: 'insane', 'shocking', 'mind-blowing', 'game-changer', 'secret', 'hack', 'you won't believe'.",
    "- No content that sexualizes minors, targets real private people, or encourages harm. If the niche itself asks for that, return {\"error\":\"unsafe\"}.",
    "- Write in the language of the niche description.",
    "",
    `Example of the quality bar, for the niche "${EXAMPLE_IDEA_TOPIC}":`,
    JSON.stringify({ ideas: EXAMPLE_IDEAS }),
    "",
    `Return JSON only: {"ideas":[{"format":"<format id>","title":"...","hook":"...","angle":"...","visual":"..."}]} with ${IDEA_COUNT} items.`,
  ].join("\n");
}

function userPrompt(req: IdeaRequest): string {
  const niche = IDEA_NICHES.find((n) => n.id === req.niche)?.label ?? "Any niche";
  return [`Channel niche: ${req.topic}`, `Category: ${niche}`, req.audience ? `Audience: ${req.audience}` : "Audience: not given"].join("\n");
}

const clean = (s: unknown, max: number): string => {
  if (typeof s !== "string") return "";
  const out = s
    .replace(/\s*[—–]\s*/g, ", ") // the model still slips in dashes
    .replace(/\s+/g, " ")
    .replace(/^["“]+|["”]+$/g, "")
    .trim();
  return out.length > max ? "" : out;
};

/** Validates the model's JSON; keeps one idea per known format, in the canonical order. */
export function parseIdeas(raw: string): GeneratedIdea[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new IdeaGenerationError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new IdeaGenerationError("unsafe");
  }
  const items = data && typeof data === "object" && "ideas" in data && Array.isArray(data.ideas) ? (data.ideas as unknown[]) : [];
  const byFormat = new Map<IdeaFormatId, GeneratedIdea>();
  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const format = typeof rec.format === "string" && rec.format in FORMAT_BY_ID ? (rec.format as IdeaFormatId) : null;
    const idea: GeneratedIdea | null = format
      ? { format, title: clean(rec.title, TITLE_MAX), hook: clean(rec.hook, HOOK_MAX), angle: clean(rec.angle, TEXT_MAX), visual: clean(rec.visual, TEXT_MAX) }
      : null;
    if (!idea || byFormat.has(idea.format) || idea.title.length < 4 || idea.hook.length < 8 || !idea.angle || !idea.visual) continue;
    const key = idea.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    byFormat.set(idea.format, idea);
  }
  const ideas = IDEA_FORMATS.flatMap((f) => byFormat.get(f.id) ?? []);
  if (ideas.length < IDEA_COUNT - 2) {
    throw new IdeaGenerationError("The model returned too few usable ideas.");
  }
  return ideas;
}

export async function generateIdeas(req: IdeaRequest): Promise<GeneratedIdea[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the video ideas generator.");
  }
  const openai = createObservedOpenAI({ apiKey, timeout: 30_000, maxRetries: 1 });
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("video_ideas"), 2200),
    store: false,
    temperature: 0.8,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt() },
      { role: "user", content: userPrompt(req) },
    ],
  });
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new IdeaGenerationError("The model returned an empty response.");
  }
  return parseIdeas(content);
}
