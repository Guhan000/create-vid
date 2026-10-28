import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { DescriptionGenerator } from "../../components/tools/descriptions/DescriptionGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { YOUTUBE_LIMITS } from "@/lib/content/descriptions";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("youtube-description-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "YouTube Description Generator (Free, No Sign-Up)";
const DESCRIPTION =
  "Write a YouTube description in seconds: three opening lines to pick from, chapters checked against YouTube's rules and a 5,000 limit counter. Free.";
const TITLE_TOOL = toolPath("youtube-shorts-title-generator");
const HASHTAG_TOOL = toolPath("hashtag-generator");
const SEO_POST = postPath("youtube-seo");
const THUMB_GUIDE = postPath("youtube-thumbnail-size");
const OG_IMAGE = contentOgImage("tool-youtube-description-generator.jpg", "YouTube description generator - CreatVid");

const HOW = [
  {
    title: "Pick the format and describe the video",
    body: "\"Repotting a root-bound snake plant and splitting the pups\" gets a description about that video. \"Plants\" gets one that could sit under a thousand others, and YouTube asks for a unique description on every video.",
  },
  {
    title: "Add the phrase people would search",
    body: "Optional, but it's the part that helps search. The tool puts it in the first sentence, where YouTube and viewers both look, and uses it at most once more.",
  },
  {
    title: "Paste chapters and links, then choose an opening",
    body: "Chapters are checked line by line as you type. Switch between the three opening lines to see which one says the most before the cut-off, then copy the whole description.",
  },
];

/** What a description holds, top to bottom, and why each part is there. */
const ANATOMY = [
  {
    part: "Opening line",
    job: "Says what the video is, with the main search phrase in the first sentence.",
    why: "It's what shows before \"more\" on the watch page and in search results. YouTube's own tip is to use the first lines to describe the video.",
  },
  {
    part: "Summary",
    job: "Two or three sentences on what the video covers and who it's for.",
    why: "Gives a viewer who opened the description a reason to keep watching, in words a search can match.",
  },
  {
    part: "In this video",
    job: "Short lines naming the topics the video covers.",
    why: "Easy to skim, and each line names a subject someone might search for on its own.",
  },
  {
    part: "Chapters",
    job: "Timestamps from 0:00 with a name for each part.",
    why: "Viewers can jump to the part they came for, and Google Search can show them as key moments.",
  },
  {
    part: "Links",
    job: "The recipe, the gear, the playlist, the full episode.",
    why: "Clickable on long videos only. YouTube suggests linking related playlists and crediting collaborators here.",
  },
  {
    part: "Closing line",
    job: "One real question or a reason to subscribe.",
    why: "Ends on something a viewer can actually do, instead of a wall of \"like and subscribe\".",
  },
];

const RULES = [
  {
    rule: "Length",
    value: `${YOUTUBE_LIMITS.description.toLocaleString("en-US")} characters`,
    detail: `In YouTube Studio. Tools that post through YouTube's API, schedulers included, are held to ${YOUTUBE_LIMITS.descriptionBytes.toLocaleString("en-US")} bytes, so emoji-heavy or non-Latin descriptions run out sooner.`,
    source: "YouTube Help: Edit video settings; YouTube Data API",
  },
  {
    rule: "Characters",
    value: "No < or >",
    detail: "YouTube rejects both angle brackets in titles and descriptions. The tool strips them from everything it writes and everything you paste.",
    source: "YouTube Data API, videos resource",
  },
  {
    rule: "Chapters",
    value: `0:00 · ${YOUTUBE_LIMITS.chaptersMin}+ · ${YOUTUBE_LIMITS.chapterMinSeconds}s each`,
    detail: "The first timestamp is 0:00, there are at least three, they go up in order and every chapter lasts at least 10 seconds. Your own chapters replace the automatic ones.",
    source: "YouTube Help: Video chapters",
  },
  {
    rule: "Hashtags",
    value: `${YOUTUBE_LIMITS.hashtagsShown} shown, over ${YOUTUBE_LIMITS.hashtagsIgnoredOver} ignored`,
    detail: "Up to three hashtags from the description show by the title. Add more than 60 and YouTube ignores every one of them.",
    source: "YouTube Help: Use hashtags for YouTube videos",
  },
  {
    rule: "Shorts links",
    value: "Not clickable",
    detail: "Since August 31, 2023, links in Shorts descriptions and comments are plain text. Use Related video in Studio to point a Short to one of your videos.",
    source: "YouTube announcement, August 2023",
  },
  {
    rule: "Keyword lists",
    value: "Against policy",
    detail: "Adding excessive tags to a description is against YouTube's spam, deceptive practices and scams policy. Say the main phrase in a sentence instead of listing variations.",
    source: "YouTube Help: Add tags to your videos",
  },
];

