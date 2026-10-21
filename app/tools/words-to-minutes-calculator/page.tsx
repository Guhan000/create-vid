import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { WordsToMinutesCalculator, type CalculatorParams } from "../../components/tools/words-to-minutes/WordsToMinutesCalculator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { SCRIPT_LENGTHS } from "@/lib/content/shorts-script";
import {
  LENGTH_ROWS,
  NARRATOR_WPM,
  ORAL_READING_WPM,
  PACES,
  SILENT_READING_WPM,
  SOURCES,
  TABLE_PACES,
  TIMED_TEXTS,
  WORD_ROWS,
  clock,
  paceById,
  secondsFor,
  spokenDuration,
  wordsFor,
} from "@/lib/content/speech-time";
import { nichePath } from "@/lib/content/niches";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Rendered per request until page caching is set up. The HTML is the same for
// every visitor: the header checks sign-in in the browser.
export const dynamic = "force-dynamic";

const TOOL = getTool("words-to-minutes-calculator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Words to Minutes Calculator & Script Timer";
const DESCRIPTION =
  "Paste a script or enter a word count to see how long it takes to say, line by line, at five real speaking paces. Free, and numbers count as spoken.";
const HOWTO = postPath("how-to-make-faceless-youtube-shorts");
const SCRIPTURE = postPath("christian-youtube-channel-ideas");
const OG_IMAGE = contentOgImage("tool-words-to-minutes-calculator.jpg", "Words to minutes calculator - CreatVid");

const COLS = TABLE_PACES.map((id) => paceById(id)!);
const SIXTY = SCRIPT_LENGTHS.find((l) => l.id === 60)!;
const words = (seconds: number, wpm: number): string => wordsFor(seconds, wpm).toLocaleString("en-US");

const FAQS = [
  {
    q: "How many words is a 1-minute speech?",
    a: `Between ${PACES[0].wpm} and ${PACES[PACES.length - 1].wpm} words for most speakers, and about 150 at an average conversational pace. A calm reading of a prayer or a poem sits near the bottom of that range; a fast YouTube narrator sits near the top. CreatVid writes ${NARRATOR_WPM} words for a 60-second narrated Short and accepts anything from ${SIXTY.words.min} to ${SIXTY.words.max}.`,
  },
  {
    q: "How long is a 500-word speech?",
    a: `About ${spokenDuration(secondsFor(500, NARRATOR_WPM))} at a steady narrator's pace of ${NARRATOR_WPM} words a minute. Read calmly, closer to ${spokenDuration(secondsFor(500, PACES[0].wpm))}; read fast, about ${spokenDuration(secondsFor(500, PACES[PACES.length - 1].wpm))}. Add time for pauses, applause or slides if it's a live talk.`,
  },
  {
    q: "How many words do I need for a 10-minute YouTube video?",
    a: `Around ${words(600, NARRATOR_WPM)} words of narration at ${NARRATOR_WPM} words a minute, or ${words(600, PACES[0].wpm)} to ${words(600, PACES[PACES.length - 1].wpm)} depending on pace. If the video is only long to qualify for mid-roll ads, note the line is 8 minutes, about ${words(480, NARRATOR_WPM)} words at the same pace, and a padded script costs you more in viewers leaving than it earns in ads.`,
  },
  {
    q: "How many words should a YouTube Short or TikTok script be?",
    a: `For a 60-second Short, about ${SIXTY.words.target} words, and no more than ${SIXTY.words.max}, or the voice has to rush. For TikTok's Creator Rewards, which only pays on videos over a minute, write ${words(65, NARRATOR_WPM)} to ${words(90, NARRATOR_WPM)} words to land between 65 and 90 seconds. Shorts and Reels both allow up to 3 minutes, but most narrated Shorts work best under a minute and a half.`,
  },
  {
    q: "Do AI voices read faster or slower than people?",
    a: "It depends on the voice and its settings. Most AI narrators read at a steady pace with short pauses at punctuation, which is why scripts for them can be timed so closely. Run one 100-word paragraph through the voice you use and time it; the seconds it takes divided into 6,000 is its words per minute. Set the slider to that number and every estimate after it will match.",
  },
  {
    q: "Why does the calculator count more words than my word processor?",
    a: "Because it counts numbers the way they're said. \"1858\" is one word on the page and two out loud (eighteen fifty-eight); \"$4.5M\" is five (four point five million dollars). Scripts with dates, prices and statistics run longer than their word count suggests. Text in [square brackets] is treated as a stage direction and not counted at all.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["words to minutes calculator", "speech time calculator", "script timer", "script length calculator", "how many words is a 1 minute speech", "words per minute calculator"],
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
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    breadcrumbLd(CRUMBS),
    faqLd(FAQS),
  ]);
}

function SourceLink({ source }: { source: { label: string; href: string } }): React.ReactElement {
  return (
    <a href={source.href} target="_blank" rel="noopener noreferrer" className="text-cv-text-secondary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
      {source.label}
    </a>
  );
}

