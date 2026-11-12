import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { StoryGenerator } from "../../components/tools/story/StoryGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { getNiche, nichePath } from "@/lib/content/niches";
import { NARRATOR_WPM, secondsFor, spokenDuration } from "@/lib/content/speech-time";
import { BANNED_PHRASES, ENDINGS, GENRES, STORY_BEATS, STORY_LENGTHS, STORY_PREMISES } from "@/lib/content/stories";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the edge page cache. The HTML is the
// same for every visitor: ?idea= prefill is read in the browser.
export const dynamic = "force-static";

const TOOL = getTool("ai-story-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Free AI Story Generator: Any Genre, No Sign-Up";
const DESCRIPTION =
  "Write an original short story in seconds: pick from 10 genres and 5 endings, from a 1-minute narration to a 1,500-word read. Free, no account needed.";
const HORROR_POST = postPath("horror-story-ideas");
const REDDIT_POST = postPath("reddit-story-ideas");
const BEDTIME = toolPath("bedtime-story-generator");
const TIMER = toolPath("words-to-minutes-calculator");
const HOOKS = toolPath("hook-generator");
const OG_IMAGE = contentOgImage("tool-ai-story-generator.jpg", "AI story generator with genres and endings - CreatVid");

const HORROR = getNiche("horror-story");
const HORROR_HREF = HORROR?.status === "live" ? nichePath(HORROR.slug) : "/faceless-videos";

const narration = STORY_LENGTHS[0];

const FAQS = [
  {
    q: "Is the AI story generator really free?",
    a: "Yes. There's no account, no trial and no watermark on the text. Each visitor can write up to ten stories a day (and five every few minutes), which keeps the tool free for everyone. Surprise me picks a premise in your browser and doesn't count against the limit.",
  },
  {
    q: "Can I publish or sell a story it writes?",
    a: "You can use it, but you can't own it as it stands. The US Copyright Office's position is that text generated entirely by AI isn't protected by copyright, because copyright needs a human author. Treat the story as a draft: rewrite scenes, change the dialogue and add your own material, and the parts you wrote are yours.",
  },
  {
    q: "Can it write fan fiction with characters from a show or game?",
    a: "No. Every story is original, so if your idea names a character from a book, film, show or game, the generator writes new characters in a similar situation instead. Describe the kind of world you want (\"a space crew on a broken freighter\") rather than naming one, and you'll get closer to what you're after.",
  },
  {
    q: "Will it write horror, thrillers or dark endings?",
    a: "Yes, up to a PG-13 line. Horror builds dread from something ordinary going wrong, thrillers can put lives at stake, and the Dark ending lets the threat win. What it won't write is gore, torture, sexual content or real people being harmed. For bedtime stories for children, use the separate bedtime story generator, which has its own rules for each age.",
  },
  {
    q: "How long can the stories be?",
    a: `From a ${narration.words}-word, one-minute narration up to about 1,500 words, a ten-minute read. For something longer, write it a chapter at a time: keep the same main character, and start each idea where the last chapter ended.`,
  },
  {
    q: "Are my ideas or stories saved?",
    a: "No. Your idea is sent to our AI provider only to write that story, with a request not to store it, and we don't keep it either. For the rate limit we keep a short-lived counter built from a scrambled version of your IP address, not the address itself.",
  },
];

/** Weak prompt → strong prompt, each fixing one thing. */
const PROMPTS = [
  { weak: "a ghost story", strong: "A night security guard at a Phoenix mall keeps finding the same shopping cart back in aisle 9", fix: "A person, a place and one odd detail" },
  { weak: "a love story", strong: "A librarian finally meets the stranger who's been leaving notes in returned books for a year", fix: "Something in the way, built in" },
  { weak: "sci-fi about AI", strong: "A town votes in an AI mayor, and its first law bans one thing nobody expected", fix: "One change, then its consequences" },
  { weak: "a mystery", strong: "A dog walker notices one client's family photo on the wall changes every week", fix: "A question the reader wants answered" },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["ai story generator", "story generator", "free ai story generator", "short story generator", "ai story writer", "random story generator", "story idea generator"],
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
      applicationCategory: "EntertainmentApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    breadcrumbLd(CRUMBS),
    faqLd(FAQS),
  ]);
}

