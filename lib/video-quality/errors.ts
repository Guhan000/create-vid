import { stepErrorKind } from "@/lib/video-workflow/errors";

/** Permanent content/quality failures require a new candidate, not blind workflow retries. */
export function isVideoQualityFailure(error: unknown): boolean {
  // A rejection caused only by a reviewer outage is explicitly retriable.
  if (stepErrorKind(error) === "retriable") return false;
  return error instanceof Error && /^(Video quality rejected|Visual quality rejected|Visual continuity anchor has not passed|Existing anchor is pending review|No safe phrase-aligned edit|Shot editing requires|Shot editing needs|Narration exceeds|Clip is too short|An edited shot is missing|Edit decisions do not match)/.test(error.message);
}
