import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { FakeTextGenerator } from "../../components/tools/fake-text/FakeTextGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("fake-text-message-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Fake Text Message Generator for Story Videos";
const DESCRIPTION =
  "Make a fake text conversation for TikTok and Shorts story videos. Export a 1080×1920 PNG, transparent bubbles, or a ZIP with one frame per message. Free.";
const REDDIT_TOOL = toolPath("reddit-post-generator");
const REDDIT_GUIDE = postPath("how-to-make-reddit-story-videos");
const TEXT_STORY_GUIDE = postPath("how-to-make-fake-text-story-videos");
const HOOK_TOOL = toolPath("hook-generator");
const OG_IMAGE = contentOgImage("tool-fake-text-message-generator.jpg", "Fake text message generator - CreatVid");

const FAQS = [
  {
    q: "Is the fake text generator free?",
    a: "Yes. No sign-up, no watermark and no limit on how many images or ZIPs you make.",
  },
  {
    q: "Is anything uploaded?",
    a: "No. The conversation is drawn and exported in your browser, including any contact photo you add. Nothing is sent to our servers.",
  },
  {
    q: "What size are the images?",
    a: "Full screen exports are 9:16: 720 × 1280 at 2x and 1080 × 1920 at 3x, the exact size of a vertical video frame, so they drop into TikTok, Shorts or Reels without scaling. Bubbles only is a transparent PNG, 720 or 1080 pixels wide, as tall as the conversation.",
  },
  {
    q: "What's in the ZIP?",
    a: "One numbered PNG per message, each showing one more message than the last, so the chat builds up as you play the frames in order. Tick the typing option and a frame with the typing bubble goes in before each of their replies. If the contact is typing at the end, the last frame shows that too.",
  },
  {
    q: "Can I paste a whole conversation?",
    a: "Yes. Press Paste a script and put one message per line: \"Me: ...\" for yours, and the other person's name for theirs, like \"Sam: ...\". The first name becomes the contact. A line with no name is another message from whoever sent the line before.",
  },
  {
    q: "Is this affiliated with Apple or any messaging app?",
    a: "No. It draws a generic phone messaging screen for skits, story videos and mockups. It isn't a copy of any app, and it doesn't send real messages.",
  },
  {
    q: "Is it OK to post fake text conversations?",
    a: "For fiction, yes: text-story skits are a whole genre. Don't use real people's names or numbers, don't pass a made-up chat off as real evidence of something, and say it's a story when viewers could take it as real. Platforms remove content that misleads people or harasses someone, whatever tool made it.",
  },
];

const HOW = [
  { title: "Write the chat", body: "Type each message and tap the sender chip to switch sides, or paste a whole script at once." },
  { title: "Set the scene", body: "Contact name or photo, light or dark, blue or green bubbles, Read or Delivered, and a typing bubble." },
  { title: "Export", body: "One PNG of the screen, transparent bubbles to put over your footage, or a ZIP with a frame per message." },
];

const VIDEO_STEPS = [
  {
    title: "Hook with the first message",
    body: "The first bubble is your opening line, so it has to make someone stop. A question or a strange statement works: \"Are you awake\" at 3 AM does more than \"hey\".",
  },
  {
    title: "Export every step",
    body: "Download the ZIP. Each frame adds one message. Typing frames give the reader a beat before each reply lands.",
  },
  {
    title: "Time the frames to the reading",
    body: "Drop the frames on your editor's timeline in order. Hold each one long enough to read the new message, then add a typing frame before a reply that should feel like it's coming.",
  },
  {
    title: "Fill the bottom half",
    body: "Put gameplay or a looping background under the chat, the same way Reddit story videos do. It keeps the frame moving while people read.",
  },
  {
    title: "Add sound, end on the twist",
    body: "A message tone on each new bubble and a voice reading the lines both help. Save the reveal for the last message, then end the video.",
  },
];

const USES = [
  "Text-story skits and plot-twist chats",
  "Horror and creepy text stories",
  "Funny conversations for Shorts, TikTok and Reels",
  "Mockups for app demos, slides and storyboards",
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["fake text message generator", "fake text generator", "fake text conversation generator", "text story generator", "fake imessage generator for tiktok"],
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

export default function FakeTextMessageGeneratorPage(): React.ReactElement {
  return (
    <ContentShell jsonLd={jsonLd()}>
      <section className="relative overflow-hidden px-4 pb-10 pt-8 sm:px-6 lg:px-10 lg:pt-12" aria-labelledby="tool-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="tool-heading"
            className="max-w-[22ch] font-display text-[clamp(2.25rem,3.4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Fake <span className="text-cv-accent">text message</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Write a text conversation for your story video and export it as a full-screen 1080 × 1920 image, transparent bubbles, or a ZIP with one frame per message, ready to line up in your editor.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Free, no watermark", "A frame per message", "Nothing uploaded"].map((p) => (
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
          <FakeTextGenerator />
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[640px]">
            <h2 id="how-heading" className={H2}>
              How to make a fake text conversation
            </h2>
            <p className={LEAD}>Three steps. The example chat is already filled in, so you can export straight away and see the result.</p>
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

      {/* From chat to video */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="video-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="video-heading" className={H2}>
              Turning the chat into a text story video
            </h2>
            <p className={LEAD}>
              A still screenshot makes a good thumbnail. A video needs the conversation to build up one message at a time, which is what the ZIP is for. The full walkthrough, with story shapes and how long to hold each message, is in{" "}
              <Link href={TEXT_STORY_GUIDE} className="text-cv-text-primary underline underline-offset-4">
                how to make fake text story videos
              </Link>
              .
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
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {VIDEO_STEPS.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.05}>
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

      {/* Related tools */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-20" aria-labelledby="related-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[640px]">
            <h2 id="related-heading" className={H2}>
              Other story formats
            </h2>
            <p className={LEAD}>Text stories share an audience with Reddit stories. Both use a card or screen on top and gameplay underneath.</p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              { href: REDDIT_TOOL, title: "Reddit post generator", body: "The Reddit-style card that opens a story video, as a transparent PNG." },
              { href: REDDIT_GUIDE, title: "How to make Reddit story videos", body: "Script, voice, gameplay and captions, step by step." },
              { href: HOOK_TOOL, title: "Viral hook generator", body: "Eight first lines for any topic. Good for the message that opens your chat." },
            ].map((r) => (
              <Link
                key={r.href}
                href={r.href}
                className="group flex flex-col gap-2 rounded-lg border border-cv-border bg-cv-bg-deep p-6 transition-colors duration-base hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
              >
                <span className="inline-flex items-center gap-1.5 text-title font-semibold text-cv-text-primary">
                  {r.title}
                  <ArrowRight className="size-4 transition-transform duration-base group-hover:translate-x-0.5" aria-hidden />
                </span>
                <span className="text-body text-cv-text-secondary">{r.body}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Everything about the generator, in short." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Got a story? Make it a video."
            lead="Paste the story, pick Minecraft, Subway Surfers or GTA footage, and CreatVid narrates it with word-by-word captions in a few minutes."
            href="/dashboard/create/gameplay"
          />
        </div>
      </div>
    </ContentShell>
  );
}