/** A reference table: one row per value, one column per table pace. */
function PaceTable({ caption, head, rows }: { caption: string; head: string; rows: { label: string; cells: string[]; extra?: string }[] }): React.ReactElement {
  const hasExtra = rows.some((r) => r.extra !== undefined);
  return (
    <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
      <table className="w-full min-w-[420px] text-left text-body">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">
              {head}
            </th>
            {COLS.map((p) => (
              <th key={p.id} scope="col" className="px-4 py-3 text-right font-semibold">
                {p.label}
                <span className="block font-mono text-caption font-normal normal-case tracking-normal">{p.wpm} wpm</span>
              </th>
            ))}
            {hasExtra ? (
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Read silently
                <span className="block font-mono text-caption font-normal normal-case tracking-normal">{SILENT_READING_WPM} wpm</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-cv-border">
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="px-4 py-2.5 font-mono font-medium tabular-nums text-cv-text-primary">
                {r.label}
              </th>
              {r.cells.map((c, i) => (
                <td key={COLS[i].id} className={`px-4 py-2.5 text-right font-mono tabular-nums ${COLS[i].id === "narrator" ? "text-cv-text-primary" : "text-cv-text-secondary"}`}>
                  {c}
                </td>
              ))}
              {hasExtra ? <td className="px-4 py-2.5 text-right font-mono tabular-nums text-cv-text-tertiary">{r.extra}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const lengthLabel = (s: number): string => (s < 60 ? `${s} sec` : s < 3600 ? `${s / 60} min` : `${s / 3600} hr`);

export default async function WordsToMinutesPage({ searchParams }: { searchParams: Promise<CalculatorParams> }): Promise<React.ReactElement> {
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
            Words to <span className="text-cv-accent">minutes</span> calculator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Paste a script and see how long it takes to say, line by line, or turn a word count into minutes and a target length into words. At an average pace, 150 words is about a minute and 1,500 is about ten.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Five speaking paces, each with a source", "Numbers counted the way they're said", "Free, and your script never leaves the browser"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Calculator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <WordsToMinutesCalculator params={await searchParams} />
        </div>
      </section>

      {/* Reference tables: the two questions people search most, answered without touching the tool. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="charts-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="charts-heading" className={H2}>
              Words to minutes chart
            </h2>
            <p className={LEAD}>
              The same numbers the calculator uses, worked out for common word counts and common video lengths. The middle column is the pace narrated Shorts are written to; the outer two cover a calm reading and a fast one.
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-12">
            <Reveal>
              <h3 className="mb-4 text-title font-semibold text-cv-text-primary">How long is it to say?</h3>
              <PaceTable
                caption="Speaking time for common word counts at three paces, plus silent reading time"
                head="Words"
                rows={WORD_ROWS.map((w) => ({
                  label: w.toLocaleString("en-US"),
                  cells: COLS.map((p) => clock(secondsFor(w, p.wpm))),
                  extra: clock(secondsFor(w, SILENT_READING_WPM)),
                }))}
              />
            </Reveal>
            <Reveal delay={0.06}>
              <h3 className="mb-4 text-title font-semibold text-cv-text-primary">How many words do I need?</h3>
              <PaceTable
                caption="Words needed for common video and speech lengths at three paces"
                head="Length"
                rows={LENGTH_ROWS.map((s) => ({ label: lengthLabel(s), cells: COLS.map((p) => words(s, p.wpm)) }))}
              />
            </Reveal>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="paces-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="paces-heading" className={H2}>
              Where the five paces come from
            </h2>
            <p className={LEAD}>
              Words per minute is the only number that matters here, and most calculators pick one without saying why. Each preset below is tied to something you can check, or labelled as a rule of thumb when it isn&apos;t.
            </p>
            <p className="mt-4 text-body text-cv-text-secondary">
              For comparison, a large review of reading studies put the average adult reading aloud at {ORAL_READING_WPM} words a minute and reading silently at {SILENT_READING_WPM}. Reading a page aloud is quicker than performing
              a script for listeners, so every preset sits below that.
            </p>
            <p className="mt-4 text-body text-cv-text-secondary">
              Reading to a child at bedtime? The{" "}
              <Link href={toolPath("bedtime-story-generator")} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">
                bedtime story generator
              </Link>{" "}
              writes original stories to the calm pace, in 3, 5 or 8 minute lengths.
            </p>
          </Reveal>
          <ol className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {PACES.map((p, i) => (
              <Reveal key={p.id} delay={i * 0.05}>
                <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[4.5rem_170px_minmax(0,1fr)] sm:gap-6">
                  <span className="font-mono text-title font-semibold tabular-nums text-cv-text-primary">{p.wpm}</span>
                  <span>
                    <span className="block text-title font-semibold text-cv-text-primary">{p.label}</span>
                    <span className="block text-caption text-cv-text-tertiary">{p.use}</span>
                  </span>
                  <span className="col-start-2 text-body text-cv-text-secondary sm:col-start-3">{p.basis}</span>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="texts-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Reveal>
            <h2 id="texts-heading" className={H2}>
              Famous texts, timed
            </h2>
            <p className={LEAD}>
              Real word counts for passages people read aloud on video. The Gettysburg Address is the useful one to calibrate against: Lincoln&apos;s 272 words took about two minutes, a little slower than a Shorts narrator.
            </p>
            <p className="mt-4 text-body text-cv-text-secondary">
              Reading scripture on a channel? Our guide to{" "}
              <Link href={SCRIPTURE} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">
                Christian YouTube channel ideas
              </Link>{" "}
              covers which passages fit a Short and which translations you can use. To narrate a story rather than read it, start from the{" "}
              <Link href={nichePath("bible-stories")} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">
                Bible story video generator
              </Link>
              .
            </p>
          </Reveal>
          <Reveal delay={0.06}>
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[480px] text-left text-body">
                <caption className="sr-only">Word counts and speaking times for well-known texts</caption>
                <thead className="bg-cv-bg-deep text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Text</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Words</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Calm</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Narrator</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {TIMED_TEXTS.map((t) => (
                    <tr key={t.name}>
                      <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">
                        {t.name}
                        <span className="block text-caption font-normal text-cv-text-tertiary">{t.note}</span>
                      </th>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{t.words}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-secondary">{clock(secondsFor(t.words, PACES[0].wpm))}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-cv-text-primary">{clock(secondsFor(t.words, NARRATOR_WPM))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-caption text-cv-text-tertiary">Scripture counted in the King James Version, which is public domain in most countries. Modern translations run a few words longer or shorter.</p>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="method-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="method-heading" className={H2}>
              How the calculator counts
            </h2>
            <p className={LEAD}>Speaking time is spoken words divided by words per minute, plus any pauses you mark. The work is in counting what actually gets said.</p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
            <Reveal className="flex flex-col gap-6">
              {[
                {
                  title: "Numbers are read out in full",
                  body: "\"272\" is three spoken words (two hundred seventy-two), years are read in pairs (\"1863\" is eighteen sixty-three), and \"45%\" or \"$20\" picks up \"percent\" or \"dollars\". A script full of dates and statistics runs noticeably longer than its word count.",
                },
                {
                  title: "Stage directions don't count",
                  body: "Anything in [square brackets] is treated as a note for the editor, like [cut to map], and skipped. [pause] adds one second of silence; [pause 2s] adds two.",
                },
                {
                  title: "Every line gets a timestamp",
                  body: "Put one beat per line and the result lists when each line starts and ends. Copy the list to line visuals up with the voice, or to see which beat is eating your runtime.",
                },
                {
                  title: "Pace is the one input that changes everything",
                  body: "The same 300 words take 2:30 calmly and 1:46 fast. If you know your narrator, time 100 words of their reading and set the slider to match.",
                },
              ].map((item) => (
                <div key={item.title}>
                  <h3 className="text-title font-semibold text-cv-text-primary">{item.title}</h3>
                  <p className="mt-2 text-body text-cv-text-secondary">{item.body}</p>
                </div>
              ))}
            </Reveal>
            <Reveal delay={0.08} className="flex flex-col gap-6">
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">What it can&apos;t know</h3>
                <ul className="mt-3 flex flex-col gap-2 text-body text-cv-text-secondary">
                  <li>How long you hold a dramatic pause, laugh, or wait for slides. Mark the big ones with [pause].</li>
                  <li>Words that are slow to say. Long names and technical terms take longer than their count suggests.</li>
                  <li>Music intros and outros. Add their length on top of the speaking time.</li>
                </ul>
              </div>
              <div>
                <h3 className="text-title font-semibold text-cv-text-primary">Sources</h3>
                <ul className="mt-3 flex flex-col gap-2 text-body">
                  {[SOURCES.brysbaert, SOURCES.acx, SOURCES.gettysburg, SOURCES.midroll, SOURCES.tiktok].map((s) => (
                    <li key={s.href}>
                      <SourceLink source={s} />
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>

          <Reveal className="mt-12 flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold text-cv-text-primary">Writing a Short, not just timing one?</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                The step-by-step guide covers the whole job: the niche, a hook in the first line, a script sized to the word budget, visuals and captions.
              </p>
            </div>
            <Link href={HOWTO} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              How to make faceless Shorts
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Script length, speaking pace and how the count works." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Skip the timing: get a script written to length"
            lead={`Give CreatVid a topic and pick 30, 60 or 90 seconds. It writes to the word budget (${NARRATOR_WPM} words a minute), then adds a voice, a visual for every line and captions.`}
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or write it yourself:{" "}
              <Link href={toolPath("youtube-shorts-script-generator")} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Shorts script generator
              </Link>
              {" · "}
              <Link href="/faceless-videos" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Faceless video generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
