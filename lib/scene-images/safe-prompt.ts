import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import { textModel, textRequestOptions } from "@/lib/video-script/model-config";
import { isContentModerationMessage } from "@/lib/video-workflow/errors";

/** True when the image provider's safety filter rejected the prompt or output. */
export function isImageModerationRejection(error: unknown): boolean {
  return error instanceof Error && isContentModerationMessage(error.message);
}

const MAX_PROMPT_CHARS = 6000;

/**
 * Rewrite one flagged scene image prompt into neutral wording that keeps the
 * scene's purpose, subject, setting, style and continuity directions. Safety
 * filters judge the wording, so the same prompt is rejected every time; one
 * rewrite saves the video, and a second rejection still fails it.
 */
export async function rewriteFlaggedImagePrompt(prompt: string): Promise<string> {
  const client = createObservedOpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 60_000, maxRetries: 1 });
  const response = await client.chat.completions.create({
    ...textRequestOptions(textModel("video_script"), 1500),
    store: false,
    response_format: { type: "json_schema", json_schema: {
      name: "safe_image_prompt_v1", strict: true,
      schema: { type: "object", additionalProperties: false, required: ["prompt"],
        properties: { prompt: { type: "string" } } },
    } },
    messages: [
      { role: "system", content: [
        "An image model's safety filter rejected this prompt for one scene of a short-form video. Return JSON with a rewritten prompt.",
        "Depict the same story beat: same subject, setting, action intent, mood, composition and visual style.",
        "Neutralize anything a safety filter could read as graphic violence, gore, injury detail, weapons aimed at people, sexual or suggestive content, nudity, self-harm, drug use, minors in risky situations, real public figures, or hateful symbols. Imply intense moments through reaction, lighting or aftermath instead of showing them.",
        "Keep every style, continuity, framing and 'no text/no logo' instruction from the original unchanged. Do not add new subjects, text or story events.",
      ].join("\n") },
      { role: "user", content: JSON.stringify({ prompt }) },
    ],
  });
  const choice = response.choices[0];
  if (choice?.message.refusal || choice?.finish_reason !== "stop" || !choice.message.content) {
    throw new Error("Could not rewrite the flagged image prompt.");
  }
  let rewritten: unknown;
  try { rewritten = (JSON.parse(choice.message.content) as { prompt?: unknown }).prompt; }
  catch { throw new Error("Flagged image prompt rewrite was invalid."); }
  if (typeof rewritten !== "string" || !rewritten.trim() || rewritten.trim() === prompt.trim()) {
    throw new Error("Flagged image prompt rewrite was empty or unchanged.");
  }
  return rewritten.trim().slice(0, MAX_PROMPT_CHARS);
}
