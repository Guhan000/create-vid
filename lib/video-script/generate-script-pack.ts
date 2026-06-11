import OpenAI from "openai";
import { parseVideoScriptPack } from "./parse-script-pack";
import { requiredSceneCount, type ScriptPackDuration } from "./scene-count";
import type { VideoScriptPack } from "./types";
import { buildVideoStylePrompt, getVideoStyleLabel } from "@/lib/video-styles/catalog";

const MODEL = "gpt-4o-mini";

function stripJsonFences(text: string): string {
  const t = text.trim();
  const m = /^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i.exec(t);
  if (m?.[1]) {
    return m[1].trim();
  }
  return t;
}

function buildSystemPrompt(
  sceneCount: number,
  durationSeconds: number,
  visualMode: "generated" | "stock",
): string {
  const wordRange =
    durationSeconds === 30
      ? "70-85"
      : durationSeconds === 60
        ? "140-165"
        : "210-240";
  return [
    "You write structured short-form vertical video (TikTok, Reels, YouTube Shorts) scripts.",
    "Output MUST be a single valid JSON object only: no markdown, no code fences, no text before or after the JSON.",
    "The JSON shape is exactly:",
    visualMode === "stock"
      ? '{"title":string,"fullVoiceoverScript":string,"scenes":[{"index":number,"voiceover":string,"imagePrompt":string,"stockSearchQuery":string}]}'
      : '{"title":string,"fullVoiceoverScript":string,"scenes":[{"index":number,"voiceover":string,"imagePrompt":string}]}',
    `Rules:`,
    `- scenes: exactly ${sceneCount} objects, with index 1 through ${sceneCount} in order.`,
    `- fullVoiceoverScript: one continuous narration suitable for voiceover/TTS (~${durationSeconds}s when read aloud at a natural short-form pace: clear, conversational, contractions where natural).`,
    `- Keep fullVoiceoverScript around ${wordRange} spoken words. Do not exceed this range unless the user explicitly provided a longer script in script mode.`,
    `- Each scene voiceover is one beat of that narration; read in order they must flow naturally.`,
    `- imagePrompt: write a rich English prompt for one cinematic video frame that supports that beat; describe subject, action, environment, lighting, lens/composition, depth, and mood; make it motion-friendly for a moving-image edit; no on-image text, captions, UI, or watermarks unless the user explicitly asked for text in frame.`,
    visualMode === "stock"
      ? `- stockSearchQuery: write 2-6 plain English keywords for stock-video search; use concrete searchable nouns/actions/places only, under 100 characters; avoid camera jargon, style words, brand names, and full sentences.`
      : null,
    `- Visual continuity is mandatory: all imagePrompts must feel like consecutive frames from one coherent video, not unrelated stock images.`,
    `- Establish reusable continuity anchors in scene 1, then repeat them where relevant: main subject description, wardrobe, color palette, era, location motifs, lens language, lighting direction, and material/illustration style.`,
    `- If a recurring person, character, object, or place appears, describe it consistently in every relevant imagePrompt using the same key traits.`,
    `- Title: short, scroll-stopping, no clickbait lies.`,
    `- Keep language natural for spoken voiceover; avoid bullet symbols and meta stage directions unless essential.`,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildUserPrompt(params: {
  prompt: string;
  scriptMode: boolean;
  durationSeconds: ScriptPackDuration;
  videoStyle: string | null;
  sceneCount: number;
  visualMode: "generated" | "stock";
}): string {
  const stylePrompt = buildVideoStylePrompt(params.videoStyle);
  const styleLabel = getVideoStyleLabel(params.videoStyle);
  const styleLine = stylePrompt
    ? [
        stylePrompt,
        `Every imagePrompt must explicitly preserve the ${styleLabel ?? "selected"} style and the same continuity anchors across the sequence.`,
      ].join(" ")
    : "No specific visual style was chosen; use cohesive cinematic imagery that fits the topic.";
  const continuityLine =
    params.visualMode === "stock"
      ? "For stock mode, keep the visual plan coherent across scenes, but make stockSearchQuery broad enough to find real footage. Prefer searchable scene subjects and actions over exact generated-image details."
      : "Before writing scene prompts, mentally define a visual bible for the whole video: recurring subject traits, setting motifs, palette, lighting, lens, texture, and mood. Bake those details into each imagePrompt so generated images continue from one another.";

  if (params.scriptMode) {
    return [
      `The user already wrote their full voiceover script. Preserve their meaning and wording; you may only fix obvious typos, punctuation, and light line breaks for clarity — do not rewrite in a different voice.`,
      `Split that script across exactly ${params.sceneCount} scenes for pacing and visuals. Each scene's "voiceover" is a segment; together they should cover the full script with no major omissions.`,
      `Target total spoken length when read aloud: about ${params.durationSeconds} seconds (short-form pacing).`,
      styleLine,
      continuityLine,
      "",
      "USER SCRIPT (source of truth for spoken content):",
      params.prompt.trim(),
    ].join("\n");
  }

  return [
    `Write from this creative brief. Target spoken runtime ~${params.durationSeconds} seconds (short-form).`,
    `Use exactly ${params.sceneCount} scenes.`,
    styleLine,
    continuityLine,
    "",
    "CREATIVE BRIEF:",
    params.prompt.trim(),
  ].join("\n");
}

/**
 * Calls OpenAI (gpt-4o-mini) and returns a validated {@link VideoScriptPack}.
 */
export async function generateVideoScriptPack(params: {
  prompt: string;
  scriptMode: boolean;
  durationSeconds: ScriptPackDuration;
  videoStyle: string | null;
  visualMode?: "generated" | "stock";
}): Promise<VideoScriptPack> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for script generation.");
  }

  const sceneCount = requiredSceneCount(params.durationSeconds);
  const visualMode = params.visualMode ?? "generated";
  const openai = new OpenAI({ apiKey });

  const completion = await openai.chat.completions.create({
    model: MODEL,
    temperature: 0.55,
    max_tokens: 4096,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: buildSystemPrompt(sceneCount, params.durationSeconds, visualMode),
      },
      {
        role: "user",
        content: buildUserPrompt({
          ...params,
          sceneCount,
          visualMode,
        }),
      },
    ],
  });

  const content = completion.choices[0]?.message?.content;
  if (!content?.trim()) {
    throw new Error("OpenAI returned an empty script response.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonFences(content));
  } catch {
    throw new Error("OpenAI returned non-JSON content.");
  }

  return parseVideoScriptPack(parsed, sceneCount);
}
