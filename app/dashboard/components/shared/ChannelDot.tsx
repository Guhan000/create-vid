import { cn } from "@/lib/utils";

export type Channel = "youtube" | "instagram" | "tiktok";

const colors: Record<Channel, string> = {
  youtube: "bg-cv-channel-youtube",
  instagram: "bg-cv-channel-instagram",
  tiktok: "bg-cv-channel-tiktok",
};

export const channelLabels: Record<Channel, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
};

/** 8px channel marker. Channel colors never appear as fills or text. */
export function ChannelDot({
  channel,
  withLabel = false,
  className,
}: {
  channel: Channel;
  withLabel?: boolean;
  className?: string;
}): React.ReactElement {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-caption text-cv-text-secondary", className)}>
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", colors[channel])} />
      {withLabel ? channelLabels[channel] : <span className="sr-only">{channelLabels[channel]}</span>}
    </span>
  );
}
