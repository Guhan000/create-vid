import OpenAI from "openai";
import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import {
  BIO_COUNT,
  BIO_EMOJI_OPTIONS,
  BIO_GOALS,
  BIO_MINIMAL_MAX,
  BIO_PLATFORM_BY_ID,
  BIO_STYLES,
  BIO_STYLE_BY_ID,
  BIO_TONES,
  EXAMPLE_BIOS,
  EXAMPLE_BIO_FACTS,
  EXAMPLE_BIO_TOPIC,
  bioLength,
  type BioEmojiId,
  type BioGoalId,
  type BioPlatformId,
  type BioStyleId,
  type BioToneId,
  type GeneratedBio,
} from "@/lib/content/bios";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free Bio Generator (/tools/bio-generator). Uses the same
// OpenAI key and model as the video script writer, unless OPENAI_BIOS_MODEL
// overrides it for this tool alone. Short limits (TikTok's 80 characters) make
// the model overshoot now and then, so styles that come back too long get one
// rewrite pass before the request gives up.

export type BioRequest = {
  topic: string;
  facts: string;
  platform: BioPlatformId;
  tone: BioToneId;
  goal: BioGoalId;
  emoji: BioEmojiId;
};

export class BioGenerationError extends Error {}

function maxFor(style: BioStyleId, platform: BioPlatformId): number {
  return style === "minimal" ? BIO_MINIMAL_MAX : BIO_PLATFORM_BY_ID[platform].limit;
}

function systemPrompt(platform: BioPlatformId): string {
  const p = BIO_PLATFORM_BY_ID[platform];
  return [
    `You write ${p.name} profile bios: the short text under the name on a creator's or small business's profile.`,
    "A stranger lands on the profile after one video and decides in about two seconds whether to follow. The bio has to tell them what the account posts, who it's for or why it's worth following, and, if the user wants one, the next step.",
    "Profile search matches the words in a bio, so say the topic in the words people actually search for.",
    "",
    "Write exactly one bio for each of these styles, in this order:",
    ...BIO_STYLES.map((s) => `- ${s.id}: ${s.rule}`),
    "",
    "Rules for every bio:",
    `- At most ${p.target} characters, counting spaces and line breaks; the minimal style ${BIO_MINIMAL_MAX} at most. ${p.name}'s field takes ${p.limit} and nothing more.`,
    "- Use only facts the user gave. Never invent a name, location, credential, job, award, follower count, posting schedule, result or price. If no facts are given, write bios that need none.",
    "- About this account only: no bio could be pasted onto a different account unchanged.",
    "- Make the six genuinely different: no fact or phrase in more than three of them.",
    "- No hashtags, no @mentions, no URLs, no 'link in bio', no 'follow me' or 'follow for more'.",
    "- No em dashes, no vertical bars, no ALL CAPS words, no 'fancy font' Unicode letters.",
    "- No empty hype: 'unlock', 'elevate', 'level up', 'game-changer', 'living my best life', 'vibes', 'journey', 'passionate about'.",
    "- No medical, legal or financial promises. No content that sexualizes minors, targets a real private person or encourages harm. If the description itself asks for that, return {\"error\":\"unsafe\"}.",
    "- Use a line break (\\n) only in the lines style.",
    "- Write in the language of the user's description.",
    "",
    `Example of the quality bar, for "${EXAMPLE_BIO_TOPIC}" with the facts "${EXAMPLE_BIO_FACTS}", a friendly tone, the goal of follows and no emojis:`,
    JSON.stringify({ bios: EXAMPLE_BIOS[platform] }),
    "",
    `Return JSON only: {"bios":[{"style":"<style id>","text":"..."}]} with ${BIO_COUNT} items.`,
  ].join("\n");
}

