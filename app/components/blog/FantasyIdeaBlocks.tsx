import { CopyButton } from "../niche/CopyButton";
import { ModeGenerateButton } from "../seo/ModeGenerateButton";

// MDX blocks for /blog/fantasy-story-ideas. Registered in mdx-components.tsx.
// AI Film reads ?prompt= (AiFilmForm), Faceless reads ?brief=
// (FacelessVideoForm); both are checked in the forms.

const FILM_CREATE = "/dashboard/create/ai-film";
const FACELESS_CREATE = "/dashboard/create/faceless";

type Mode = "film" | "faceless";

/** The create-form hand-off: the premise as a scene, plus the line it opens on. */
export function fantasyPrompt(idea: string, hook: string, mode: Mode): string {
  return mode === "film"
    ? `Fantasy short film. ${idea} Opening line: "${hook}"`
    : `A narrated fantasy legend. ${idea} Open with: "${hook}"`;
}

function createHref(idea: string, hook: string, mode: Mode): string {
  const prompt = fantasyPrompt(idea, hook, mode);
  return mode === "film" ? `${FILM_CREATE}?prompt=${encodeURIComponent(prompt)}` : `${FACELESS_CREATE}?brief=${encodeURIComponent(prompt)}`;
}

/**
 * Numbered fantasy premises, each with an opening line and a one-click
 * hand-off: AI Film for scenes with dialogue, Faceless for narrated lore.
 * `look` is the visual style that suits the whole group. `start` continues
 * numbering across groups.
 */
export function FantasyIdeaList({
  start = 1,
  look,
  mode = "film",
  items,
}: {
  start?: number;
  look: string;
  mode?: Mode;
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
                  Best look: <span className="font-medium text-cv-text-primary">{look}</span>
                </div>
                <ModeGenerateButton href={createHref(it.idea, it.hook, mode)} size="sm" variant="secondary">
                  {mode === "film" ? "Make this film" : "Make this video"}
                </ModeGenerateButton>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

const LANES = [
  { name: "High fantasy quests", stay: "Will they make it", length: "60 s, in parts", look: "Digital Art", mode: "AI Film" },
  { name: "Dark fantasy", stay: "What the curse costs", length: "30–60 s", look: "Dark Fantasy", mode: "AI Film" },
  { name: "Dragons and creatures", stay: "What it will do", length: "8–30 s", look: "Digital Art, Oil Painting", mode: "AI Clip, AI Film" },
  { name: "Magic schools", stay: "Who wins the rivalry", length: "30 s, in parts", look: "Anime", mode: "AI Film" },
  { name: "Urban fantasy", stay: "What's hiding in plain sight", length: "30–60 s", look: "Cinematic", mode: "AI Film" },
  { name: "Fairy tales, retold", stay: "How the twist changes it", length: "60 s", look: "Watercolor, Oil Painting", mode: "AI Film" },
  { name: "Cozy fantasy", stay: "The calm itself", length: "30–60 s", look: "Watercolor", mode: "AI Film" },
  { name: "Legends and lore", stay: "Whether it's true", length: "60 s", look: "Dark Fantasy", mode: "Faceless" },
] as const;

/** Which fantasy lane holds viewers with what, with the length, look and mode that suit it. */
export function FantasyLanes(): React.ReactElement {
  return (
    <figure>
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table className="w-full min-w-[640px] text-left text-body">
          <caption className="sr-only">Fantasy story lanes: what keeps viewers watching, length, look and CreatVid mode</caption>
          <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-secondary">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Lane</th>
              <th scope="col" className="px-4 py-3 font-semibold">Viewers stay for</th>
              <th scope="col" className="px-4 py-3 font-semibold">Length</th>
              <th scope="col" className="px-4 py-3 font-semibold">Look</th>
              <th scope="col" className="px-4 py-3 font-semibold">Mode</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cv-border bg-cv-bg-deep align-top">
            {LANES.map((l) => (
              <tr key={l.name}>
                <th scope="row" className="px-4 py-3 font-semibold text-cv-text-primary">{l.name}</th>
                <td className="px-4 py-3 text-cv-text-primary">{l.stay}</td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-label text-cv-text-primary">{l.length}</td>
                <td className="px-4 py-3 text-cv-text-secondary">{l.look}</td>
                <td className="whitespace-nowrap px-4 py-3 text-cv-text-primary">{l.mode}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-3 text-caption text-cv-text-secondary">
        Each lane keeps viewers for a different question. Pick the lane by the question, then the idea.
      </figcaption>
    </figure>
  );
}

const FORMULA = [
  { part: "A want", note: "Something ordinary a viewer understands in one second.", a: "A baker wants to keep her shop open.", b: "A squire wants to be knighted before his brother." },
  { part: "One impossible rule", note: "The magic, stated as a rule, not a power.", a: "Bread baked at midnight gives a customer back one lost memory.", b: "The king's sword only lets a liar lift it." },
  { part: "A cost", note: "What using the rule takes away. This is the story.", a: "Every loaf takes one of her own memories.", b: "He has to lie to the one person who trusts him." },
] as const;

/** The three-part fantasy premise, with two worked examples. */
export function PremiseFormula(): React.ReactElement {
  return (
    <figure>
      <div className="grid gap-3 sm:grid-cols-3">
        {FORMULA.map((f, i) => (
          <div key={f.part} className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-label font-semibold text-cv-accent">{i + 1}</span>
              <span className="text-body font-semibold text-cv-text-primary">{f.part}</span>
            </div>
            <div className="text-caption leading-relaxed text-cv-text-secondary">{f.note}</div>
            <div className="mt-auto flex flex-col gap-2 border-t border-cv-border pt-3">
              <div className="text-caption leading-relaxed text-cv-text-primary">{f.a}</div>
              <div className="text-caption leading-relaxed text-cv-text-primary">{f.b}</div>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 text-caption text-cv-text-secondary">
        A fantasy premise in three parts. Read each column down: the want, the rule and the cost together make one story you can film in 30 seconds.
      </figcaption>
    </figure>
  );
}
