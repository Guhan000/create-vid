import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { TitleGenerator } from "../../components/tools/titles/TitleGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { TITLE_CHAR_TARGET, TITLE_COUNT, TITLE_STYLES } from "@/lib/content/titles";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("youtube-shorts-title-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "YouTube Shorts Title Generator (Free, No Sign-Up)";
const DESCRIPTION =
  "Get 8 YouTube Shorts titles for your topic, one per proven style, marked for search or the feed, with character counts. Add your hook so none repeat it.";
const HOOK_TOOL = toolPath("hook-generator");
const HOWTO = postPath("how-to-make-faceless-youtube-shorts");
const HOOKS_GUIDE = postPath("viral-hooks-for-shorts");
const HASHTAG_TOOL = toolPath("hashtag-generator");
const DESCRIPTION_TOOL = toolPath("youtube-description-generator");
const SEO_GUIDE = postPath("youtube-seo");
const THUMB_TOOL = toolPath("youtube-thumbnail-preview");
const OG_IMAGE = contentOgImage("tool-youtube-shorts-title-generator.jpg", "YouTube Shorts title generator - CreatVid");

const FAQS = [
  {
    q: "How long should a YouTube Shorts title be?",
    a: `YouTube allows up to 100 characters, but on a phone the Shorts player shows the title over the bottom of the video and cuts long ones off. The generator aims for ${TITLE_CHAR_TARGET} characters or fewer and puts the words that say what the video is about first, so the title still works when only the start is visible. Anything over ${TITLE_CHAR_TARGET} is flagged in orange.`,
  },
  {
    q: "Why does it ask for my hook?",
    a: "Because the title and the first spoken line do different jobs, and the most common mistake is making them say the same thing. With your hook in hand, the generator writes titles that share no more than a few words with it and add what it leaves out: the topic in plain words, a name, a number, a different angle.",
  },
  {
    q: "What do Search, Feed and Search + feed mean?",
    a: "Where each title earns its clicks. Search titles use the words people type, so the Short can be found weeks later. Feed titles are built for people who are already watching and glance down: a gap, a contrast, a callout. Most channels pick a search-style title for evergreen how-tos and explainers, and a feed-style title for stories and surprises.",
  },
  {
    q: "Should I add #shorts or other hashtags?",
    a: "The generator leaves hashtags out on purpose so you get clean titles to compare. If you use hashtags, pick a few specific ones that describe the video rather than a string of generic tags. The free hashtag generator sizes a set to each platform.",
  },
  {
    q: "Is there a limit?",
    a: "Yes. It's free and needs no account, so each visitor gets a handful of runs every few minutes and a daily allowance, and there's a cap across everyone. If you hit it, the message tells you when you can run it again.",
  },
  {
    q: "Is what I type saved?",
    a: "Your topic and hook are sent to our server to write the titles and aren't stored with your name or account. We keep a short-lived counter for rate limiting that uses a scrambled version of your IP address, not the address itself.",
  },
];

const HOW = [
  { title: "Describe the Short", body: "A topic with an angle works best: \"why airlines overbook\" beats \"airlines\"." },
  { title: "Paste your first line", body: "Optional, but it stops the titles from repeating what viewers already hear in the first second." },
  { title: "Pick by where it'll be found", body: "Evergreen explainers want a search title. Stories and surprises want a feed title. Copy the one that fits." },
];

