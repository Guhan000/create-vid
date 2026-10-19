import type OpenAI from "openai";
import { aiObservabilityProperties, createAiObservation, createObservedOpenAI, type AiObservation } from "@/lib/analytics/posthog-ai";
import { VOICE_OPTIONS } from "@/app/dashboard/components/faceless/constants";
import { CAPTION_STYLES } from "@/lib/captions/styles";
import {
  AUDIENCE_IDS,
  CHANNEL_FORMATS,
  CONCEPT_COUNT,
  EXAMPLE_INTERESTS,
  EXAMPLE_LOOK,
  EXAMPLE_PACE,
  EXAMPLE_RESULT,
  LOOKS,
  PACES,
  VIDEOS_PER_CONCEPT,
  type AudienceId,
  type ChannelConcept,
  type ChannelFormatId,
  type ChannelIdeasResult,
  type ChannelVideo,
  type LookId,
  type PaceId,
} from "@/lib/content/channel-ideas";
import { MIX_PRESETS } from "@/lib/content/shorts-pay";
import { MUSIC_LIBRARY } from "@/lib/music/catalog";
import { VIDEO_STYLE_OPTIONS } from "@/lib/video-styles/catalog";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free Faceless Channel Idea Generator
// (/tools/faceless-channel-ideas). Every setting the model returns is mapped
// back onto a real CreatVid option (voice, style, captions, music, format), so
// the page never recommends something the product doesn't have. Uses the video
// script writer's model unless OPENAI_CHANNEL_IDEAS_MODEL overrides it.

export type ChannelIdeasRequest = { interests: string; look: LookId; pace: PaceId };

export class ChannelIdeasError extends Error {}

const STYLES = VIDEO_STYLE_OPTIONS.map((s) => s.label);
const VOICES = VOICE_OPTIONS.map((v) => v.label);
const CAPTIONS = CAPTION_STYLES.filter((c) => c.id !== "off").map((c) => c.label);
const MUSIC = MUSIC_LIBRARY.map((t) => `${t.title} (${t.mood.toLowerCase()})`);
const MUSIC_TITLES = MUSIC_LIBRARY.map((t) => t.title);

/** Defaults when the model names something that doesn't exist. */
const FALLBACK = {
  style: "Cinematic",
  voice: "Avery - Neutral US",
  captions: "TikTok bold",
  music: { stock: "Soft Documentary", moving: "Cinematic Rise", full_ai: "Cinematic Rise", gameplay: "Hype Drop" } as Record<ChannelFormatId, string>,
};

