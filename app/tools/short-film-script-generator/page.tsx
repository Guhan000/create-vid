import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { FilmScriptGenerator } from "../../components/tools/film-script/FilmScriptGenerator";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { BUDGET_ROWS, FILM_ENDINGS, FILM_GENRES, FILM_LENGTHS, type FilmSeconds } from "@/lib/content/film-scripts";
import { nichePath } from "@/lib/content/niches";
import { getTool, toolPath } from "@/lib/content/tools";
import { n } from "@/lib/content/video-costs";
import { NARRATION_LANGUAGE_COUNT_LABEL as LANGUAGES } from "@/lib/video-script/language-display";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the edge page cache. The HTML is the
// same for every visitor: ?idea= prefill is read in the browser.
export const dynamic = "force-static";

const TOOL = getTool("short-film-script-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Free Short Film Script Generator: Shot by Shot";
const DESCRIPTION =
  "Write a 30, 60 or 90 second short film script shot by shot: cast, camera, dialogue sized to fit each shot and sound. Free, no sign-up, ready for AI video.";
const HOW_TO = postPath("how-to-make-an-ai-short-film");
const STORY = toolPath("ai-story-generator");
const PROMPTS = toolPath("ai-video-prompt-generator");
const TIMER = toolPath("words-to-minutes-calculator");
const OG_IMAGE = contentOgImage("tool-short-film-script-generator.jpg", "Short film script generator with a shot-by-shot script - CreatVid");

/** AI Film at High quality, 9:16, captions on: what each length costs in credits. */
const filmCost = (seconds: FilmSeconds): number => estimateVideoCredits({ family: "ai_film", durationSeconds: seconds, aspect: "9:16", aiFilmQuality: "high", hasCaptions: true }).total;

const SEVEN = BUDGET_ROWS.find((r) => r.seconds === 7)!;
const FIVE = BUDGET_ROWS[0];
const FIFTEEN = BUDGET_ROWS[BUDGET_ROWS.length - 1];

const FAQS = [
  {
    q: "Is the short film script generator free?",
    a: "Yes. There's no account and no trial. Each visitor can write up to ten scripts a day, five every few minutes, which keeps it free for everyone. Surprise me picks a premise in your browser and doesn't use a run.",
  },
  {
    q: "Can I use the script with Seedance, Kling, Veo or another AI video tool?",
    a: "Yes. Copy the script, then give each shot to the tool as its own prompt: the framing and action, the cast description for whoever is in it, the line in quotes and the sound. The line budgets are conservative, so they fit most models that generate speech. In CreatVid, Make this film sends the whole script to AI Film in one go.",
  },
  {
    q: "Why are the lines so short?",
    a: `Because the shot is short. A video model speaks about 1.6 words a second once you leave room for the character to react before and after the line, so a 7-second shot fits ${SEVEN.words} words and a 15-second shot ${FIFTEEN.words}. A longer line gets rushed or cut off mid-word. Short lines also play better: a film is told by what people do, not what they say.`,
  },
  {
    q: "Does it write screenplays in Hollywood format?",
    a: "No. It writes shot scripts for films of 30 to 90 seconds, the format AI video tools need: a length for every shot, one speaker per shot and a sound line. For a feature or a festival short in screenplay format, use a screenwriting app; you can still use this tool to plan a single scene of it.",
  },
  {
    q: "Who owns the script it writes?",
    a: "You can use it however you like, but text generated entirely by AI isn't protected by copyright in the US, because copyright needs a human author. Rewrite the lines, change the characters and add your own scenes, and what you wrote is yours. The same goes for the cast: every character it writes is original.",
  },
  {
    q: "Can I get the dialogue in another language?",
    a: `Scripts are written in English, because the line budgets count English words. AI Film speaks dialogue in ${LANGUAGES} languages: translate the lines before you generate, keep them as short as the English, and pick the language in the AI Film form.`,
  },
];

/** What changes when the script is for an AI video model instead of a film crew. */
const FORMAT_ROWS = [
  { part: "The unit", screenplay: "A scene, opened by a heading like INT. KITCHEN – NIGHT", shot: "A shot of 5 to 15 seconds, with its length written down" },
  { part: "Timing", screenplay: "About one page per minute of screen time", shot: "Every shot's seconds add up to exactly 30, 60 or 90" },
  { part: "Characters", screenplay: "Described once, the first time they appear", shot: "One fixed description, repeated word for word in every shot" },
  { part: "Dialogue", screenplay: "As long as the scene needs", shot: "Sized to the shot, and only one speaker per shot" },
  { part: "Camera", screenplay: "Left to the director", shot: "Framing written for every shot: wide, close-up, over the shoulder" },
  { part: "Sound", screenplay: "Rarely written", shot: "Named in every shot, because the video model makes it" },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["short film script generator", "ai screenplay generator", "ai movie script generator", "ai short film script", "short drama script generator", "film script generator"],
  alternates: { canonical: PATH },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: PATH, title: TITLE, description: DESCRIPTION, images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE.url] },
};

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Tools", path: "/tools" },
  { name: TOOL.name, path: PATH },
];