const RULES = [
  { title: "Front-load the topic", body: "The first few words should say what the video is about. That's the part a phone always shows and the part search matches." },
  { title: "Don't repeat the hook", body: "Viewers hear the hook and read the title within a second of each other. Two versions of one sentence waste both." },
  { title: "Promise only what the video pays off", body: "A title that oversells gets the swipe-away it earned. The generator is told never to write bait the topic can't deliver." },
  { title: "One number, if it's real", body: "\"Two thirds of an octopus's neurons are in its arms\" works because it's true and checkable. A made-up percentage is a liability." },
  { title: "Sentence case, no shouting", body: "Capitalize the first word and names. ALL CAPS words and emoji strings read as spam in a list of titles." },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["youtube shorts title generator", "shorts title generator", "youtube shorts title ideas", "ai title generator for shorts", "tiktok title generator"],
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

export default function TitleGeneratorPage(): React.ReactElement {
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
            YouTube Shorts <span className="text-cv-accent">title</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Type what your Short is about and get {`${TITLE_COUNT} titles`}, one per style, each marked for search or the feed and counted against YouTube&apos;s limit. Add your hook and none of them will repeat it.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`${TITLE_COUNT} styles, not ${TITLE_COUNT} rewrites`, "Written around your hook", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Title generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <TitleGenerator />
        </div>
      </section>

      {/* How to use: rows, like a checklist */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to use it
            </h2>
            <p className={LEAD}>A title takes a minute to pick when you know where the Short will be found.</p>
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

      {/* Title vs hook */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="jobs-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="jobs-heading" className={H2}>
              A Shorts title isn&apos;t your hook
            </h2>
            <p className={LEAD}>
              In the feed, a Short is already playing before anyone reads its title. The hook has to win those first seconds on its own. The title works everywhere else: search results, your channel&apos;s Shorts tab, suggestions, and the line a viewer glances at once they&apos;re hooked.
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-2">
            <div className="flex flex-col gap-3 bg-cv-bg-deep p-6 sm:p-8">
              <p className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">The hook · heard</p>
              <p className="text-title font-semibold text-cv-text-primary">&ldquo;An octopus can open a jar from the inside. That&apos;s not even the strange part.&rdquo;</p>
              <p className="text-body text-cv-text-secondary">Spoken in the first seconds. Its only job is to stop the swipe, so it can hold back the topic and lean on surprise.</p>
            </div>
            <div className="flex flex-col gap-3 bg-cv-bg-deep p-6 sm:p-8">
              <p className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">The title · read</p>
              <p className="text-title font-semibold text-cv-text-primary">Why are octopuses so smart?</p>
              <p className="text-body text-cv-text-secondary">Read in search and lists, often without the video playing. It has to name the topic so the right people tap, and add what the hook didn&apos;t say.</p>
            </div>
          </div>
          <p className="mt-6 max-w-[680px] text-body text-cv-text-secondary">
            Need the hook first?{" "}
            <Link href={HOOK_TOOL} className="font-medium text-cv-text-primary underline underline-offset-4 hover:text-cv-accent">
              The viral hook generator
            </Link>{" "}
            writes eight opening lines for the same topic. Paste your favorite back here.
          </p>
        </div>
      </section>

      {/* Styles */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="styles-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="styles-heading" className={H2}>
              The {TITLE_COUNT} title styles, and where each one works
            </h2>
            <p className={LEAD}>Every run returns one title per style, in this order. Pick by where your Short will be found, then by what sounds like your channel.</p>
          </Reveal>
          <ul className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-4">
            {TITLE_STYLES.map((s, i) => (
              <li key={s.id} className="flex flex-col gap-2 bg-cv-bg-deep p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <span className="rounded-full border border-cv-border px-2 py-0.5 text-caption text-cv-text-secondary">{s.surface === "Both" ? "Search + feed" : s.surface}</span>
                </div>
                <p className="text-title font-semibold text-cv-text-primary">{s.name}</p>
                <p className="text-body text-cv-text-secondary">{s.job}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Rules */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="rules-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="rules-heading" className={H2}>
              Five rules every title here follows
            </h2>
            <p className={LEAD}>They&apos;re in the generator&apos;s instructions. Use them to check a title you wrote yourself, too.</p>
            <Link href={HOWTO} className="mt-6 inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Where the title fits: how to make faceless Shorts
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href={SEO_GUIDE} className="mt-3 flex w-fit items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              How YouTube search ranks titles and descriptions
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href={THUMB_TOOL} className="mt-3 flex w-fit items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Preview your title next to its thumbnail
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {RULES.map((r, i) => (
              <Reveal key={r.title} delay={i * 0.05}>
                <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-title font-semibold text-cv-text-primary">{r.title}</p>
                    <p className="mt-1 text-body-lg text-cv-text-secondary">{r.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="How the generator works and how to pick from what it writes." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="A good title needs a video that keeps its promise"
            lead="Paste your topic and title. CreatVid writes a script that pays it off, records the voice, builds every scene and times the captions to each word."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Working on the opening too?{" "}
              <Link href={HOOKS_GUIDE} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Viral hooks for Shorts
              </Link>
              {" · "}Adding hashtags?{" "}
              <Link href={HASHTAG_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Hashtag generator
              </Link>
              {" · "}
              <Link href={DESCRIPTION_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Description generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
