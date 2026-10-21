import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { ChannelIdeasGenerator } from "../../components/tools/channel-ideas/ChannelIdeasGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { LIVE_NICHES, nicheLabel, nichePath } from "@/lib/content/niches";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("faceless-channel-ideas");
const PATH = toolPath(TOOL.slug);
const TITLE = "Faceless Channel Idea Generator (Free)";
const DESCRIPTION =
  "Turn your interests into 3 faceless channel ideas: names, a ready video setup, monthly cost, likely Shorts pay and 6 first videos. Free, no sign-up.";
const HOWTO = postPath("how-to-make-faceless-youtube-shorts");
const NICHES_POST = postPath("faceless-youtube-channel-ideas");
const CALCULATOR = toolPath("youtube-shorts-money-calculator");
const VIDEO_IDEAS = toolPath("video-ideas-generator");
const OG_IMAGE = contentOgImage("tool-faceless-channel-ideas.jpg", "Faceless channel idea generator - CreatVid");

const FAQS = [
  {
    q: "Why three channel ideas instead of one?",
    a: "Ask an AI for one niche and you tend to get the most obvious one. Three different angles on the same interests show you the range, and the one you'd actually enjoy making for a year is often not the first.",
  },
  {
    q: "Are the channel names available?",
    a: "The generator doesn't check. Search each name on YouTube, TikTok and Instagram before you make a logo, and check trademarks if you plan to sell anything under it.",
  },
  {
    q: "How accurate are the cost and earnings numbers?",
    a: "The cost comes from CreatVid's current credit rates, so it's exact for a 60-second video with voice, music and captions. The earnings range is an estimate: it applies the creator-reported Shorts RPM ranges from our money calculator to the audience the niche is likely to draw, and you only earn once you're in the YouTube Partner Program.",
  },
  {
    q: "Can I trust the facts in the video ideas?",
    a: "Check them. The generator is told to use only well-documented facts and never invent numbers or dates, but it can still get a detail wrong. Anything with a date, a number or a name deserves a quick search before you make the video.",
  },
  {
    q: "Is there a limit?",
    a: "Yes. It's free and needs no account, so each visitor gets a few runs every few minutes and a daily allowance, and there's a cap across everyone. If you hit it, the message tells you when you can run it again.",
  },
  {
    q: "Is what I type saved?",
    a: "Your interests are sent to our server to write the ideas and aren't stored with your name or account. We keep a short-lived counter for rate limiting that uses a scrambled version of your IP address, not the address itself.",
  },
];

const HOW = [
  { title: "Describe what you know, not what's trending", body: "Something you could talk about for a year beats a niche picked from a \"most profitable\" list. \"Old cars and how engines work\" gives sharper ideas than \"cars\"." },
  { title: "Set a pace you can keep", body: "Daily is common, but a pace you hold for three months beats one you drop in week two. The monthly cost follows whatever you pick." },
  { title: "Run it twice with different looks", body: "Real footage and AI visuals lead to different channels from the same interests. Compare both before you choose." },
];

/** How to check a concept before building a channel on it. Page-only copy. */
const TESTS = [
  {
    title: "Write 30 titles",
    body: "The six ideas here are a start. If you can't get to 30 titles of your own in one sitting, the niche is too narrow or you don't know it well enough yet.",
  },
  {
    title: "Search the niche on YouTube",
    body: "Search the niche with \"shorts\" and look at channels started in the last year. Several small channels getting views means the audience exists and nobody owns it. No results at all usually means no demand, not a gap.",
  },
  {
    title: "Check the name everywhere",
    body: "Search it on YouTube, TikTok and Instagram before you design anything. A name that's taken on one platform splits your audience.",
  },
  {
    title: "Make three videos before deciding",
    body: "Post three from the list and compare Viewed vs. swiped away in YouTube Studio. One weak video is noise. Three tell you whether the angle holds.",
  },
];

