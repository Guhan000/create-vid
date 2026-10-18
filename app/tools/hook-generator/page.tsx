import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { HookGenerator } from "../../components/tools/hooks/HookGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { HOOK_COUNT, HOOK_PATTERNS, type HookPatternId } from "@/lib/content/hooks";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("hook-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Viral Hook Generator for Shorts & TikTok (Free)";
const DESCRIPTION =
  "Type a topic, get 8 opening lines for your Short, one per proven hook pattern, each with on-screen text for the first frame. Free, no sign-up.";
const GUIDE = postPath("viral-hooks-for-shorts");
const HOWTO = postPath("how-to-make-faceless-youtube-shorts");
const TITLES = toolPath("youtube-shorts-title-generator");
const OG_IMAGE = contentOgImage("tool-hook-generator.jpg", "Viral hook generator - CreatVid");

const FAQS = [
  {
    q: "Why does it give one hook per pattern instead of ten random ones?",
    a: "Ten hooks from one generator tend to be ten versions of the same sentence. Forcing a different pattern for each line gives you real alternatives: a question, a number, a cold open, a myth to flip. Your topic usually suits two or three of them much better than the rest, and that's the point of seeing all eight.",
  },
  {
    q: "What's the on-screen text for?",
    a: "Plenty of people scroll with the sound off, and the first frame is judged before the narrator finishes a word. The on-screen line is a few words for that frame. It's written to add to the spoken hook rather than repeat it, so a viewer who reads it and hears the line gets two reasons to stay.",
  },
  {
    q: "Is there a limit?",
    a: "Yes. It's free and needs no account, so each visitor gets a handful of runs every few minutes and a daily allowance, and there's a cap across everyone. If you hit it, the message tells you when you can run it again.",
  },
  {
    q: "Can I trust the facts in the hooks?",
    a: "Check them. The generator is told not to invent statistics or events and to use numbers only when they're well known, but it can still get a detail wrong. A hook with a number in it is a promise, so make sure the video backs it up before you post.",
  },
  {
    q: "Is what I type saved?",
    a: "Your topic is sent to our server to write the hooks and isn't stored with your name or account. We keep a short-lived counter for rate limiting that uses a scrambled version of your IP address, not the address itself.",
  },
  {
    q: "Can I turn a hook into a full video?",
    a: "Press \"Make this video\" under any hook. CreatVid opens with your topic and that exact first line filled in, then writes the rest of the script, adds a voice, visuals and captions.",
  },
];

const HOW = [
  { title: "Describe the video", body: "A topic, or better, a topic with an angle: \"why airlines overbook\" beats \"airlines\"." },
  { title: "Pick a niche and tone", body: "Niche changes what each hook promises. Tone changes how it sounds when read aloud." },
  { title: "Read them out loud", body: "Say each one at your narrator's pace. Keep the ones that get to the surprising part within about three seconds." },
];

/** When each pattern earns its place. Page-only copy; the patterns themselves live in lib/content/hooks.ts. */
const WHEN: Record<HookPatternId, string> = {
  curiosity: "Explainers and facts, where the answer is the payoff.",
  "cold-open": "Stories of any kind. Drop viewers into the scene and explain later.",
  contrarian: "Advice niches with a lot of repeated tips: money, fitness, productivity.",
  stakes: "How-tos that fix a real problem the viewer has right now.",
  number: "Lists, comparisons and anything you can measure.",
  callout: "Narrow audiences: new parents, night-shift workers, first-time investors.",
  proof: "Tutorials and transformations where the end result is the hook.",
  myth: "Topics people think they already understand.",
};

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["viral hook generator", "hook generator for shorts", "tiktok hook generator", "youtube shorts hook generator", "video hook generator", "reels hook ideas"],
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

export default function HookGeneratorPage(): React.ReactElement {
  return (
    <ContentShell jsonLd={jsonLd()}>
      <section className="relative overflow-hidden px-4 pb-10 pt-8 sm:px-6 lg:px-10 lg:pt-12" aria-labelledby="tool-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="tool-heading"
            className="max-w-[18ch] font-display text-[clamp(2.25rem,3.4vw+1rem,3.75rem)] font-bold leading-[1.05] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            Viral <span className="text-cv-accent">hook</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Type what your Short is about and get {HOOK_COUNT} opening lines, each built on a different hook pattern, with a few words of on-screen text for the first frame.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`${HOOK_COUNT} patterns, not ${HOOK_COUNT} rewrites`, "Spoken line + on-screen text", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Hook generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <HookGenerator />
        </div>
      </section>

      {/* How to use: rows, like a checklist */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to get a hook worth filming
            </h2>
            <p className={LEAD}>The generator does the drafting. Picking is still your job, and it takes about a minute.</p>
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

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="patterns-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="patterns-heading" className={H2}>
              The {HOOK_COUNT} patterns it writes, and when to use each
            </h2>
            <p className={LEAD}>Every run returns one hook per pattern, in this order. Most topics have two or three natural fits. Start with those.</p>
          </Reveal>
          <ul className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-4">
            {HOOK_PATTERNS.map((p, i) => (
              <li key={p.id} className="flex flex-col gap-2 bg-cv-bg-deep p-5">
                <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{p.name}</p>
                <p className="text-body text-cv-text-secondary">{p.job}</p>
                <p className="mt-auto pt-2 text-caption text-cv-text-tertiary">
                  <span className="font-medium text-cv-text-secondary">Use it for: </span>
                  {WHEN[p.id]}
                </p>
              </li>
            ))}
          </ul>

          <Reveal className="mt-12 flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold text-cv-text-primary">Want to write them yourself?</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                Our guide breaks down each pattern with examples from six niches, the three layers of a hook and how to fix one that isn&apos;t working.
              </p>
            </div>
            <Link href={GUIDE} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Viral hooks for Shorts
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="How the generator works and what to do with what it writes." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="A hook is three seconds. CreatVid makes the other fifty-seven."
            lead="Paste your topic and first line. CreatVid writes the script, records the voice, builds every scene and times the captions to each word."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Need a title that doesn&apos;t repeat your hook?{" "}
              <Link href={TITLES} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Shorts title generator
              </Link>
            </p>
            <p className="mt-2 text-label text-cv-text-tertiary">
              New to faceless Shorts?{" "}
              <Link href={HOWTO} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                How to make faceless YouTube Shorts
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
