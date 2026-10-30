import { WyrCard } from "./WyrCard";
import { EXAMPLE_WYR_SET, EXAMPLE_WYR_TOPIC, wyrText } from "@/lib/content/would-you-rather";

// Static snapshot of the generator's example set, used as preview art on
// /tools and in blog embeds: the card beside the next two questions. Divs, not
// a list, so blog prose list styles never reach it.

export function WyrPreview(): React.ReactElement {
  const [first, ...rest] = EXAMPLE_WYR_SET;
  return (
    <div className="flex w-full max-w-[440px] items-center gap-4 overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep p-4 shadow-lg" aria-hidden>
      <div className="w-[34%] max-w-[132px] shrink-0 overflow-hidden rounded-md">
        <WyrCard question={first} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <span className="truncate text-caption text-cv-text-tertiary">
          Questions about: <span className="font-medium text-cv-text-secondary">{EXAMPLE_WYR_TOPIC.toLowerCase()}</span>
        </span>
        {rest.slice(0, 2).map((q, i) => (
          <div key={q.a} className="flex gap-2 border-t border-cv-border pt-3">
            <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 2).padStart(2, "0")}</span>
            <span className="line-clamp-3 text-caption leading-relaxed text-cv-text-primary">{wyrText(q)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
