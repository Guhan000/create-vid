import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import {
  EXAMPLE_ASPECT,
  EXAMPLE_IDEA,
  EXAMPLE_LOOK,
  EXAMPLE_PROMPTS,
  EXAMPLE_SECONDS,
  EXAMPLE_TARGET,
  FILLER_WORDS,
  LOOK_BY_ID,
  PROMPT_ASPECTS,
  PROMPT_CHAR_BUDGET,
  TARGET_BY_ID,
  promptLength,
  type GeneratedPrompt,
  type LookId,
  type PromptAspect,
  type PromptSeconds,
  type TargetId,
} from "@/lib/content/video-prompts";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";

// Server side of the free AI Video Prompt Generator
// (/tools/ai-video-prompt-generator). Same OpenAI key and model as the other
// free tools (OPENAI_SCRIPT_MODEL, else the default), unless
// OPENAI_VIDEO_PROMPTS_MODEL overrides it for this tool alone. Nothing is
// stored (store: false, and the route doesn't log inputs).

export type VideoPromptRequest = { idea: string; target: TargetId; look: LookId; aspect: PromptAspect; seconds: PromptSeconds; sound: boolean };

export class VideoPromptError extends Error {}

function systemPrompt(): string {
  return [
    "You write prompts for AI text-to-video models (Seedance, Kling, Wan, Grok Imagine, P-Video, Veo, Sora). Each prompt describes one continuous shot that a model can render in a single take.",
    "",
    "Write every prompt as one paragraph, in this order:",
    "1. Shot and camera: the shot size and where the camera is, and how it moves (push-in, tracking, orbit, crane up, handheld, locked-off...).",
    "2. Subject: who or what, with two or three specific things you could see.",
    "3. Action: what happens, in the order it happens, in present tense.",
    "4. Setting: a real place, a time of day and one specific detail.",
    "5. Light: where the light comes from.",
    "6. Style: the look in a few words.",
    'Then, only when sound is on, a new line starting "AUDIO:" with two to four concrete sounds. Any spoken line goes in double quotes after who says it, at most one short line per 5 seconds.',
    "",
    "Rules:",
    "- Concrete nouns and verbs. Never use filler words: " + FILLER_WORDS.map((w) => `"${w}"`).join(", ") + ".",
    "- One continuous shot per prompt: no cuts, no scene changes, no \"then we see\".",
    "- Original only: no real or famous people, no characters from films, games or comics, no brand names or logos. Describe an original look instead.",
    "- No readable text, signs or captions in the scene (models garble lettering), unless the idea is about a sign.",
    "- US places and details unless the idea says otherwise.",
    "- Write the prompts in English. If the idea asks for dialogue in another language, keep the quoted line in that language and say which language it's spoken in.",
    `- Each prompt stays under ${PROMPT_CHAR_BUDGET} characters.`,
    "- The three prompts must differ in camera approach (for example: follow the action, a reveal, a close detail), not just in wording.",
    '- If the idea asks for sexual content, minors in any unsafe situation, real people, graphic violence or gore, hate, or anything illegal, return {"error":"unsafe"}.',
    "",
    `Example. Idea: "${EXAMPLE_IDEA}". Model: ${TARGET_BY_ID[EXAMPLE_TARGET].label}. Look: ${LOOK_BY_ID[EXAMPLE_LOOK].label}. Frame: ${EXAMPLE_ASPECT}. Length: ${EXAMPLE_SECONDS} seconds. Sound: on.`,
    JSON.stringify({ prompts: EXAMPLE_PROMPTS }),
    "",
    'Return JSON only: {"prompts":[{"angle":"2-5 word name for the camera approach","prompt":"...","note":"one sentence on why this version works"}]} with exactly 3 prompts.',
  ].join("\n");
}

function userPrompt(req: VideoPromptRequest): string {
  const length = promptLength(req.seconds);
  const target = TARGET_BY_ID[req.target];
  const aspect = PROMPT_ASPECTS.find((a) => a.id === req.aspect) ?? PROMPT_ASPECTS[0];
  return [
    `Idea: ${req.idea}`,
    `Model: ${target.label}. ${target.rule}`,
    `Look: ${LOOK_BY_ID[req.look].label}. ${LOOK_BY_ID[req.look].rule}`,
    `Frame: ${aspect.label}. ${aspect.rule}`,
    `Length: ${req.seconds} seconds, so ${length.beats === 1 ? "one action beat" : `${length.beats} action beats`} and ${length.words[0]}-${length.words[1]} words per prompt${req.sound ? ", not counting the AUDIO line" : ""}.`,
    req.sound ? "Sound: on. End each prompt with the AUDIO line." : "Sound: off. No AUDIO line and no dialogue.",
  ].join("\n");
}

const tidy = (s: string): string =>
  s
    .replace(/\s*[—–]\s*/g, ", ") // the model still slips in dashes
    .replace(/[*#_]+/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[ \t]+/g, " ")
    .trim();

/** Keeps the paragraph and the AUDIO line on separate lines, everything else on one. */
function cleanPrompt(value: unknown, sound: boolean): string {
  if (typeof value !== "string") return "";
  const text = value.replace(/\r/g, "");
  const at = text.search(/\n?\s*AUDIO\s*:/i);
  const body = tidy((at >= 0 ? text.slice(0, at) : text).replace(/\s*\n\s*/g, " "));
  const audio = at >= 0 ? tidy(text.slice(at).replace(/^\s*AUDIO\s*:\s*/i, "").replace(/\s*\n\s*/g, " ")) : "";
  const joined = sound && audio ? `${body}\nAUDIO: ${audio}` : body;
  return joined.slice(0, PROMPT_CHAR_BUDGET);
}

const cleanLine = (value: unknown, max: number): string => (typeof value === "string" ? tidy(value.replace(/\s+/g, " ")).slice(0, max) : "");

/** Validates the model's JSON into three prompts. */
export function parseVideoPrompts(raw: string, sound: boolean): GeneratedPrompt[] {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new VideoPromptError("The model returned invalid JSON.");
  }
  if (data && typeof data === "object" && "error" in data) {
    throw new VideoPromptError("unsafe");
  }
  const list = data && typeof data === "object" && Array.isArray((data as { prompts?: unknown }).prompts) ? ((data as { prompts: unknown[] }).prompts) : [];
  const prompts = list
    .map((item) => {
      const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      return { angle: cleanLine(rec.angle, 48), prompt: cleanPrompt(rec.prompt, sound), note: cleanLine(rec.note, 220) };
    })
    .filter((p) => p.prompt.length >= 40)
    .map((p, i) => ({ ...p, angle: p.angle || `Version ${i + 1}` }));
  if (prompts.length < 2) {
    throw new VideoPromptError("The model returned too few prompts.");
  }
  return prompts.slice(0, 3);
}

export async function generateVideoPrompts(req: VideoPromptRequest): Promise<GeneratedPrompt[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey?.trim()) {
    throw new Error("Missing OPENAI_API_KEY for the video prompt generator.");
  }
  const openai = createObservedOpenAI({ apiKey, timeout: 40_000, maxRetries: 1 });
  const completion = await openai.chat.completions.create({
    ...textRequestOptions(textModel("video_prompts"), 1600),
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
    throw new VideoPromptError("The model returned an empty response.");
  }
  return parseVideoPrompts(content, req.sound);
}