function jsonLd(): string {
  return serialize([
    {
      "@type": "SoftwareApplication",
      name: `${TOOL.name} by ${SITE_NAME}`,
      url: `${SITE_URL}${PATH}`,
      description: DESCRIPTION,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    breadcrumbLd(CRUMBS),
    faqLd(FAQS),
  ]);
}

/** Words per shot length: the budget AI Film fits a line to. */
function BudgetChart(): React.ReactElement {
  const max = FIFTEEN.words;
  return (
    <figure className="flex flex-col gap-3">
      <div
        role="img"
        aria-label={`Most words a line can have, by shot length: ${BUDGET_ROWS.map((r) => `${r.seconds} seconds, ${r.words} words`).join("; ")}.`}
        className="flex flex-col gap-2 rounded-xl border border-cv-border bg-cv-bg-elevated p-4 sm:p-6"
      >
        {BUDGET_ROWS.map((r) => (
          <div key={r.seconds} className="grid grid-cols-[2.75rem_minmax(0,1fr)_2rem] items-center gap-3" aria-hidden>
            <span className="font-mono text-caption tabular-nums text-cv-text-secondary">{r.seconds}s</span>
            <span className="h-2 overflow-hidden rounded-full bg-cv-bg-deep">
              <span className={`block h-full rounded-full ${r.seconds === 7 ? "bg-cv-accent" : "bg-cv-accent/45"}`} style={{ width: `${(r.words / max) * 100}%` }} />
            </span>
            <span className="text-right font-mono text-caption tabular-nums text-cv-text-primary">{r.words}</span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Most words a spoken line can have, by shot length. 1.6 words a second, after 1.5 seconds for the character to react. The gold bar is a 7-second shot, the length AI Film defaults to.
      </figcaption>
    </figure>
  );
}

export default function ShortFilmScriptGeneratorPage(): React.ReactElement {
  return (
    <ContentShell jsonLd={jsonLd()}>
      <section className="relative overflow-hidden px-4 pb-10 pt-8 sm:px-6 lg:px-10 lg:pt-12" aria-labelledby="tool-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="tool-heading"
            className="max-w-[20ch] font-display text-[clamp(2.25rem,3.4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Short <span className="text-cv-accent">film script</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Give it one sentence, and get a short film written the way AI video needs it: shot by shot, with a fixed look for every character, the camera for each shot, a line that fits the shot it&apos;s in, and the sound. Then make the film in one click.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["30, 60 or 90 second films", "Every line sized to its shot", "Free, no sign-up"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <FilmScriptGenerator />
        </div>
      </section>

      {/* The line budget: the rule every script from this tool is held to. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="budget-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16">
          <Reveal>
            <h2 id="budget-heading" className={H2}>
              How many words fit in a shot
            </h2>
            <p className={LEAD}>
              A {FIVE.seconds}-second shot fits a {FIVE.words}-word line, a 7-second shot {SEVEN.words} words, and the longest shot, {FIFTEEN.seconds} seconds, {FIFTEEN.words}{" "}words. That&apos;s the most important number in an AI film script. Write past it and the line gets rushed, or cut off before the punch word.
            </p>
            <p className="mt-4 text-body text-cv-text-secondary">
              People speak about 2.5 words a second, but a character on screen needs a beat to react before the line and after it. CreatVid&apos;s AI Film plans dialogue at 1.6 words a second after 1.5 seconds of that room, and this generator holds every line to the same budget, so the script you read is the film you get. To time a longer speech, use the{" "}
              <Link href={TIMER} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">
                words to minutes calculator
              </Link>
              .
            </p>
          </Reveal>
          <Reveal delay={0.06}>
            <BudgetChart />
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="format-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[720px]">
            <h2 id="format-heading" className={H2}>
              Shot script vs screenplay: what changes for AI video
            </h2>
            <p className={LEAD}>
              A screenplay is written for a crew that remembers what the actor wore yesterday. An AI video model generates every shot from nothing, so the script has to carry what the crew would have: the look of each character, the camera and the sound, every single shot.
            </p>
          </Reveal>
          <Reveal delay={0.06} className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[640px] text-left text-body">
                <caption className="sr-only">How a shot script for AI video differs from a screenplay</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold"></th>
                    <th scope="col" className="px-4 py-3 font-semibold">Screenplay</th>
                    <th scope="col" className="px-4 py-3 font-semibold">AI shot script</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {FORMAT_ROWS.map((r) => (
                    <tr key={r.part} className="align-top">
                      <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium text-cv-text-primary">
                        {r.part}
                      </th>
                      <td className="px-4 py-3 text-cv-text-secondary">{r.screenplay}</td>
                      <td className="px-4 py-3 text-cv-text-primary">{r.shot}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="lengths-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Reveal>
            <h2 id="lengths-heading" className={H2}>
              Which length to write
            </h2>
            <p className={LEAD}>
              Start with 30 seconds. One scene and one turn is the length AI film holds together best, and it&apos;s the right size for a skit or the first episode of a series. Go to 60 or 90 once the characters are working.
            </p>
            <p className="mt-4 text-body text-cv-text-secondary">
              Each genre and ending in the generator has its own rule. There are {FILM_GENRES.length} genres, from comedy to horror, and {FILM_ENDINGS.length} endings. Pick Cliffhanger for a series: the script stops one beat before the answer.
            </p>
          </Reveal>
          <Reveal delay={0.06}>
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border bg-cv-bg-deep">
              <table className="w-full min-w-[480px] text-left text-body">
                <caption className="sr-only">Film lengths: shots, best use and AI Film cost</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Length</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Shots</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Best for</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">AI Film</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {FILM_LENGTHS.map((l) => (
                    <tr key={l.seconds} className="align-top">
                      <th scope="row" className="whitespace-nowrap px-4 py-3 font-mono font-medium tabular-nums text-cv-text-primary">
                        {l.seconds}s
                      </th>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">~{l.shots}</td>
                      <td className="px-4 py-3 text-cv-text-secondary">{l.use}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{n(filmCost(l.seconds))} credits</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-caption text-cv-text-tertiary">AI Film at High quality (768p), 9:16, with captions. Shots default to about 7 seconds.</p>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="more-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-4 md:grid-cols-3">
          <h2 id="more-heading" className="sr-only">
            More for AI filmmakers
          </h2>
          <Reveal className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-6">
            <p className="text-title font-semibold text-cv-text-primary">The full process</p>
            <p className="text-body text-cv-text-secondary">From one-sentence idea to finished film: locking the cast, reviewing every shot, captions and export.</p>
            <Link href={HOW_TO} className="mt-auto inline-flex items-center gap-1.5 pt-2 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              How to make an AI short film
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <Reveal delay={0.05} className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-6">
            <p className="text-title font-semibold text-cv-text-primary">Need a story first?</p>
            <p className="text-body text-cv-text-secondary">The story generator writes the plot in prose. Pick one scene from it and bring it here.</p>
            <Link href={STORY} className="mt-auto inline-flex items-center gap-1.5 pt-2 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              AI story generator
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <Reveal delay={0.1} className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-6">
            <p className="text-title font-semibold text-cv-text-primary">One shot, perfected</p>
            <p className="text-body text-cv-text-secondary">For a single clip with no dialogue, the prompt generator writes three detailed versions tuned to each video model.</p>
            <Link href={PROMPTS} className="mt-auto inline-flex items-center gap-1.5 pt-2 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              AI video prompt generator
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Cost, other AI video tools, line length and who owns the script." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="From script to short film"
            lead="AI Film plans the shots from your script, keeps every character on-model with up to three reference images, and has each one speak their line in the shot, with the sound of the scene. 30, 60 or 90 seconds, in 9:16 or 16:9."
            href="/dashboard/create/ai-film"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or see what it makes:{" "}
              <Link href="/ai-film" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                AI film generator
              </Link>
              {" · "}
              <Link href={nichePath("ai-funny")} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                AI funny video generator
              </Link>
              {" · "}
              <Link href={nichePath("brainrot")} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                AI brainrot video generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