function systemPrompt(): string {
  return [
    "You help someone plan a faceless short-form video channel (YouTube Shorts, TikTok, Instagram Reels) that they will produce with CreatVid, an AI video generator.",
    `From their interests, propose exactly ${CONCEPT_COUNT} channel concepts. The concepts array always has ${CONCEPT_COUNT} items. Make them different angles on what they care about, not rewordings of one idea. When more than one format is allowed, use different formats where it fits the niche; when only one is allowed, vary the angle and the audience instead.`,
    "",
    "CreatVid formats (use only the ids you are given as allowed):",
    ...CHANNEL_FORMATS.map((f) => `- ${f.id}: ${f.what}.`),
    "",
    "For each concept:",
    "- niche: 2 to 6 words. Narrow enough that a viewer knows what they get, broad enough for 100+ videos.",
    "- promise: one sentence naming who it's for and what every video gives them.",
    "- names: 3 channel names. Short, easy to say, not an existing brand, show or famous channel, no 'TV', 'Official' or 'Shorts'.",
    "- format: the allowed format that suits this niche best. Real objects, places and news suit stock. One consistent illustrated look suits moving. Scenes no camera could film (the past, the impossible) suit full_ai. Stories where only the narration matters suit gameplay. Posting twice a day favors the cheaper formats (stock, moving, gameplay): full_ai costs about four times as much per video.",
    `- style: only for moving and full_ai, one of: ${STYLES.join(", ")}. Omit it otherwise.`,
    `- voice: one of: ${VOICES.join(", ")}.`,
    `- captions: one of: ${CAPTIONS.join(", ")}.`,
    `- music: one track title from: ${MUSIC.join(", ")}.`,
    "- why: one sentence on why that format fits this niche specifically.",
    `- audience: who the niche is likely to attract, one of: ${MIX_PRESETS.map((p) => `${p.id} (${p.label})`).join(", ")}. English-language content about a specific country's money, law or culture draws that country; general science, animals, gaming and stories draw a global mix.`,
    "- pillars: 3 recurring series the channel can rotate between, 2 to 5 words each.",
    `- videos: exactly ${VIDEOS_PER_CONCEPT}. Each one is a single specific story, explanation or claim that a narrator can deliver in 60 seconds over visuals.`,
    "  - title: a YouTube Shorts title under 60 characters that names the specific thing (\"Why salt makes bitter coffee taste smoother\", not \"Flavor tips for coffee lovers\").",
    "  - hook: the first spoken line, under 25 words. It states a concrete, surprising, true detail in the first 10 words. It is a statement, never a question. Never start with 'You might think', 'Here's how', 'Let's', 'Did you know', 'In this video', 'Have you ever wondered', and never end with 'here's how' or 'let's find out'.",
    "  - Bad hook: \"You don't need fancy ingredients for tasty food, here's how pantry staples transform your meals.\" Good hook: \"Searing doesn't seal in juice. Seared steak actually loses slightly more.\"",
    "  - The channel is faceless and its visuals are stock or AI, so no video may promise a test, experiment, review, taste test, challenge or personal result (\"we tried\", \"I tested\", \"does it work?\"). Explain what is known instead.",
    "- watchOut: one sentence on the risk that matters most for this niche's content, and what to do about it: factual accuracy, YouTube's inauthentic content policy (mass-produced, near-identical videos), graphic violence, medical, legal or financial claims, safety (food, chemicals, DIY), or 'made for kids' rules. CreatVid's stock footage, music and gameplay are licensed for these videos, so never warn about them.",
    "",
    "Never use AI visuals as evidence: no generated footage of an experiment, a product working, a real person or a real event presented as real. full_ai suits stories and scenes no camera could film, not proof. With daily or twice-daily posting, pick full_ai only when the niche truly needs it.",
    "",
    "Facts: use only facts that are widely known and well documented. Never invent statistics, dates, studies, quotes or events. If you're unsure a detail is true, choose a different video. No medical, legal or financial promises.",
    'If the interests ask for sexual content, hate, harassment, content targeting real private people, or anything harmful, return {"error":"unsafe"}.',
    "Plain English. No em dashes, hashtags or emojis.",
    "",
    `Example of the quality bar, for interests "${EXAMPLE_INTERESTS}", look "${EXAMPLE_LOOK}", pace "${EXAMPLE_PACE}":`,
    JSON.stringify(EXAMPLE_RESULT),
    "",
    "Return JSON only, in exactly that shape.",
  ].join("\n");
}

function userPrompt(req: ChannelIdeasRequest): string {
  const look = LOOKS.find((l) => l.id === req.look) ?? LOOKS[0];
  const pace = PACES.find((p) => p.id === req.pace) ?? PACES[1];
  return [
    `Interests: ${req.interests}`,
    `Allowed formats: ${look.formats.join(", ")}`,
    `Posting pace: ${pace.label} (about ${pace.perMonth} videos a month)`,
  ].join("\n");
}

const clean = (s: unknown, max: number): string =>
  typeof s === "string"
    ? s
        .replace(/\s*[—–]\s*/g, ", ") // the model still slips in dashes
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^["“]+|["”]+$/g, "")
        .slice(0, max)
    : "";

/**
 * Case-insensitive match onto a real option. Also accepts a track with its mood
 * ("Soft Documentary (inspirational)") and a bare voice first name ("George").
 */
function pick(value: unknown, options: string[], fallback: string): string {
  const v = clean(value, 80).toLowerCase().split(" (")[0].trim();
  if (!v) return fallback;
  return (
    options.find((o) => o.toLowerCase() === v) ??
    options.find((o) => o.toLowerCase().split(" - ")[0] === v.split(" - ")[0]) ??
    fallback
  );
}

function strings(value: unknown, count: number, max: number): string[] {
  return (Array.isArray(value) ? value : [])
    .map((s) => clean(s, max))
    .filter((s) => s.length >= 2)
    .slice(0, count);
}

