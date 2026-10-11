import type { SocialPlatformId } from "@/lib/types/database";

function enabled(name: string): boolean {
  return process.env[name]?.trim().toLowerCase() === "true";
}

function betaUsers(name: string): Set<string> {
  return new Set(
    (process.env[name] ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
}

export function isSocialPlatformEnabled(
  platform: SocialPlatformId,
  userId?: string,
): boolean {
  if (platform === "youtube") return true;
  const prefix = platform === "instagram" ? "INSTAGRAM" : "TIKTOK";
  if (enabled(`SOCIAL_${prefix}_ENABLED`)) return true;
  return Boolean(userId && betaUsers(`SOCIAL_${prefix}_BETA_USER_IDS`).has(userId));
}

export function socialPlatformAvailability(userId?: string): Record<SocialPlatformId, boolean> {
  return {
    youtube: true,
    instagram: isSocialPlatformEnabled("instagram", userId),
    tiktok: isSocialPlatformEnabled("tiktok", userId),
  };
}
