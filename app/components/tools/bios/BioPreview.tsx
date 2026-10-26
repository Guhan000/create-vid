import { BIO_PLATFORM_BY_ID, BIO_STYLE_BY_ID, EXAMPLE_BIOS, bioLength, type BioPlatformId } from "@/lib/content/bios";

// Static snapshot of the generator's example sets, used as preview art on
// /tools and in blog embeds: one Instagram and one TikTok bio for the same
// account, so the 150 vs 80 difference shows at a glance. Divs, not a list,
// so blog prose list styles never reach it.

const SHOWN: { platform: BioPlatformId; style: "clear" | "lines" }[] = [
  { platform: "instagram", style: "lines" },
  { platform: "tiktok", style: "clear" },
];

export function BioPreview(): React.ReactElement {
  return (
    <div className="w-full max-w-[420px] overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep shadow-lg" aria-hidden>
      <div className="truncate border-b border-cv-border px-4 py-3 text-caption text-cv-text-tertiary">
        Bios for: <span className="font-medium text-cv-text-secondary">a budget travel account</span>
      </div>
      <div className="divide-y divide-cv-border">
        {SHOWN.map(({ platform, style }) => {
          const bio = EXAMPLE_BIOS[platform].find((b) => b.style === style);
          if (!bio) return null;
          const { name, limit } = BIO_PLATFORM_BY_ID[platform];
          return (
            <div key={platform} className="flex flex-col gap-2 px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-2 py-0.5 text-caption font-medium text-cv-text-secondary">
                  {name} · {BIO_STYLE_BY_ID[style].name}
                </span>
                <span className="font-mono text-caption text-cv-text-tertiary">
                  {bioLength(bio.text)}/{limit}
                </span>
              </div>
              <span className="whitespace-pre-line text-body leading-snug text-cv-text-primary">{bio.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