const FORMATS = [
  {
    name: "Long video",
    points: [
      "Shown on the watch page under the title, and partly in search results.",
      "Room for a summary, a list of what's covered, chapters and links.",
      "Links are clickable, so this is where the recipe, gear or full episode goes.",
    ],
  },
  {
    name: "Short",
    points: [
      "In the Shorts feed viewers see the title, not the description. It's read when they open it.",
      "Keep it to the opening, one useful line and a closing line.",
      "No clickable links and no chapters, so the tool leaves both out.",
    ],
  },
];

const MISTAKES = [
  {
    title: "Opening with \"In today's video\"",
    body: "The first line is the only one most people see, and in search it sits under the title. Spend it on what the video is, not on a greeting.",
  },
  {
    title: "The same description on every video",
    body: "A copied block of links and a channel bio under every upload tells YouTube nothing about this video. YouTube recommends a unique description each time; keep the shared links, but write a new top.",
  },
  {
    title: "A paragraph of keywords at the bottom",
    body: "\"Snake plant, snake plant care, how to repot snake plant…\" reads as spam to viewers, and excessive tags in a description are against YouTube's spam policy. Use the main phrase once, in a sentence.",
  },
  {
    title: "Chapters that silently don't show",
    body: "A missing 0:00, only two timestamps or a 6-second chapter and the chapters simply don't appear. The checker above catches each of those before you publish.",
  },
];

const FAQS = [
  {
    q: "How long should a YouTube description be?",
    a: `There's no minimum, and the limit is ${YOUTUBE_LIMITS.description.toLocaleString("en-US")} characters. Length isn't what counts: the first sentence or two is what viewers and search results show, so that's where the effort goes. For a long video, an opening, a short summary, a few lines on what's covered, chapters and your links is plenty. For a Short, two or three lines.`,
  },
  {
    q: "What should the first line of a YouTube description say?",
    a: "What the video is, in the words someone would search. YouTube's own advice is to describe the video in the first lines and to use the same one or two main words in the title and the description. Save the greeting, links and channel bio for further down.",
  },
  {
    q: "How do I add chapters to a YouTube video?",
    a: "Type them into the description, one per line, each starting with a timestamp: the first at 0:00, at least three in total, in order, each at least 10 seconds long. YouTube turns them into chapters when you save. Paste yours into the Chapters box above and it tells you exactly which rule a line breaks.",
  },
  {
    q: "Can you put links in a YouTube Shorts description?",
    a: "You can type them, but they won't be clickable: YouTube stopped making links in Shorts descriptions and comments clickable from August 31, 2023, to cut down on spam. To send Shorts viewers to one of your own videos, use the Related video option when editing the Short in YouTube Studio.",
  },
  {
    q: "Should I put hashtags in my YouTube description?",
    a: "A few. Up to three of them show by the title, and a video with more than 60 has all of its hashtags ignored. This tool leaves them out so the description reads cleanly; the hashtag generator picks a set that fits YouTube's rules.",
  },
  {
    q: "Is what I type saved?",
    a: "The video topic and search phrase go to our server so the description can be written, and aren't stored with your name or account. Chapters and links never leave your browser: they're added to the text on your device. Rate limiting uses a scrambled version of your IP address, not the address itself.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "youtube description generator",
    "youtube video description generator",
    "ai youtube description generator",
    "youtube shorts description generator",
    "youtube description template",
  ],
  alternates: { canonical: PATH },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    url: PATH,
    title: TITLE,
    description: DESCRIPTION,
    images: [OG_IMAGE],
  },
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

