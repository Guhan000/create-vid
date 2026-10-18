import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { HoverVideo } from "../../components/landing/HoverVideo";
import { SAMPLES } from "../../components/landing/landing-samples";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { RedditPostGenerator } from "../../components/tools/reddit-post/RedditPostGenerator";
import { getTool, toolPath } from "@/lib/content/tools";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("reddit-post-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Free Reddit Post Generator for Story Videos (No Sign-Up)";
const DESCRIPTION =
  "Make a Reddit-style post image for TikTok, Shorts and Reels story videos. Edit the subreddit, title and upvotes, then download a transparent PNG. Free.";
const GUIDE = postPath("how-to-make-reddit-story-videos");
const FAKE_TEXT = toolPath("fake-text-message-generator");
const OG_IMAGE = contentOgImage("tool-reddit-post-generator.jpg", "Reddit post generator - CreatVid");

const FAQS = [
  {
    q: "Is the Reddit post generator free?",
    a: "Yes. No sign-up, no watermark and no limit on how many images you make.",
  },
  {
    q: "Is anything uploaded?",
    a: "No. The image is drawn and exported in your browser, including any avatar you add. Nothing is sent to our servers.",
  },
  {
    q: "What size is the image?",
    a: "A transparent PNG, 560px wide at 1x, 1120px at 2x and 1680px at 3x. 2x is sharp enough for a 1080 × 1920 video.",
  },
  {
    q: "How do I use it in a TikTok or Shorts video?",
    a: "Place the image in the upper third of a 9:16 video over your gameplay for the first 2–3 seconds while the narrator reads the title, then let the captions take over.",
  },
  {
    q: "Is this affiliated with Reddit?",
    a: "No. It makes a Reddit-style card for story videos and mockups. Don't use it to impersonate real people or pass off made-up posts as real ones.",
  },
  {
    q: "Can I turn the post into a full video automatically?",
    a: "Yes. Press \"Make the video\" under the preview and CreatVid fills in the story, then adds the voiceover, captions and gameplay for you. The card itself isn't part of the render yet, so download it here and place it over the opening seconds in your editor.",
  },
];

const HOW = [
  { title: "Write the post", body: "Subreddit, username, title and an optional line of text. Or press Example for a ready-made story." },
  { title: "Style it", body: "Dark or light card, upvotes, comments, awards and your own avatar." },
  { title: "Download", body: "Export a transparent PNG at up to 3x, or copy it straight into your editor." },
];

const USES = [
  "The hook card at the start of Reddit story videos",
  "AITA, revenge and confession storytime channels",
  "Thumbnails and covers for story Shorts",
  "Mockups for presentations and social posts",
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["reddit post generator", "fake reddit post generator", "reddit story template", "reddit post template for tiktok", "reddit story image"],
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

export default function RedditPostGeneratorPage(): React.ReactElement {
  return (
    <ContentShell jsonLd={jsonLd()}>
      <section className="relative overflow-hidden px-4 pb-10 pt-8 sm:px-6 lg:px-10 lg:pt-12" aria-labelledby="tool-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="tool-heading"
            className="max-w-[24ch] font-display text-[clamp(2.25rem,3.4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Free <span className="text-cv-accent">Reddit post</span> generator
          </h1>
          <p className="mt-5 max-w-[620px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Make the Reddit-style card that opens every story video. Edit it live, then download a transparent PNG for TikTok, Shorts or Reels.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Free, no sign-up", "No watermark", "Nothing uploaded"].map((p) => (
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
          <RedditPostGenerator />
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[640px]">
            <h2 id="how-heading" className={H2}>
              How to make a Reddit post image
            </h2>
            <p className={LEAD}>Three steps, about thirty seconds.</p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            {HOW.map((s, i) => (
              <li key={s.title}>
                <Reveal delay={i * 0.08} className="h-full">
                  <div className="h-full rounded-lg border border-cv-border bg-cv-bg-deep p-6">
                    <span className="flex size-8 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated font-mono text-label font-bold text-cv-text-primary">
                      {i + 1}
                    </span>
                    <h3 className="mt-5 text-title font-semibold text-cv-text-primary">{s.title}</h3>
                    <p className="mt-2 text-body text-cv-text-secondary">{s.body}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="video-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 items-center gap-10 md:grid-cols-[minmax(0,620px)_280px] md:justify-between lg:gap-20">
          <Reveal>
            <h2 id="video-heading" className={H2}>
              From post to finished Short
            </h2>
            <p className={LEAD}>
              The card is the hook. The video needs a voice reading the story, word-by-word captions and gameplay underneath. Our guide covers each step, or CreatVid does it all from the same post.
            </p>
            <ul className="mt-6 flex flex-col gap-3">
              {USES.map((u) => (
                <li key={u} className="flex items-start gap-3 text-body-lg text-cv-text-primary">
                  <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border border-cv-border-strong bg-cv-bg-elevated">
                    <Check className="size-3" strokeWidth={2.5} aria-hidden />
                  </span>
                  {u}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
              <Link
                href={GUIDE}
                className="inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline"
              >
                Read: How to make Reddit story videos
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href={FAKE_TEXT}
                className="inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline"
              >
                Chat story instead? Fake text generator
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </Reveal>
          <Reveal delay={0.1} className="mx-auto w-full max-w-[280px]">
            <HoverVideo sample={SAMPLES.gameplay} inViewAutoplay showControl={false} className="aspect-[9/16] w-full rounded-xl border border-cv-border-strong" />
            <p className="mt-3 text-center text-caption text-cv-text-tertiary">A gameplay story video made in CreatVid</p>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Everything about the generator, in short." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Turn your story into a video"
            lead="Paste the story, pick Minecraft, Subway Surfers or GTA, and get a narrated, captioned Short in minutes."
            href="/dashboard/create/gameplay"
          />
        </div>
      </div>
    </ContentShell>
  );
}