/** What each number on a concept means, so nobody mistakes an estimate for a promise. */
const METHOD = [
  {
    what: "Setup",
    how: "Every format, voice, visual style, caption look and music track is a real CreatVid option. If the AI names one that doesn't exist, the tool swaps in the closest default.",
  },
  {
    what: "Cost",
    how: "Credits for one 60-second video with voice, music and captions at CreatVid's current rates, times the videos a month at your pace. The plan shown is the smallest whose monthly credits cover it.",
  },
  {
    what: "Shorts ad pay",
    how: "Estimated pay per 1,000 engaged views for the audience the niche tends to draw, from the same creator-reported ranges as the Shorts money calculator. YouTube doesn't publish Shorts RPM, so read it as a range.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["faceless channel ideas generator", "faceless youtube channel ideas", "youtube niche generator", "faceless niche ideas", "youtube channel name generator"],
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

export default function ChannelIdeasPage(): React.ReactElement {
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
            Faceless <span className="text-cv-accent">channel idea</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Tell it what you could talk about for a year. You get three channel concepts, each with names, the exact video setup, what it costs to post at your pace, what Shorts in that niche tend to pay, and six first videos.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["3 concepts, not 3 rewordings", "Real costs and pay estimates", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Channel idea generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <ChannelIdeasGenerator />
        </div>
      </section>

      {/* How to use: rows, like a checklist */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to get ideas worth building on
            </h2>
            <p className={LEAD}>The generator does the brainstorming. What you put in decides how good it is.</p>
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

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="test-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="test-heading" className={H2}>
              Test a concept before you commit to it
            </h2>
            <p className={LEAD}>An idea that looks good on screen can still be the wrong channel for you. Four checks, about an hour in total, catch most of them.</p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2" style={{ listStyle: "none", padding: 0 }}>
            {TESTS.map((t, i) => (
              <li key={t.title} className="flex flex-col gap-2 bg-cv-bg-deep p-6">
                <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{t.title}</p>
                <p className="text-body text-cv-text-secondary">{t.body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-body text-cv-text-secondary">
            Want to compare niches side by side first? See{" "}
            <Link href={NICHES_POST} className="text-cv-text-primary underline-offset-4 hover:underline">
              24 faceless channel ideas, scored
            </Link>
            . The full process, from niche to posted Short, is in{" "}
            <Link href={HOWTO} className="text-cv-text-primary underline-offset-4 hover:underline">
              how to make faceless YouTube Shorts
            </Link>
            . Picked a niche? The{" "}
            <Link href={VIDEO_IDEAS} className="text-cv-text-primary underline-offset-4 hover:underline">
              video ideas generator
            </Link>{" "}
            writes your next ten videos for it.
          </p>
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="method-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="method-heading" className={H2}>
              Where the numbers come from
            </h2>
            <p className={LEAD}>
              Each concept shows a cost and a pay estimate. One is exact, one is a range. To change the audience or views, open the{" "}
              <Link href={CALCULATOR} className="text-cv-text-primary underline-offset-4 hover:underline">
                Shorts money calculator
              </Link>
              .
            </p>
          </Reveal>
          <dl className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {METHOD.map((m, i) => (
              <Reveal key={m.what} delay={i * 0.06}>
                <div className="grid grid-cols-1 gap-1 py-5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-6">
                  <dt className="text-title font-semibold text-cv-text-primary">{m.what}</dt>
                  <dd className="text-body-lg text-cv-text-secondary">{m.how}</dd>
                </div>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      {LIVE_NICHES.length > 0 ? (
        <section className="px-4 pt-16 sm:px-6 lg:px-10 lg:pt-24" aria-labelledby="niches-heading">
          <div className="mx-auto max-w-content">
            <Reveal className="flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:p-8">
              <h2 id="niches-heading" className="text-title font-semibold text-cv-text-primary">
                Already know your niche?
              </h2>
              <p className="text-body text-cv-text-secondary">These are set up end to end, with hooks, an example script, the settings that work and real sample videos.</p>
              <ul className="flex flex-wrap gap-x-6 gap-y-3">
                {LIVE_NICHES.map((niche) => (
                  <li key={niche.slug}>
                    <Link href={nichePath(niche.slug)} className="inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                      {nicheLabel(niche)} video generator
                      <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>
      ) : null}

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="How the generator works and what to do with what it suggests." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="A channel starts with one video."
            lead="Pick a concept and press Make it. CreatVid writes the script, records the voice, builds every scene and times the captions to each word."
            href="/dashboard/create/faceless"
          />
        </div>
      </div>
    </ContentShell>
  );
}
