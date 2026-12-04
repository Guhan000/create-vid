import type {
  FacebookTargetSettings, InstagramTargetSettings, ThreadsTargetSettings, TikTokTargetSettings,
  XTargetSettings, YouTubeTargetSettings,
} from "@/lib/types/database";

/** One destination of a scheduled post, as the composer sends it. */
export type ScheduleTargetInput =
  | { platform: "youtube"; socialAccountId: string; settings: YouTubeTargetSettings }
  | { platform: "instagram"; socialAccountId: string; settings: InstagramTargetSettings }
  | { platform: "facebook"; socialAccountId: string; settings: FacebookTargetSettings }
  | { platform: "threads"; socialAccountId: string; settings: ThreadsTargetSettings }
  | { platform: "tiktok"; socialAccountId: string; settings: TikTokTargetSettings }
  | { platform: "x"; socialAccountId: string; settings: XTargetSettings };

/** Per-platform limits and required consents. Null when the target is valid. */
export function validateTarget(target: ScheduleTargetInput): string | null {
  if (!target.socialAccountId) return `Choose a ${target.platform} account.`;
  if (target.platform === "youtube") {
    const title = target.settings.title.trim();
    if (title.length < 3 || title.length > 100) return "YouTube titles must be between 3 and 100 characters.";
    if (target.settings.description.length > 5000) return "YouTube descriptions must be 5,000 characters or less.";
  }
  if (target.platform === "instagram" && target.settings.caption.length > 2200) return "Instagram captions must be 2,200 characters or less.";
  if (target.platform === "facebook") {
    if (target.settings.title.length > 255) return "Facebook Reel titles must be 255 characters or less.";
    if (target.settings.description.length > 5000) return "Facebook Reel descriptions must be 5,000 characters or less.";
  }
  if (target.platform === "threads" && target.settings.text.length > 500) return "Threads text must be 500 characters or less.";
  if (target.platform === "x") {
    if (target.settings.text.length > 280) return "X post text must be 280 characters or less.";
    if (target.settings.madeWithAi !== true) return "X requires the AI-generated media disclosure for CreatVid videos.";
  }
  if (target.platform === "tiktok") {
    if (!target.settings.privacyLevel) return "Choose TikTok visibility.";
    if (target.settings.caption.length > 2200) return "TikTok captions must be 2,200 characters or less.";
    if (!target.settings.consentedAt || Number.isNaN(Date.parse(target.settings.consentedAt))) return "Confirm TikTok publishing consent.";
    if (target.settings.brandContent && target.settings.privacyLevel === "SELF_ONLY") return "TikTok branded content cannot use Only me visibility.";
  }
  return null;
}
