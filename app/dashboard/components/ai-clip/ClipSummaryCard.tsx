import type { AiClipModel } from "@/lib/ai-clip/models";
import { AudioLines, Camera, Quote, Scissors } from "lucide-react";

/**
 * What the clip will be (right rail on xl, drawer below it), plus prompt tips
 * that work across the six models.
 */
export function ClipSummaryCard({
  model,
  seconds,
  generatedSeconds,
  resolution,
  aspect,
  aspectFromImage,
  images,
  credits,
}: {
  model: AiClipModel;
  seconds: number;
  generatedSeconds: number;
  resolution: string;
  aspect: string;
  aspectFromImage: boolean;
  images: string;
  credits: number;
}): React.ReactElement {
  const rows: Array<[string, string]> = [
    ["Model", `${model.label} · ${model.provider}`],
    ["Length", generatedSeconds > seconds ? `${seconds}s (made at ${generatedSeconds}s, trimmed)` : `${seconds}s`],
    ["Resolution", resolution],
    ["Aspect", aspectFromImage ? "Follows your start frame" : aspect],
    ["Images", images],
    ["Sound", "Made by the model"],
  ];
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
      <dl className="flex flex-col divide-y divide-cv-border border-b border-cv-border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 py-2 first:pt-0">
            <dt className="text-caption text-cv-text-tertiary">{label}</dt>
            <dd className="min-w-0 truncate text-right text-label font-medium text-cv-text-primary">{value}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 py-2">
          <dt className="text-caption text-cv-text-tertiary">Estimate</dt>
          <dd className="font-mono text-label font-semibold tabular-nums text-cv-accent">{credits.toLocaleString()} credits</dd>
        </div>
      </dl>
      <div>
        <span className="text-caption font-medium text-cv-text-tertiary">Prompt tips</span>
        <ul className="mt-2 flex flex-col gap-3">
          {[
            { icon: Camera, title: "Direct it", body: "Subject + action + setting + camera, in plain sentences: \"Slow push-in on a cat surfing at sunset.\"" },
            { icon: Quote, title: "Dialogue", body: "Put spoken words in quotes: The robot says, \"Not today.\"" },
            { icon: AudioLines, title: "Sound", body: "Describe it, or end with AUDIO: waves crashing, distant gulls, upbeat synth." },
            { icon: Scissors, title: "Keep it simple", body: "One main action per clip, and say exact counts: \"ten skeletons\"." },
          ].map((tip) => (
            <li key={tip.title} className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-card text-cv-text-secondary">
                <tip.icon className="size-3.5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-label font-medium text-cv-text-primary">{tip.title}</span>
                <span className="block text-caption text-cv-text-secondary">{tip.body}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