/** One row per beat, bar length = its share of the words: the plot the model is told to write. */
function BeatBar(): React.ReactElement {
  const max = Math.max(...STORY_BEATS.map((b) => b.share));
  return (
    <figure className="flex flex-col gap-3">
      <div
        role="img"
        aria-label={`Share of the words per beat: ${STORY_BEATS.map((b) => `${b.name} ${Math.round(b.share * 100)}%`).join(", ")}.`}
        className="flex flex-col gap-3 rounded-xl border border-cv-border bg-cv-bg-elevated p-4 sm:p-6"
      >
        {STORY_BEATS.map((b) => (
          <div key={b.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)_2.75rem] items-center gap-3" aria-hidden>
            <span className="text-caption font-medium text-cv-text-secondary">{b.name}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-cv-bg-deep">
              <span className={`block h-full rounded-full ${b.share === max ? "bg-cv-accent" : "bg-cv-accent/50"}`} style={{ width: `${(b.share / max) * 100}%` }} />
            </span>
            <span className="text-right font-mono text-caption tabular-nums text-cv-text-primary">{Math.round(b.share * 100)}%</span>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">Rough share of the words per beat. The turn takes the most room, and it lands in the middle, not at the end.</figcaption>
    </figure>
  );
}

export default function AiStoryGeneratorPage(): React.ReactElement {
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
            AI <span className="text-cv-accent">story</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Type an idea, or let Surprise me pick one, and get an original short story with a real plot: a hook, a turn in the middle and the ending you choose. Ten genres, from a one-minute narration for a Short to a 1,500-word read.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`${GENRES.length} genres, ${ENDINGS.length} endings`, "Original characters, never fan fiction", "Free, no sign-up"].map((p) => (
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
          <StoryGenerator />
        </div>
      </section>

      {/* The plot shape: the same beats the model is told to follow. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="beats-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Reveal>
            <h2 id="beats-heading" className={H2}>
              The five beats every story gets
            </h2>
            <p className={LEAD}>
              Most AI stories wander because nothing tells them where to go. This generator writes every story to the same five beats, scaled to the length you pick, so a 150-word narration and a 1,500-word read both open on a hook, turn in the middle and end on a line worth remembering.
            </p>
          </Reveal>
          <Reveal delay={0.06} className="flex flex-col gap-8">
            <BeatBar />
            <ol className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
              {STORY_BEATS.map((b, i) => (
                <li key={b.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 py-4">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <span>
                    <span className="block text-title font-semibold text-cv-text-primary">{b.name}</span>
                    <span className="mt-1 block text-body text-cv-text-secondary">{b.job}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="genres-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[720px]">
            <h2 id="genres-heading" className={H2}>
              What each genre promises, and the trap it avoids
            </h2>
            <p className={LEAD}>
              A genre is a promise to the reader. A mystery promises an answer you could have guessed; horror promises dread, not gore. Each genre gives the generator its own rules, written to dodge the mistake AI stories in that genre usually make.
            </p>
          </Reveal>
          <Reveal delay={0.06} className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[640px] text-left text-body">
                <caption className="sr-only">Story genres: what the reader expects and the common mistake the generator avoids</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Genre</th>
                    <th scope="col" className="px-4 py-3 font-semibold">The promise</th>
                    <th scope="col" className="px-4 py-3 font-semibold">The trap it avoids</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {GENRES.map((g) => (
                    <tr key={g.id} className="align-top">
                      <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium text-cv-text-primary">
                        {g.label}
                      </th>
                      <td className="px-4 py-3 text-cv-text-secondary">{g.promise}</td>
                      <td className="px-4 py-3 text-cv-text-secondary">{g.trap}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="prompts-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[720px]">
            <h2 id="prompts-heading" className={H2}>
              How to write an idea that gets a better story
            </h2>
            <p className={LEAD}>
              Give it a specific person, something they want or notice, and a place. One sentence is enough. A one-word genre gets you the average of every story in that genre; a strange, specific detail gets you a story only you would have asked for.
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {PROMPTS.map((p, i) => (
              <Reveal key={p.weak} delay={i * 0.05}>
                <div className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-deep p-5">
                  <p className="text-body text-cv-text-tertiary line-through decoration-cv-border-strong">&quot;{p.weak}&quot;</p>
                  <p className="text-body-lg text-cv-text-primary [text-wrap:pretty]">&quot;{p.strong}&quot;</p>
                  <p className="mt-auto text-caption font-semibold uppercase tracking-[0.06em] text-cv-accent">{p.fix}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-8">
            <p className="text-body text-cv-text-secondary">
              Stuck for a premise? Surprise me draws from {STORY_PREMISES.length} original ones. And every story is told to skip the phrases that make AI fiction easy to spot:
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {BANNED_PHRASES.map((p) => (
                <li key={p} className="rounded-full border border-cv-border px-3 py-1 text-caption text-cv-text-tertiary line-through">
                  {p}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="lengths-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Reveal>
            <h2 id="lengths-heading" className={H2}>
              Which length to pick
            </h2>
            <p className={LEAD}>
              Pick by where the story is going. The 1-minute narration is written to be read aloud over a vertical video: hook first, short sentences, almost no dialogue. The longer lengths have room for scenes and conversation.
            </p>
            <p className="mt-4 text-body text-cv-text-secondary">
              Times are at {NARRATOR_WPM} words a minute, the pace CreatVid&apos;s narrators read a Short. Paste any story into the{" "}
              <Link href={TIMER} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">
                words to minutes calculator
              </Link>{" "}
              to time it at your own pace.
            </p>
          </Reveal>
          <Reveal delay={0.06}>
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[480px] text-left text-body">
                <caption className="sr-only">Story lengths: words, narrated time and best use</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Length</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Words</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Narrated</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Best for</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {STORY_LENGTHS.map((l) => (
                    <tr key={l.id} className="align-top">
                      <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium text-cv-text-primary">
                        {l.label}
                      </th>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">~{l.words.toLocaleString("en-US")}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{spokenDuration(secondsFor(l.words, NARRATOR_WPM))}</td>
                      <td className="px-4 py-3 text-cv-text-secondary">{l.use}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-labelledby="more-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-4 md:grid-cols-2">
          <h2 id="more-heading" className="sr-only">
            More story tools and ideas
          </h2>
          <Reveal className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:p-8">
            <p className="text-title font-semibold text-cv-text-primary">Want a premise that already works?</p>
            <p className="text-body text-cv-text-secondary">Lists of scary and Reddit-style story premises, each with the hook that makes people stay.</p>
            <div className="mt-auto flex flex-wrap gap-x-6 gap-y-2 pt-2">
              <Link href={HORROR_POST} className="inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                Horror story ideas
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href={REDDIT_POST} className="inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                Reddit story ideas
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </Reveal>
          <Reveal delay={0.06} className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:p-8">
            <p className="text-title font-semibold text-cv-text-primary">Writing for a child?</p>
            <p className="text-body text-cv-text-secondary">The bedtime story generator has its own rules for ages 2 to 10 and an ending that winds down instead of building up.</p>
            <Link href={BEDTIME} className="mt-auto inline-flex items-center gap-1.5 pt-2 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Bedtime story generator
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Cost, ownership, genres and what happens to your ideas." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Turn a story into a narrated video"
            lead="Pick the 1-minute narration, press Make it a video, and CreatVid adds a narrator, a scene for every line and word-by-word captions, in 9:16 for Shorts and TikTok or 16:9 for YouTube."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or start from a format:{" "}
              <Link href={nichePath("ai-story")} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                AI story video generator
              </Link>
              {" · "}
              <Link href={HORROR_HREF} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                {HORROR?.status === "live" ? "Horror story video generator" : "Faceless video generator"}
              </Link>
              {" · "}
              <Link href={HOOKS} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Hook generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