function userPrompt(req: BioRequest): string {
  const tone = BIO_TONES.find((t) => t.id === req.tone) ?? BIO_TONES[0];
  const goal = BIO_GOALS.find((g) => g.id === req.goal) ?? BIO_GOALS[0];
  const emoji = BIO_EMOJI_OPTIONS.find((e) => e.id === req.emoji) ?? BIO_EMOJI_OPTIONS[0];
  return [
    `What the account posts, and for whom: ${req.topic}`,
    `Facts the user gave (the only facts you may use): ${req.facts || "none"}`,
    `Tone: ${tone.label}. ${tone.rule}`,
    `Goal: ${goal.rule}`,
    `Emojis: ${emoji.rule}`,
  ].join("\n");
}

/** Normalizes one bio: no dashes, bars, hashtags or URLs, tidy spacing, at most three lines. */
function clean(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/\s*[—–|]\s*/g, ", ") // the model still slips in dashes and bars
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "$1")
    .replace(/https?:\/\/\S+/gi, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").replace(/^,\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 3)
    .join("\n")
    .replace(/^["“]+|["”]+$/g, "")
    .trim();
}

type Parsed = { bios: Map<BioStyleId, GeneratedBio>; tooLong: { style: BioStyleId; text: string }[] };

/** Validates the model's JSON; keeps one bio per known style that fits the platform. */
export function parseBios(raw: string, platform: BioPlatformId): Parsed {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new BioGenerationError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new BioGenerationError("unsafe");
  }
  const items = data && typeof data === "object" && "bios" in data && Array.isArray(data.bios) ? (data.bios as unknown[]) : [];
  const bios = new Map<BioStyleId, GeneratedBio>();
  const tooLong: Parsed["tooLong"] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const style = typeof rec.style === "string" && rec.style in BIO_STYLE_BY_ID ? (rec.style as BioStyleId) : null;
    const text = clean(rec.text);
    const key = text.toLowerCase();
    if (!style || bios.has(style) || text.length < 8 || seen.has(key)) continue;
    if (bioLength(text) > maxFor(style, platform)) {
      tooLong.push({ style, text });
      continue;
    }
    seen.add(key);
    bios.set(style, { style, text });
  }
  return { bios, tooLong };
}

async function complete(openai: OpenAI, system: string, user: string): Promise<string> {
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("bios"), 800),
    store: false,
    temperature: 0.7,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new BioGenerationError("The model returned an empty response.");
  }
  return content;
}

export async function generateBios(req: BioRequest): Promise<GeneratedBio[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the bio generator.");
  }
  const openai = createObservedOpenAI({ apiKey, timeout: 25_000, maxRetries: 1 });
  const system = systemPrompt(req.platform);
  const user = userPrompt(req);
  const first = parseBios(await complete(openai, system, user), req.platform);

  // One rewrite pass for styles that came back too long (or not at all).
  const missing = BIO_STYLES.filter((s) => !first.bios.has(s.id));
  if (missing.length > 0) {
    const notes = missing.map((s) => {
      const long = first.tooLong.find((t) => t.style === s.id);
      return long
        ? `- ${s.id}: "${long.text}" is ${bioLength(long.text)} characters; rewrite it in ${maxFor(s.id, req.platform) - 6} or fewer.`
        : `- ${s.id}: missing; write it.`;
    });
    try {
      const retry = parseBios(
        await complete(openai, system, [user, "", "Some bios didn't fit. Return only these styles, in the same JSON shape:", ...notes].join("\n")),
        req.platform,
      );
      const taken = new Set([...first.bios.values()].map((b) => b.text.toLowerCase()));
      for (const s of missing) {
        const bio = retry.bios.get(s.id);
        if (bio && !taken.has(bio.text.toLowerCase())) first.bios.set(s.id, bio);
      }
    } catch (e) {
      if (e instanceof BioGenerationError && e.message === "unsafe") throw e;
      // Otherwise keep what the first pass gave; the count check below decides.
    }
  }

  const bios = BIO_STYLES.flatMap((s) => first.bios.get(s.id) ?? []);
  if (bios.length < BIO_COUNT - 1) {
    throw new BioGenerationError("The model returned too few usable bios.");
  }
  return bios;
}
