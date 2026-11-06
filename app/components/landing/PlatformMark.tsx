import { ShoppingBag } from "lucide-react";
import { InstagramIcon, TikTokIcon, YouTubeIcon } from "../icons/BrandIcons";
import { cn } from "@/lib/utils";
import type { Platform } from "./results-data";

const NAME: Record<Platform, string> = {
  tiktok: "TikTok",
  youtube: "YouTube",
  instagram: "Instagram",
  store: "Store",
};

/** Small platform logo in its channel color (store sales use the gold bag). */
export function PlatformMark({ platform, className }: { platform: Platform; className?: string }): React.ReactElement {
  const size = cn("size-3.5 shrink-0", className);
  switch (platform) {
    case "tiktok":
      return <TikTokIcon className={cn(size, "text-cv-channel-tiktok")} />;
    case "youtube":
      return <YouTubeIcon className={cn(size, "text-cv-channel-youtube")} />;
    case "instagram":
      return <InstagramIcon className={cn(size, "text-cv-channel-instagram")} />;
    case "store":
      return <ShoppingBag className={cn(size, "text-cv-accent")} strokeWidth={2} aria-hidden />;
  }
}

export function platformName(platform: Platform): string {
  return NAME[platform];
}
