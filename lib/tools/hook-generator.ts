import { aiObservabilityProperties, createAiObservation, createObservedOpenAI } from "@/lib/analytics/posthog-ai";
import {
  EXAMPLE_HOOKS,
  EXAMPLE_TOPIC,
  HOOK_COUNT,
  HOOK_NICHES,
  HOOK_PATTERNS,
  HOOK_TONES,
  PATTERN_BY_ID,
  type GeneratedHook,
  type HookNicheId,
  type HookPatternId,
  type HookToneId,
} from "@/lib/content/hooks";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free Viral Hook Generator (/tools/hook-generator). Uses
// the same OpenAI key and model as the video script writer, unless
// OPENAI_HOOKS_MODEL overrides it for this tool alone.

export type HookRequest = { topic: string; niche: HookNicheId; tone: HookToneId };

export class HookGenerationError extends Error {}

function systemPrompt(): string {
  return [
    "You write the opening line (the hook) for vertical short-form videos: YouTube Shorts, TikTok, Instagram Reels.",
    "A hook is spoken in the first 1-3 seconds by a narrator, and a few words of it appear as on-screen text on the first frame.",
    "",
    "Write exactly one hook for each of these patterns, in this order:",
    ...HOOK_PATTERNS.map((p) => `- ${p.id}: ${p.rule}`),
    "",
    "Rules for every hook:",
    "- 6 to 20 words. The surprising part must come within the first 10 words (about 3 seconds spoken). Plain words a 12-year-old knows.",
    "- About the viewer's topic only. Specific to it: no hook could be pasted onto a different topic unchanged.",
    "- The video must be able to deliver what the hook promises. No bait the topic can't pay off.",
    "- Never invent statistics, percentages, quotes, studies or events. Use numbers only if they are widely known facts or clearly the creator's own (\"I tried this for 30 days\"). If you are not sure a fact is true, write a hook that doesn't depend on it.",
    "- Myth vs fact and contrarian hooks must be correct: only call something a myth if it really is one. Don't state why a company, person or group does something unless it's well documented; ask it as a question instead.",
    "- For the number pattern, prefer numbers that come from the topic or the creator (\"7 dinners\", \"in 60 minutes\", \"in 1932\", \"for 30 days\"). Never estimate a percentage or a rate.",
    "- Concrete beats abstract: name a specific object, moment, place or result the viewer can picture. Avoid filler words like 'drama', 'chaos', 'secret', 'game-changer', 'hack'.",
    "- No em dashes. No rhetorical 'Wait,' or 'Ever wondered' openers.",
    "- No hashtags, emojis, quotation marks around the whole line, or ALL CAPS words.",
    "- Never start with: 'Did you know', 'In this video', 'Hey guys', 'Welcome back', 'Have you ever wondered'.",
    "- No medical, legal or financial promises (cures, guaranteed returns). No content that sexualizes minors, targets real private people, or encourages harm. If the topic itself asks for that, return {\"error\":\"unsafe\"}.",
    "",
    "onScreen: 2 to 6 words of overlay text for the first frame. It must add something the spoken line doesn't say yet (a punchline, a twist, a number, a question), never a label or summary like 'X explained', 'X myth busted' or 'Why X?'.",
    "",
    `Example of the quality bar, for the topic "${EXAMPLE_TOPIC}":`,
    JSON.stringify({ hooks: EXAMPLE_HOOKS }),
    "",
    `Return JSON only: {"hooks":[{"pattern":"<pattern id>","line":"...","onScreen":"..."}]} with ${HOOK_COUNT} items.`,
  ].join("\n");
}

function userPrompt(req: HookRequest): string {
  const niche = HOOK_NICHES.find((n) => n.id === req.niche)?.label ?? "Any niche";
  const tone = HOOK_TONES.find((t) => t.id === req.tone);
  return [
    `Topic: ${req.topic}`,
    `Niche: ${niche}`,
    `Tone: ${tone?.label ?? "Bold"}. ${tone?.rule ?? ""}`,
  ].join("\n");
}

const clean = (s: unknown, max: number): string =>
  typeof s === "string"
    ? s
        .replace(/\s*[—–]\s*/g, ", ") // the model still slips in dashes; they read badly in captions
        .replace(/\s+/g, " ")
        .replace(/^["“]+|["”]+$/g, "")
        .trim()
        .slice(0, max)
    : "";

/** Validates the model's JSON; keeps one hook per known pattern, in the canonical order. */
export function parseHooks(raw: string): GeneratedHook[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new HookGenerationError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new HookGenerationError("unsafe");
  }
  const items = data && typeof data === "object" && "hooks" in data && Array.isArray(data.hooks) ? (data.hooks as unknown[]) : [];
  const byPattern = new Map<HookPatternId, GeneratedHook>();
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const pattern = typeof rec.pattern === "string" && rec.pattern in PATTERN_BY_ID ? (rec.pattern as HookPatternId) : null;
    const line = clean(rec.line, 220);
    const onScreen = clean(rec.onScreen, 60);
    if (!pattern || byPattern.has(pattern) || line.split(" ").length < 4) continue;
    byPattern.set(pattern, { pattern, line, onScreen });
  }
  const hooks = HOOK_PATTERNS.flatMap((p) => byPattern.get(p.id) ?? []);
  if (hooks.length < HOOK_COUNT - 2) {
    throw new HookGenerationError("The model returned too few usable hooks.");
  }
  return hooks;
}

export async function generateHooks(req: HookRequest): Promise<GeneratedHook[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the hook generator.");
  }
  const observation = createAiObservation();
  const { client: openai, flush } = createObservedOpenAI(apiKey, observation, { timeout: 25_000, maxRetries: 1 });
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("hooks"), 900),
    ...aiObservabilityProperties(observation),
    store: false,
    temperature: 0.8,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt() },
      { role: "user", content: userPrompt(req) },
    ],
  });
  await flush();
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new HookGenerationError("The model returned an empty response.");
  }
  return parseHooks(content);
}
