import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";
import { isContentModerationMessage } from "@/lib/video-workflow/errors";

/** True when the video provider's safety filter rejected the prompt, inputs or output. */
export function isVideoModerationRejection(error: unknown): boolean {
  return error instanceof Error && isContentModerationMessage(error.message);
}

const MAX_PROMPT_CHARS = 6000;

/**
 * Rewrite one flagged video-clip prompt into neutral wording that keeps the
 * shot: the same beat, people, place, camera, sound and style, and every
 * spoken line in `keepExactly` word for word (the clip is checked against
 * them). Safety filters judge the wording, so the same prompt is rejected
 * every time; one rewrite usually saves the shot. Throws when the model
 * refuses, returns nothing new, or drops a line that must stay.
 */
export async function rewriteFlaggedVideoPrompt(prompt: string, keepExactly: readonly string[] = []): Promise<string> {
  const client = createObservedOpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 60_000, maxRetries: 1 });
  const response = await client.chat.completions.create({
    ...textRequestOptions(textModel("video_script"), 2000),
    store: false,
    response_format: { type: "json_schema", json_schema: {
      name: "safe_video_prompt_v1", strict: true,
      schema: { type: "object", additionalProperties: false, required: ["prompt"],
        properties: { prompt: { type: "string" } } },
    } },
    messages: [
      { role: "system", content: [
        "A video model's safety filter rejected this prompt for one shot of a short film, often by mistake (a cartoon, a family comedy, a playful chase). Return JSON with a rewritten prompt.",
        "Depict the same story beat: same characters, setting, action intent, mood, framing and visual style.",
        "Neutralize any word a safety filter could read as violence, crime, weapons, injury, danger, fighting, threats, sexual or suggestive content, nudity, self-harm, drugs, minors at risk, real public figures or hate. Use gentle, playful equivalents (a heist becomes a sneaky snack mission; a fight becomes a playful tussle) and imply intense moments through reaction or expression.",
        "Keep the structure and every instruction about the first frame, references, timing, camera, sound, music, speech and style unchanged.",
        "The video model's own prompt enhancer is off for this retry, so make the shot vivid in its place: concrete physical motion, each visible character's facial expression and body language, the light and the camera's movement, in plain cinematic language. Keep it about as long as the original plus at most a few short sentences.",
        "Every quoted or tagged spoken line (inside quotes or <d>…</d>) stays exactly as written, character for character, with its tags. Do not add new characters, lines, text or story events.",
      ].join("\n") },
      { role: "user", content: JSON.stringify({ prompt, keepExactly }) },
    ],
  });
  const choice = response.choices[0];
  if (choice?.message.refusal || choice?.finish_reason !== "stop" || !choice.message.content) {
    throw new Error("Could not rewrite the flagged video prompt.");
  }
  let rewritten: unknown;
  try { rewritten = (JSON.parse(choice.message.content) as { prompt?: unknown }).prompt; }
  catch { throw new Error("Flagged video prompt rewrite was invalid."); }
  if (typeof rewritten !== "string" || !rewritten.trim() || rewritten.trim() === prompt.trim()) {
    throw new Error("Flagged video prompt rewrite was empty or unchanged.");
  }
  const result = rewritten.trim().slice(0, MAX_PROMPT_CHARS);
  const dropped = keepExactly.filter((line) => line.trim() && !result.includes(line.trim()));
  if (dropped.length) throw new Error(`Flagged video prompt rewrite changed ${dropped.length} spoken line(s).`);
  return result;
}
