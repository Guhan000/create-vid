import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { VideoIdeasGenerator } from "../../components/tools/video-ideas/VideoIdeasGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { getTool, toolPath } from "@/lib/content/tools";
import { IDEA_COUNT, IDEA_FORMATS } from "@/lib/content/video-ideas";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("video-ideas-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Video Ideas Generator for Shorts & TikTok (Free)";
const DESCRIPTION =
  "Get 10 video ideas for your niche, one per proven short-form format, each with a title, an opening line and what to show on screen. Free, no sign-up.";
const CHANNEL_TOOL = toolPath("faceless-channel-ideas");
const SHORTS_IDEAS = postPath("youtube-shorts-ideas");
const CHANNEL_POST = postPath("faceless-youtube-channel-ideas");
const OG_IMAGE = contentOgImage("tool-video-ideas-generator.jpg", "Video ideas generator for YouTube Shorts, TikTok and Reels - CreatVid");

const HOW = [
  { title: "Name your niche", body: "What the channel covers, in a few words: \"retro gaming\", \"easy weeknight dinners\", \"Spanish for travelers\"." },
  { title: "Say who's watching", body: "Optional, but \"for busy parents\" or \"for total beginners\" changes which mistakes, questions and comparisons are worth a video." },
  { title: "Take the idea to the next tool", body: "Every idea links to the script, title and hashtag generators with the idea filled in, or straight to CreatVid to make the video." },
];

const PIPELINE = [
  { step: "Idea", body: "A subject, a format and an angle.", href: null },
  { step: "Hook", body: "The first line that stops the swipe.", href: toolPath("hook-generator") },
  { step: "Script", body: "Timed narration in five beats.", href: toolPath("youtube-shorts-script-generator") },
  { step: "Title", body: "What searchers and browsers read.", href: toolPath("youtube-shorts-title-generator") },
  { step: "Hashtags", body: "Labels sized to each app's rules.", href: toolPath("hashtag-generator") },
];

const PICKING = [
  { title: "Pick the three you could make today", body: "An idea you need a week of research for is a worse idea for now. Speed matters more than polish when you're finding what works." },
  { title: "Spread them across formats", body: "Three ideas in three formats tell you more than three of the same kind. The format is the thing you're really testing." },
  { title: "Keep the ones that leave a question", body: "A myth, a versus, a \"why\": the ideas that end with viewers wanting to argue or ask are the ones that get comments." },
  { title: "Save the rest as a series", body: "When one format works, the other nine ideas are your next videos in it. Run the generator again for the same niche to get more." },
];

const FAQS = [
  {
    q: "What's the difference between this and the channel ideas generator?",
    a: "The channel ideas generator is for before you start: it turns your interests into three whole channel concepts with names, a setup and costs. This tool is for after: you already have a niche and need the next ten videos for it.",
  },
  {
    q: "Are the ideas for YouTube Shorts, TikTok or Reels?",
    a: "All three. The formats are the ones that work in any short vertical feed, and each idea comes with a visual you can make without filming yourself, so the same video can go to every platform.",
  },
  {
    q: "Why ten formats instead of ten random ideas?",
    a: "Because random ideas tend to be the same video ten times. One idea per format gives you a mix of search-friendly videos (how-tos, questions, comparisons) and feed-friendly ones (myths, stories, POV moments), and tells you which kind your audience prefers once you post them.",
  },
  {
    q: "Can I trust the facts in the ideas?",
    a: "Treat them as leads. The generator is told never to invent numbers, studies or events and to stick to well-known facts, but it can still be wrong. Check any fact, date or name before it goes into a script.",
  },
  {
    q: "Is there a limit?",
    a: "Yes. It's free and needs no account, so each visitor gets a handful of runs every few minutes and a daily allowance, and there's a cap across everyone. If you hit it, the message tells you when you can run it again.",
  },
  {
    q: "Is what I type saved?",
    a: "Your niche and audience are sent to our server to write the ideas and aren't stored with your name or account. We keep a short-lived counter for rate limiting that uses a scrambled version of your IP address, not the address itself.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["video ideas generator", "youtube video ideas generator", "youtube shorts ideas generator", "tiktok video ideas generator", "content ideas generator"],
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

export default function VideoIdeasGeneratorPage(): React.ReactElement {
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
            Video <span className="text-cv-accent">ideas</span> generator for Shorts, TikTok and Reels
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Type your niche and get {IDEA_COUNT} ideas for your next videos, one per proven short-form format. Each comes with a working title, the first line to say and what to show on screen, so you can make it without a camera.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`${IDEA_COUNT} formats, ${IDEA_COUNT} different subjects`, "A hook and a visual for each", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Video ideas generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <VideoIdeasGenerator />
        </div>
      </section>

      {/* How to use: rows, like a checklist */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to use it
            </h2>
            <p className={LEAD}>One niche in, a week and a half of videos out.</p>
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

      {/* Formats */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="formats-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="formats-heading" className={H2}>
              The {IDEA_COUNT} formats behind every idea
            </h2>
            <p className={LEAD}>
              A topic alone isn&apos;t a video. A format is what turns &ldquo;houseplants&rdquo; into something with a start, a turn and an end. Every run uses each of these once, so you get a mix of videos people search for and videos that win in the feed.
            </p>
          </Reveal>
          <ul className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-5">
            {IDEA_FORMATS.map((f, i) => (
              <li key={f.id} className="flex flex-col gap-2 bg-cv-bg-deep p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <span className="rounded-full border border-cv-border px-2 py-0.5 text-caption text-cv-text-secondary">{f.surface === "Both" ? "Search + feed" : f.surface}</span>
                </div>
                <p className="text-title font-semibold text-cv-text-primary">{f.name}</p>
                <p className="text-body text-cv-text-secondary">{f.job}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-[680px] text-body text-cv-text-secondary">
            Want to see each format worked through across different niches?{" "}
            <Link href={SHORTS_IDEAS} className="font-medium text-cv-text-primary underline underline-offset-4 hover:text-cv-accent">
              50 YouTube Shorts ideas
            </Link>{" "}
            has five examples of every one, each with an opening line.
          </p>
        </div>
      </section>

      {/* Idea to posted video */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="pipeline-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="pipeline-heading" className={H2}>
              From idea to a posted Short
            </h2>
            <p className={LEAD}>Each idea links straight into the next free tool with the idea already filled in. Or skip the parts and let CreatVid make the whole video.</p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {PIPELINE.map((p, i) => (
              <li key={p.step} className="flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-deep p-5">
                <span className="font-mono text-label font-semibold text-cv-accent">{String(i + 1).padStart(2, "0")}</span>
                {p.href ? (
                  <Link href={p.href} className="text-title font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                    {p.step}
                  </Link>
                ) : (
                  <p className="text-title font-semibold text-cv-text-primary">{p.step}</p>
                )}
                <p className="text-body text-cv-text-secondary">{p.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Picking */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="pick-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="pick-heading" className={H2}>
              How to pick from ten ideas
            </h2>
            <p className={LEAD}>You won&apos;t make all ten this week, and you shouldn&apos;t try. Here&apos;s how to choose.</p>
            <Link href={CHANNEL_TOOL} className="mt-6 inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              No niche yet? Start with the channel ideas generator
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {PICKING.map((r, i) => (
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
          <FaqList faqs={FAQS} lead="What the generator does, and what to check before you use an idea." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Found an idea you like? It can be a video in minutes."
            lead="Paste the idea into CreatVid. It writes the script, records the voice, builds a visual for every line and times the captions to each word."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Choosing a niche first?{" "}
              <Link href={CHANNEL_POST} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Faceless YouTube channel ideas
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
