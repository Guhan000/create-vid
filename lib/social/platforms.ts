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
  // X publishing code is kept, but X is not offered: it stays off regardless of env flags.
  if (platform === "x") return false;
  const prefix: Record<Exclude<SocialPlatformId, "youtube" | "x">, string> = {
    instagram: "INSTAGRAM",
    facebook: "FACEBOOK",
    threads: "THREADS",
    tiktok: "TIKTOK",
  };
  if (enabled(`SOCIAL_${prefix[platform]}_ENABLED`)) return true;
  return Boolean(userId && betaUsers(`SOCIAL_${prefix[platform]}_BETA_USER_IDS`).has(userId));
}

export function socialPlatformAvailability(userId?: string): Record<SocialPlatformId, boolean> {
  return {
    youtube: true,
    instagram: isSocialPlatformEnabled("instagram", userId),
    facebook: isSocialPlatformEnabled("facebook", userId),
    threads: isSocialPlatformEnabled("threads", userId),
    tiktok: isSocialPlatformEnabled("tiktok", userId),
    x: false,
  };
}
