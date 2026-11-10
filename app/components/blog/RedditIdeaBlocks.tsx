import { CopyButton } from "../niche/CopyButton";
import { ModeGenerateButton } from "../seo/ModeGenerateButton";

// MDX blocks for the Reddit story ideas post. Registered in mdx-components.tsx.

const GAMEPLAY_CREATE = "/dashboard/create/gameplay";

/** The gameplay form's ?brief= hand-off: the premise plus its opening line. */
export function storyBrief(idea: string, hook: string): string {
  return `${idea} Open with: "${hook}"`;
}

/**
 * Numbered story premises, each with an opening line and a one-click hand-off
 * to the gameplay form with the story pre-filled. `game` is the background
 * that suits the whole group. `start` continues numbering across groups.
 */
export function StoryIdeaList({
  start = 1,
  game,
  items,
}: {
  start?: number;
  game: string;
  items: { idea: string; hook: string }[];
}): React.ReactElement {
  return (
    <ol className="flex flex-col gap-3" style={{ listStyle: "none", padding: 0 }}>
      {items.map((it, i) => (
        // inline reset: .cv-prose li padding would otherwise win over utilities
        <li key={it.hook} style={{ margin: 0, padding: 0 }}>
          <div className="flex gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
            <span className="w-7 shrink-0 pt-0.5 font-mono text-label font-semibold text-cv-text-secondary">{String(start + i).padStart(2, "0")}</span>
            <div className="min-w-0 flex-1">
              <p className="text-cv-text-primary">{it.idea}</p>
              <div className="mt-3 flex items-start gap-3 rounded-md border border-cv-border bg-cv-bg-deep px-4 py-3">
                <span className="flex-1 text-body italic leading-relaxed text-cv-text-secondary">
                  <span className="sr-only">Opening line: </span>&ldquo;{it.hook}&rdquo;
                </span>
                <CopyButton text={it.hook} label="Copy opening line" className="size-7" />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                {/* a div, not a <p>: .cv-prose p sizing would otherwise override text-caption */}
                <div className="text-caption text-cv-text-secondary">
                  Best over: <span className="font-medium text-cv-text-primary">{game}</span>
                </div>
                <ModeGenerateButton href={`${GAMEPLAY_CREATE}?brief=${encodeURIComponent(storyBrief(it.idea, it.hook))}`} size="sm" variant="secondary">
                  Make this video
                </ModeGenerateButton>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

const FORMATS = [
  { name: "AITA", judge: "Who's wrong", length: "45–60 s", ending: "Ask for the verdict", game: "Subway Surfer" },
  { name: "Petty revenge", judge: "Was it worth it", length: "45–60 s", ending: "The payoff, then one line of fallout", game: "GTA 5" },
  { name: "Malicious compliance", judge: "Did the rule backfire", length: "60 s", ending: "The boss's face", game: "Minecraft" },
  { name: "Entitled people", judge: "How bad it gets", length: "30–45 s", ending: "Someone finally says no", game: "Subway Surfer" },
  { name: "TIFU", judge: "How bad the mistake was", length: "30–45 s", ending: "The worst moment, no fix", game: "Temple Run" },
  { name: "Relationships", judge: "Stay or leave", length: "60–90 s, in parts", ending: "Cut before the reveal", game: "Steep Surfing" },
  { name: "Workplace", judge: "Who wins", length: "45–60 s", ending: "HR, a resignation or a promotion", game: "Minecraft" },
  { name: "Confessions", judge: "Would you forgive it", length: "30–60 s", ending: "An open question", game: "Temple Run" },
] as const;

/** Which story format makes viewers do what, with the length, ending and game that suit it. */
export function StoryFormatTable(): React.ReactElement {
  return (
    <figure>
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table className="w-full min-w-[640px] text-left text-body">
          <caption className="sr-only">Reddit story formats: what viewers judge, length, ending and gameplay</caption>
          <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-secondary">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Format</th>
              <th scope="col" className="px-4 py-3 font-semibold">Viewers judge</th>
              <th scope="col" className="px-4 py-3 font-semibold">Length</th>
              <th scope="col" className="px-4 py-3 font-semibold">End on</th>
              <th scope="col" className="px-4 py-3 font-semibold">Gameplay</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cv-border bg-cv-bg-deep align-top">
            {FORMATS.map((f) => (
              <tr key={f.name}>
                <th scope="row" className="px-4 py-3 font-semibold text-cv-text-primary">{f.name}</th>
                <td className="px-4 py-3 text-cv-text-primary">{f.judge}</td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-label text-cv-text-primary">{f.length}</td>
                <td className="px-4 py-3 text-cv-text-secondary">{f.ending}</td>
                <td className="whitespace-nowrap px-4 py-3 text-cv-text-primary">{f.game}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-3 text-caption text-cv-text-secondary">
        The comment that drives a Reddit story video is a judgment. Pick the format by the argument you want under the video.
      </figcaption>
    </figure>
  );
}
