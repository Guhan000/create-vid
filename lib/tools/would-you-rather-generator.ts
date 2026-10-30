import OpenAI from "openai";
import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import {
  EXAMPLE_WYR_SET,
  EXAMPLE_WYR_TOPIC,
  EXAMPLE_WYR_VIBE,
  WYR_COUNT,
  WYR_OPTION_MAX,
  WYR_TESTS,
  WYR_VIBES,
  WYR_VIBE_BY_ID,
  type WyrQuestion,
  type WyrVibeId,
} from "@/lib/content/would-you-rather";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free Would You Rather Generator
// (/tools/would-you-rather-generator). Uses the same OpenAI key and model as
// the video script writer, unless OPENAI_WOULD_YOU_RATHER_MODEL overrides it
// for this tool alone. The tool's Shuffle never calls this: it draws from the
// written list in the browser.

export type WyrRequest = { topic: string; vibe: WyrVibeId };

export class WyrGenerationError extends Error {}

function systemPrompt(): string {
  return [
    "You write \"would you rather\" questions for games, classrooms and short videos.",
    "Each question is two options. Write each option as a verb phrase that completes \"Would you rather ...\" and also reads on its own, because each option is printed alone on half of a card.",
    "",
    "A good question passes all four tests:",
    ...WYR_TESTS.map((t) => `- ${t.name}: ${t.rule}`),
    "",
    "Rules:",
    `- Exactly ${WYR_COUNT} questions, all about the user's topic, each one different in what it asks.`,
    `- Each option at most ${WYR_OPTION_MAX - 10} characters. No "would you rather" inside the options, no "or" joining the two, no trailing question mark.`,
    "- Start each option lowercase unless it begins with a proper noun.",
    "- Never mention real private people. Never make fun of a group of people, bodies, illness, disability, religion or nationality.",
    "- No sexual content, no drugs, no self-harm, no dangerous stunts, no gore. \"Gross\" means mildly icky at most.",
    "- No invented statistics or claims about what most people pick.",
    "- If the topic itself asks for anything above, return {\"error\":\"unsafe\"}.",
    "- Write in the language of the user's topic.",
    "",
    `Example of the quality bar, for the topic "${EXAMPLE_WYR_TOPIC}" with the ${WYR_VIBE_BY_ID[EXAMPLE_WYR_VIBE].label.toLowerCase()} vibe:`,
    JSON.stringify({ questions: EXAMPLE_WYR_SET.slice(0, 4) }),
    "",
    `Return JSON only: {"questions":[{"a":"...","b":"..."}]} with ${WYR_COUNT} items.`,
  ].join("\n");
}

function userPrompt(req: WyrRequest): string {
  const vibe = WYR_VIBES.find((v) => v.id === req.vibe) ?? WYR_VIBES[0];
  return [`Topic: ${req.topic}`, `Vibe: ${vibe.label}. ${vibe.rule}`].join("\n");
}

/** One option, normalized: no lead-in, no trailing punctuation, no dashes. */
function cleanOption(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let text = raw.replace(/\s+/g, " ").trim();
  // Quotes around the whole option go; a quote inside it ("say “excuse me”") stays.
  if (/^["“]/.test(text) && /["”]$/.test(text)) text = text.slice(1, -1).trim();
  return text
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/^(would you rather|wyr)\s*/i, "")
    .replace(/^(or|a\)|b\)|a:|b:)\s+/i, "")
    .replace(/[\s?!,;:]+$/g, "")
    .replace(/(?<![.].)[.]+$/, "")
    .trim();
}

/** Validates the model's JSON; keeps distinct questions whose options fit the card. */
export function parseQuestions(raw: string): WyrQuestion[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new WyrGenerationError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new WyrGenerationError("unsafe");
  }
  const items = data && typeof data === "object" && "questions" in data && Array.isArray(data.questions) ? (data.questions as unknown[]) : [];
  const out: WyrQuestion[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const a = cleanOption(rec.a);
    const b = cleanOption(rec.b);
    if (a.length < 3 || b.length < 3 || a.length > WYR_OPTION_MAX || b.length > WYR_OPTION_MAX) continue;
    if (a.toLowerCase() === b.toLowerCase()) continue;
    const key = `${a}|${b}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ a, b });
    if (out.length === WYR_COUNT) break;
  }
  return out;
}

async function complete(openai: OpenAI, system: string, user: string): Promise<string> {
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("would_you_rather"), 1200),
    store: false,
    temperature: 0.9,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new WyrGenerationError("The model returned an empty response.");
  }
  return content;
}

export async function generateWouldYouRather(req: WyrRequest): Promise<WyrQuestion[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the would you rather generator.");
  }
  const openai = createObservedOpenAI({ apiKey, timeout: 25_000, maxRetries: 1 });
  const questions = parseQuestions(await complete(openai, systemPrompt(), userPrompt(req)));
  if (questions.length < WYR_COUNT - 3) {
    throw new WyrGenerationError("The model returned too few usable questions.");
  }
  return questions;
}
