/**
 * Translate raw pipeline failures (provider JSON, step names, stack-ish text)
 * into a message a creator can act on. The raw text is logged server-side;
 * the short code lets support match a card to those logs.
 */
import { QUEUE_TIMEOUT_CODE, QUEUE_TIMEOUT_REASON } from "./queue";

type FailureRule = { code: string; test: RegExp; message: string };

const REFUNDED = "Your credits have been refunded.";

const RULES: FailureRule[] = [
  {
    // Before provider_timeout: a queue wait is not a provider failure.
    code: QUEUE_TIMEOUT_CODE,
    test: new RegExp(`\\b${QUEUE_TIMEOUT_CODE}\\b`),
    message: QUEUE_TIMEOUT_REASON,
  },
  {
    code: "content_filtered",
    test: /content filter|\bnsfw\b|flagged as sensitive|\bE005\b|declined this script request|safety (?:filter|checker|system)/i,
    message: "Your topic was blocked by our AI provider's content filter. Try rephrasing the prompt.",
  },
  {
    code: "stock_no_match",
    test: /No stock video match found/i,
    message: "We couldn't find stock footage for one of the scenes. Try a more concrete topic, or switch to AI visuals.",
  },
  {
    code: "stock_busy",
    test: /Stock video search was interrupted|(?:Pexels|Pixabay) video search failed: 429/i,
    message: "Stock footage search is busy right now. Please try again in a few minutes.",
  },
  {
    code: "narration_timing",
    test: /Narration could not fit|Narration timing|Narration exceeds|could not fit the selected locale/i,
    message: "The narration couldn't be fitted to the selected length. Try a simpler topic or a different duration.",
  },
  {
    code: "lip_sync_timing",
    test: /lip-sync clip|Presenter clip needs excessive|Presenter MP4 truncates/i,
    message: "A scene's speech couldn't be matched to its talking clip. Try a shorter script or a different voice.",
  },
  {
    code: "voice_unavailable",
    test: /elevenlabs|quota_exceeded|voice_not_found|text-to-speech|Speech-to-text/i,
    message: "Voice generation is temporarily unavailable. Please try again shortly.",
  },
  {
    code: "visual_quality",
    test: /Video quality rejected|Visual quality rejected|Clip is too short/i,
    message: "The generated visuals didn't pass our quality checks. Please try again, or adjust the prompt.",
  },
  {
    code: "render_failed",
    test: /Lambda render|remotion|render did not complete|Scene-video render/i,
    message: "Rendering the final video failed. Please try again.",
  },
  {
    code: "provider_timeout",
    test: /timed out|still running after|TimeoutError|aborted/i,
    message: "An AI provider took too long to respond. Please try again in a few minutes.",
  },
  {
    code: "provider_unavailable",
    test: /Replicate|P-Video|Flux/i,
    message: "Our image/video provider is having trouble right now. Please try again shortly.",
  },
];

export function userFacingFailureMessage(raw: string): string {
  const rule = RULES.find((candidate) => candidate.test.test(raw));
  const message = rule?.message ?? "Something went wrong while generating your video. Please try again.";
  return `${message} ${REFUNDED} (code: ${rule?.code ?? "generation_failed"})`;
}