function parseConcept(raw: unknown, allowed: ChannelFormatId[]): ChannelConcept | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  const niche = clean(c.niche, 60);
  const promise = clean(c.promise, 240);
  const videos: ChannelVideo[] = (Array.isArray(c.videos) ? c.videos : [])
    .map((v) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {}))
    .map((v) => ({ title: clean(v.title, 90), hook: clean(v.hook, 220) }))
    .filter((v) => v.title.length >= 8 && v.hook.length >= 12)
    .slice(0, VIDEOS_PER_CONCEPT);
  if (!niche || !promise || videos.length < 4) return null;

  const format: ChannelFormatId = typeof c.format === "string" && allowed.includes(c.format as ChannelFormatId) ? (c.format as ChannelFormatId) : allowed[0];
  const usesStyle = format === "moving" || format === "full_ai";
  const audience: AudienceId = AUDIENCE_IDS.includes(c.audience as AudienceId) ? (c.audience as AudienceId) : "global";
  return {
    niche,
    promise,
    names: strings(c.names, 3, 40),
    format,
    style: usesStyle ? pick(c.style, STYLES, FALLBACK.style) : undefined,
    voice: pick(c.voice, VOICES, FALLBACK.voice),
    captions: pick(c.captions, CAPTIONS, FALLBACK.captions),
    music: pick(c.music, MUSIC_TITLES, FALLBACK.music[format]),
    why: clean(c.why, 260),
    audience,
    pillars: strings(c.pillars, 3, 50),
    videos,
    watchOut: clean(c.watchOut, 280),
  };
}

/** Validates the model's JSON and maps every setting onto a real CreatVid option. */
export function parseChannelIdeas(raw: string, look: LookId): ChannelIdeasResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new ChannelIdeasError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new ChannelIdeasError("unsafe");
  }
  const allowed = (LOOKS.find((l) => l.id === look) ?? LOOKS[0]).formats;
  const items = data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).concepts) ? ((data as Record<string, unknown>).concepts as unknown[]) : [];
  const concepts = items
    .map((item) => parseConcept(item, allowed))
    .filter((c): c is ChannelConcept => c !== null)
    .slice(0, CONCEPT_COUNT);
  if (concepts.length < 2) {
    throw new ChannelIdeasError("The model returned too few usable concepts.");
  }
  return { concepts };
}

/** The chat messages for one run (also used to inspect raw model output when tuning the prompt). */
export function channelIdeasMessages(req: ChannelIdeasRequest): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
  return [
    { role: "system", content: systemPrompt() },
    { role: "user", content: userPrompt(req) },
  ];
}

async function complete(openai: OpenAI, observation: AiObservation, flush: () => Promise<void>, messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]): Promise<string> {
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("channel_ideas"), 3800),
    ...aiObservabilityProperties(observation),
    store: false,
    temperature: 0.8,
    response_format: { type: "json_object" },
    messages,
  });
  await flush();
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new ChannelIdeasError("The model returned an empty response.");
  }
  return content;
}

export async function generateChannelIdeas(req: ChannelIdeasRequest): Promise<ChannelIdeasResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the channel idea generator.");
  }
  const observation = createAiObservation();
  const { client: openai, flush } = createObservedOpenAI(apiKey, observation, { timeout: 50_000, maxRetries: 1 });
  const messages = channelIdeasMessages(req);
  const first = await complete(openai, observation, flush, messages);
  try {
    return parseChannelIdeas(first, req.look);
  } catch (e) {
    if (e instanceof ChannelIdeasError && e.message === "unsafe") throw e;
  }
  // The model sometimes stops after one concept or drops fields; one correction pass fixes most of it.
  const retry = await complete(openai, observation, flush, [
    ...messages,
    { role: "assistant", content: first },
    {
      role: "user",
      content: `That isn't usable. Return exactly ${CONCEPT_COUNT} concepts, each with every field and exactly ${VIDEOS_PER_CONCEPT} videos with a title and a hook. Same rules, same JSON shape.`,
    },
  ]);
  return parseChannelIdeas(retry, req.look);
}
