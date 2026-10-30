import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { WouldYouRatherGenerator } from "../../components/tools/would-you-rather/WouldYouRatherGenerator";
import { WyrCard } from "../../components/tools/would-you-rather/WyrCard";
import { contentOgImage } from "@/lib/content/assets";
import { postPath } from "@/lib/content/blog";
import { getNiche, nichePath } from "@/lib/content/niches";
import { getTool, toolPath } from "@/lib/content/tools";
import { EXAMPLE_WYR_SET, WYR_COUNT, WYR_QUESTION_TOTAL, WYR_VIBES } from "@/lib/content/would-you-rather";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("would-you-rather-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Would You Rather Generator (Free, With Cards)";
const DESCRIPTION = `Shuffle ${WYR_QUESTION_TOTAL} hand-written would you rather questions or let AI write ${WYR_COUNT} on any topic, then download each as a 1080×1920 card for Shorts. Free, no sign-up.`;
const QUESTIONS_POST = postPath("would-you-rather-questions");
const VIDEO_SIZE_POST = postPath("vertical-video-size");
const SAFE_ZONE_TOOL = toolPath("safe-zone-checker");
const HOOK_TOOL = toolPath("hook-generator");
const IDEAS_TOOL = toolPath("video-ideas-generator");
const OG_IMAGE = contentOgImage("tool-would-you-rather-generator.jpg", "Would you rather generator with 1080 by 1920 cards - CreatVid");

// The niche page links once it's live; until then the faceless mode page does the job.
const NICHE = getNiche("would-you-rather");
const VIDEO_PAGE = NICHE?.status === "live" ? nichePath(NICHE.slug) : "/faceless-videos";

const HOW = [
  {
    title: "Pick where the questions come from",
    body: `Shuffle draws ${WYR_COUNT} from our ${WYR_QUESTION_TOTAL} written questions, instantly and as often as you like. Write with AI makes ${WYR_COUNT} new ones about any topic. Your own turns questions you type into cards.`,
  },
  {
    title: "Step through them on the card",
    body: "Tap any question in the list, or use the arrows, to see it on the red-and-blue card. The text sizes itself to fit, so long options stay readable.",
  },
  {
    title: "Copy, download or make the video",
    body: `Copy one question or the whole set, download the card you're on or all ${WYR_COUNT} as a ZIP, or send the first five to CreatVid to become a narrated Short.`,
  },
];

const ANATOMY = [
  {
    title: "Label at the top of the clear area",
    body: "\"Would you rather\" sits just under the top bar the apps draw over every video, so it's the first thing a viewer reads.",
  },
  {
    title: "First option, full width",
    body: "The top option can use the whole width of the clear box. Nothing on any of the three apps overlaps it.",
  },
  {
    title: "OR on the seam",
    body: "The badge sits exactly where the colors meet, in the middle of the clear box, so each option gets the same height.",
  },
  {
    title: "Second option, a little narrower",
    body: "TikTok's like, comment and share buttons run down the right side of the lower half. The bottom option is kept clear of them, so no word sits under a button.",
  },
  {
    title: "Bottom band left empty",
    body: "The lowest part of the card is where the apps print your name, caption and sound. The card keeps its words out of it, which also leaves room for spoken captions.",
  },
];

const EDIT_STEPS = [
  {
    title: "One card per question",
    body: "Put the cards on the video track in order and give each one about 8 to 10 seconds: long enough to read the question aloud and leave a pause.",
  },
  {
    title: "Read the question, then count",
    body: "Record a voice reading each question, or use text-to-speech, then count down \"three, two, one\" before the next card. The pause is when viewers decide, and why they stay.",
  },
  {
    title: "Ask for letters, not essays",
    body: "End by asking viewers to comment their picks as letters, like A, B, B, A, A. It's quick to write, so more people do it, and replies comparing answers keep the thread going.",
  },
];

const FAQS = [
  {
    q: "Is the would you rather generator free?",
    a: `Yes, and there's nothing to sign up for. Shuffle and Your own run in your browser and have no limit. Write with AI is free too, with a few runs per visitor per day, because each run calls a language model.`,
  },
  {
    q: "Can I use these questions and cards in my videos?",
    a: `Yes. The ${WYR_QUESTION_TOTAL} shuffle questions were written by us for this tool and the post that lists them, and the cards you download are yours to use in videos, classes and posts, including monetized ones. Questions from Write with AI are new each time; read them before you publish, as with anything a model writes.`,
  },
  {
    q: "How does Write with AI decide what to write?",
    a: "It writes ten questions about your topic in the vibe you pick, and checks them against the same four tests we used for the written list: both sides tempting, the same size of stakes, easy to picture, and a reason to argue. It won't write about real private people, invent statistics like \"72% picked A\", or go near anything unkind or unsafe.",
  },
  {
    q: "Why is the bottom option narrower than the top one?",
    a: "Because of TikTok's buttons. The like, comment and share column covers the right side of the lower half of the screen, so the bottom option is kept to the left of it. The top option has nothing over it and uses the full width of the clear area.",
  },
  {
    q: "Can I change the colors or the font?",
    a: "Not in the tool; every card uses the same red top and blue bottom, the layout people recognize from would you rather videos, with white text that passes contrast checks on both colors. If you need another look, download the card and adjust it in your editor, or type the question into your own template.",
  },
  {
    q: "Is what I type saved?",
    a: "Questions you type yourself never leave your browser. A topic you send to Write with AI goes to our server to write the questions and isn't stored with your name or account. We keep a short-lived counter for rate limiting that uses a scrambled version of your IP address, not the address itself.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["would you rather generator", "would you rather question generator", "random would you rather", "would you rather maker", "would you rather card maker"],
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

export default function WouldYouRatherGeneratorPage(): React.ReactElement {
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
            <span className="text-cv-accent">Would you rather</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Shuffle {WYR_COUNT} questions from {WYR_QUESTION_TOTAL} we wrote and balanced by hand, or have AI write {WYR_COUNT} about any topic. Every question shows on a 1080 × 1920 card you can download for TikTok, Reels or Shorts.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Unlimited shuffle", "AI questions on any topic", "Cards sized for vertical video", "Free, no sign-up"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Would you rather generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <WouldYouRatherGenerator />
        </div>
      </section>

      {/* How to use */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to use it
            </h2>
            <p className={LEAD}>Questions in, cards and a video brief out. Nothing to install.</p>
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

      {/* Card anatomy */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="anatomy-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="anatomy-heading" className={H2}>
              Where the words go on the card, and why
            </h2>
            <p className={LEAD}>
              TikTok, Reels and Shorts all draw buttons, captions and your username over the edges of a vertical video. The card keeps every word inside the one box all three leave clear.
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
            <figure className="flex flex-col items-center justify-center gap-4 bg-cv-bg-elevated p-6 sm:p-10">
              <div className="w-[min(100%,260px)] overflow-hidden rounded-lg border border-cv-border-strong shadow-lg">
                <WyrCard question={EXAMPLE_WYR_SET[1]} guides label="A would you rather card with the areas TikTok, Reels and Shorts cover shaded, and the clear box outlined in gold" />
              </div>
              <figcaption className="max-w-[260px] text-center text-caption text-cv-text-tertiary">
                Shaded: what at least one of the three apps covers. Gold outline: the clear box, 768 × 960 px.
              </figcaption>
            </figure>
            <ol className="flex flex-col divide-y divide-cv-border bg-cv-bg-deep">
              {ANATOMY.map((p, i) => (
                <li key={p.title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 px-5 py-4 sm:px-6">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="font-semibold text-cv-text-primary">{p.title}</p>
                    <p className="mt-1 text-body text-cv-text-secondary">{p.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-6 text-body text-cv-text-secondary">
            The box comes from each company&apos;s own published zones.{" "}
            <Link href={SAFE_ZONE_TOOL} className="font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Check any frame in the safe zone checker
            </Link>{" "}
            or read the full{" "}
            <Link href={VIDEO_SIZE_POST} className="font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              vertical video size guide
            </Link>
            .
          </p>
        </div>
      </section>

      {/* Making the video */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="edit-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="edit-heading" className={H2}>
              Turning the cards into a would you rather video
            </h2>
            <p className={LEAD}>Any editor that takes images works: CapCut, Premiere, Resolve, even the apps&apos; own editors.</p>
            <Link href={VIDEO_PAGE} className="mt-6 inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Or let CreatVid write, voice and render it
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {EDIT_STEPS.map((s, i) => (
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

      {/* Vibes */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="vibes-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="vibes-heading" className={H2}>
              Four vibes for AI questions
            </h2>
            <p className={LEAD}>The same topic gives very different questions depending on who&apos;s answering. Pick the vibe for your audience.</p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-4">
            {WYR_VIBES.map((v, i) => (
              <li key={v.id} className="flex flex-col gap-2 bg-cv-bg-deep p-6">
                <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{v.label}</p>
                <p className="text-body text-cv-text-secondary">{v.rule}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 rounded-lg border border-cv-border bg-cv-bg-surface p-6">
            <p className="text-title font-semibold text-cv-text-primary">Want to read them all at once?</p>
            <p className="mt-2 max-w-[720px] text-body text-cv-text-secondary">
              Our list has every one of the {WYR_QUESTION_TOTAL} questions, sorted into ten groups from funny to deep, plus the four tests that make a question split a room and five weak ones rewritten.
            </p>
            <Link href={QUESTIONS_POST} className="mt-4 inline-flex items-center gap-1.5 text-body font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              {WYR_QUESTION_TOTAL} would you rather questions by mood
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-cv-border px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Limits, using the cards, the layout and what's stored." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Skip the editing. Make the whole video."
            lead="Paste a round of questions. CreatVid writes the script, records the voice, puts a scene behind each option and times captions to every word."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              More for your next video:{" "}
              <Link href={HOOK_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Hook generator
              </Link>
              {" · "}
              <Link href={IDEAS_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Video ideas generator
              </Link>
              {" · "}
              <Link href={SAFE_ZONE_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Safe zone checker
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
