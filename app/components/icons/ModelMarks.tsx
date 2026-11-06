import { cn } from "@/lib/utils";

/*
 * Marks for the AI video models CreatVid runs (AI Clip). Single-colour
 * (currentColor) so they sit quietly in the black + gold UI. Paths from
 * Simple Icons (CC0): ByteDance (Seedance), Kuaishou (Kling), Alibaba Cloud
 * (Wan). Grok has no published mark there, so it uses X (xAI's platform).
 */

type IconProps = { className?: string };

function Mark({ d, className }: { d: string; className?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cn("size-4", className)} aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function SeedanceMark({ className }: IconProps): React.ReactElement {
  return <Mark className={className} d="M19.8772 1.4685L24 2.5326v18.9426l-4.1228 1.0563V1.4685zm-13.3481 9.428l4.115 1.0641v8.9786l-4.115 1.0642v-11.107zM0 2.572l4.115 1.0642v16.7354L0 21.428V2.572zm17.4553 5.6205v11.107l-4.1228-1.0642V9.2568l4.1228-1.0642z" />;
}

export function KlingMark({ className }: IconProps): React.ReactElement {
  return <Mark className={className} d="M18.315 12.264c2.33 0 4.218 1.88 4.218 4.2V19.8c0 2.32-1.888 4.2-4.218 4.2h-6.202a4.218 4.218 0 0 1-4.023-2.938l-3.676 1.833a2.04 2.04 0 0 1-2.731-.903 2.015 2.015 0 0 1-.216-.907v-5.94a2.03 2.03 0 0 1 2.035-2.024 2.044 2.044 0 0 1 .919.218l3.673 1.85a4.218 4.218 0 0 1 4.02-2.925zm-.062 2.162h-6.078c-1.153 0-2.09.921-2.108 2.065v3.247c0 1.148.925 2.081 2.073 2.1h6.113c1.153 0 2.09-.922 2.109-2.065v-3.247a2.104 2.104 0 0 0-2.074-2.1zM4.18 15.72a.554.554 0 0 0-.555.542v3.734a.556.556 0 0 0 .798.496l.01-.004 3.463-1.756V17.51l-3.467-1.73a.557.557 0 0 0-.249-.06zM9.28 0a5.667 5.667 0 0 1 4.98 2.965 4.921 4.921 0 0 1 3.36-1.317c2.714 0 4.913 2.177 4.913 4.863 0 2.686-2.2 4.863-4.912 4.863a4.921 4.921 0 0 1-3.996-2.034 5.651 5.651 0 0 1-4.345 2.034c-3.131 0-5.67-2.546-5.67-5.687C3.61 2.546 6.149 0 9.28 0Zm8.34 3.926c-1.441 0-2.61 1.157-2.61 2.585s1.169 2.585 2.61 2.585c1.443 0 2.612-1.157 2.612-2.585s-1.169-2.585-2.611-2.585zM9.28 2.287a3.395 3.395 0 0 0-3.39 3.4c0 1.877 1.518 3.4 3.39 3.4a3.395 3.395 0 0 0 3.39-3.4c0-1.878-1.518-3.4-3.39-3.4z" />;
}

export function WanMark({ className }: IconProps): React.ReactElement {
  return <Mark className={className} d="M3.996 4.517h5.291L8.01 6.324 4.153 7.506a1.668 1.668 0 0 0-1.165 1.601v5.786a1.668 1.668 0 0 0 1.165 1.6l3.857 1.183 1.277 1.807H3.996A3.996 3.996 0 0 1 0 15.487V8.513a3.996 3.996 0 0 1 3.996-3.996m16.008 0h-5.291l1.277 1.807 3.857 1.182c.715.227 1.17.889 1.165 1.601v5.786a1.668 1.668 0 0 1-1.165 1.6l-3.857 1.183-1.277 1.807h5.291A3.996 3.996 0 0 0 24 15.487V8.513a3.996 3.996 0 0 0-3.996-3.996m-4.007 8.345H8.002v-1.804h7.995Z" />;
}

export function GrokMark({ className }: IconProps): React.ReactElement {
  return <Mark className={className} d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.59-6.64 7.59H.47l8.6-9.83L0 1.15h7.59l5.24 6.93 6.07-6.93Zm-1.29 19.5h2.04L6.49 3.24H4.3l13.31 17.41Z" />;
}

/** The four headline models, in display order. */
export const AI_VIDEO_MODELS = [
  { name: "Seedance", maker: "ByteDance", Icon: SeedanceMark },
  { name: "Kling", maker: "Kuaishou", Icon: KlingMark },
  { name: "Wan", maker: "Alibaba", Icon: WanMark },
  { name: "Grok", maker: "xAI", Icon: GrokMark },
] as const;

/** Mark for an AI Clip model id (lib/ai-clip/models.ts), or null when there isn't one. */
export function modelMarkFor(modelId: string): ((props: IconProps) => React.ReactElement) | null {
  if (modelId.startsWith("bytedance/seedance")) return SeedanceMark;
  if (modelId.startsWith("kwaivgi/kling")) return KlingMark;
  if (modelId.startsWith("alibaba/wan")) return WanMark;
  if (modelId.startsWith("xai/grok")) return GrokMark;
  return null;
}