export default function DescriptionGeneratorPage(): React.ReactElement {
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
            YouTube <span className="text-cv-accent">description</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Describe your video or Short and get a description ready to paste: three opening lines that put your search phrase first, a summary, what the video covers and a closing line. Add chapters and links, and it checks them against YouTube&apos;s rules.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Long videos and Shorts", "Chapter checker built in", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="YouTube description generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <DescriptionGenerator />
        </div>
      </section>

      {/* How to use: rows, like a checklist */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to use it
            </h2>
            <p className={LEAD}>A sentence about the video in, a description you can paste into YouTube Studio out.</p>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {HOW.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.06}>
                <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-title font-semibold text-cv-text-primary">{s.title}</p>
                    <p className="mt-1 text-body-lg text-cv-text-secondary">{s.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Anatomy */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="anatomy-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="anatomy-heading" className={H2}>
              What to put in a YouTube description, in order
            </h2>
            <p className={LEAD}>
              Six parts, most important first, because most viewers stop reading after the first line. This is the template the generator fills in.
            </p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-3">
            {ANATOMY.map((a, i) => (
              <li key={a.part} className="flex flex-col gap-2 bg-cv-bg-deep p-6">
                <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{a.part}</p>
                <p className="text-body text-cv-text-secondary">{a.job}</p>
                <p className="mt-2 text-caption text-cv-text-tertiary">
                  <span className="font-medium text-cv-text-secondary">Why: </span>
                  {a.why}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* YouTube's rules */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="rules-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="rules-heading" className={H2}>
              YouTube&apos;s description rules in 2026
            </h2>
            <p className={LEAD}>Every limit the tool checks, as YouTube states it. Checked October 2026.</p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-2 lg:grid-cols-3">
            {RULES.map((r) => (
              <div key={r.rule} className="flex flex-col gap-2 bg-cv-bg-deep p-6">
                <p className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">{r.rule}</p>
                <p className="text-title font-semibold text-cv-text-primary">{r.value}</p>
                <p className="text-body text-cv-text-secondary">{r.detail}</p>
                <p className="mt-auto border-t border-cv-border pt-3 text-caption text-cv-text-tertiary">Source: {r.source}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-2">
            {FORMATS.map((f) => (
              <div key={f.name} className="flex flex-col gap-4 bg-cv-bg-deep p-6 sm:p-7">
                <p className="text-title font-semibold text-cv-text-primary">Description for a {f.name.toLowerCase()}</p>
                <ul className="flex flex-col gap-2.5">
                  {f.points.map((p) => (
                    <li key={p} className="flex gap-2.5 text-body text-cv-text-secondary">
                      <Check className="mt-1 size-4 shrink-0 text-cv-text-tertiary" aria-hidden />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mistakes */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="mistakes-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="mistakes-heading" className={H2}>
              Description mistakes that cost you views
            </h2>
            <p className={LEAD}>
              The generator avoids these by design. The description is one part of being found; how titles, thumbnails, watch time and your channel&apos;s focus fit together is in our YouTube SEO guide.
            </p>
            <Link href={SEO_POST} className="mt-6 inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              YouTube SEO: how search ranks videos
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href={THUMB_GUIDE} className="mt-3 flex w-fit items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              YouTube thumbnail size and rules
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {MISTAKES.map((m, i) => (
              <Reveal key={m.title} delay={i * 0.05}>
                <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-title font-semibold text-cv-text-primary">{m.title}</p>
                    <p className="mt-1 text-body-lg text-cv-text-secondary">{m.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Length, the first line, chapters, links on Shorts and hashtags." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="The description is written. Now make the video."
            lead="Paste your topic. CreatVid writes the script, records the voice, builds a visual for every line, adds word-by-word captions and schedules it to YouTube with your title and description."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Before you publish:{" "}
              <Link href={TITLE_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Title generator
              </Link>
              {" · "}
              <Link href={HASHTAG_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Hashtag generator
              </Link>
              {" · "}
              <Link href={SEO_POST} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                YouTube SEO guide
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
