import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { ScriptGenerator } from "../../components/tools/script/ScriptGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { SCRIPT_FORMATS, SCRIPT_LENGTHS, type ScriptFormatId } from "@/lib/content/shorts-script";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("youtube-shorts-script-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "YouTube Shorts Script Generator (Free, Timed)";
const DESCRIPTION =
  "Type a topic, pick a format and length, and get a Shorts script timed beat by beat, with what to show on screen for every line. Free, no sign-up.";
const HOOKS_TOOL = toolPath("hook-generator");
const HOOKS_GUIDE = postPath("viral-hooks-for-shorts");
const HOWTO = postPath("how-to-make-faceless-youtube-shorts");
const IDEAS = postPath("motivational-video-ideas");
const OG_IMAGE = contentOgImage("tool-youtube-shorts-script-generator.jpg", "YouTube Shorts script generator - CreatVid");

const FAQS = [
  {
    q: "How long is a 60-second Shorts script?",
    a: "About 130 to 160 spoken words. That's the range CreatVid's own video writer uses for a 60-second narrated Short, and the generator aims for the middle of it. A 30-second script is roughly half that, a 90-second one about 220 words. If your narrator reads slowly, aim for the low end.",
  },
  {
    q: "Where do the timestamps come from?",
    a: "Each beat's share of the spoken words. Narration runs at a steady pace, so a beat with a quarter of the words takes about a quarter of the video. They're a planning guide, not an edit list: your final cut will shift by a second here and there depending on the voice.",
  },
  {
    q: "What's the \"On screen\" line under each beat?",
    a: "A one-sentence description of the visual for that part of the narration. It's written so you can search stock footage with it or paste it into an image generator. If you film yourself, read it as a shot list.",
  },
  {
    q: "Can I trust the facts in the script?",
    a: "Check them. The generator is told not to invent statistics, quotes or events, and to write around anything it isn't sure of, but it can still get a detail wrong. Anything with a number, a date or a name in it deserves a quick search before you post.",
  },
  {
    q: "Is there a limit?",
    a: "Yes. It's free with no account, so each visitor gets a few scripts every few minutes and a daily allowance, and there's a cap across everyone. If you hit it, the message tells you when you can write again.",
  },
  {
    q: "Can I turn the script into a finished video?",
    a: "Press \"Make this video\". CreatVid opens with your topic and the script filled in, then adds an AI voice, a visual for each scene and captions timed to every word. It fits the narration to the length you pick there, so it may tighten a line or two.",
  },
];

const HOW = [
  { title: "Give it an angle, not just a subject", body: "\"Octopuses\" gets a generic script. \"Why octopuses taste with their arms\" gets one with a point." },
  { title: "Pick the format the topic already is", body: "A question is an explainer. Something that happened is a story. Three of anything is a list." },
  { title: "Read it out loud once", body: "Trim any line you trip over. If the hook doesn't land in the first breath, swap it for one from the hook generator." },
];

/** When each format fits. Page-only copy; the formats themselves live in lib/content/shorts-script.ts. */
const WHEN: Record<ScriptFormatId, string> = {
  explainer: "Science, history, \"why does…\" questions.",
  story: "Horror, true events, anything with a moment that changed.",
  list: "Rankings, recommendations, comparisons.",
  motivation: "Mindset, discipline, habits, study channels.",
  howto: "Tips, recipes, life hacks, tutorials.",
};

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "youtube shorts script generator",
    "shorts script generator",
    "ai script generator for shorts",
    "tiktok script generator",
    "60 second script generator",
    "faceless video script generator",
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

export default function ScriptGeneratorPage(): React.ReactElement {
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
            YouTube Shorts <span className="text-cv-accent">script</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Type what your Short is about, pick a format and a length, and get a narration script split into five timed beats, with what to show on screen for every line.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Word count sized to 30, 60 or 90 seconds", "A visual for every line", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Script generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <ScriptGenerator />
        </div>
      </section>

      {/* How to use: rows, like a checklist */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to get a script you&apos;d actually record
            </h2>
            <p className={LEAD}>Three choices decide most of the quality. The generator handles the rest.</p>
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

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="formats-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="formats-heading" className={H2}>
              The five script formats, beat by beat
            </h2>
            <p className={LEAD}>Each format is a fixed shape of five beats. The shape is what keeps a Short moving; the topic only fills it in.</p>
          </Reveal>
          <ul className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-5">
            {SCRIPT_FORMATS.map((f) => (
              <li key={f.id} className="flex flex-col gap-3 bg-cv-bg-deep p-5">
                <p className="text-title font-semibold text-cv-text-primary">{f.name}</p>
                <p className="text-body text-cv-text-secondary">{f.job}</p>
                <ol className="flex flex-col gap-1" style={{ listStyle: "none", padding: 0 }}>
                  {f.beats.map((b, i) => (
                    <li key={b} className="flex items-center gap-2 text-caption text-cv-text-secondary">
                      <span className="font-mono text-cv-text-tertiary">{i + 1}</span>
                      {b}
                    </li>
                  ))}
                </ol>
                <p className="mt-auto pt-2 text-caption text-cv-text-tertiary">
                  <span className="font-medium text-cv-text-secondary">Use it for: </span>
                  {WHEN[f.id]}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Word budgets: the one number most scripts get wrong */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="length-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
          <Reveal>
            <h2 id="length-heading" className={H2}>
              How many words fit in a Short?
            </h2>
            <p className={LEAD}>
              Most scripts that feel rushed are simply too long. These are the spoken-word ranges CreatVid uses when it voices a narrated Short, and the ranges this generator writes to.
            </p>
            <p className="mt-4 text-body text-cv-text-secondary">
              Captions, pauses and a beat of silence after the twist all eat into the time, so a script at the top of the range will feel fast. When in doubt, cut a sentence from the middle beat, never from the hook or the ending.
            </p>
            <p className="mt-4 text-body text-cv-text-secondary">
              Wrote your own? Paste it into the{" "}
              <Link href={toolPath("words-to-minutes-calculator")} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">
                words to minutes calculator
              </Link>{" "}
              to see how long each line takes to say.
            </p>
          </Reveal>
          <div className="overflow-hidden rounded-lg border border-cv-border">
            <table className="w-full text-left">
              <thead className="bg-cv-bg-elevated text-caption text-cv-text-tertiary">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Length</th>
                  <th scope="col" className="px-5 py-3 font-medium">Spoken words</th>
                  <th scope="col" className="px-5 py-3 font-medium">Aim for</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cv-border bg-cv-bg-deep text-body text-cv-text-primary">
                {SCRIPT_LENGTHS.map((l) => (
                  <tr key={l.id}>
                    <td className="px-5 py-4 font-semibold">{l.id} seconds</td>
                    <td className="px-5 py-4 text-cv-text-secondary">
                      {l.words.min}–{l.words.max}
                    </td>
                    <td className="px-5 py-4 font-mono">{l.words.target}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-content">
          <Reveal className="flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold text-cv-text-primary">The hook is the line that matters most</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                The <Link href={HOOKS_TOOL} className="text-cv-text-primary underline-offset-4 hover:underline">hook generator</Link> writes eight alternatives to any first line, one per pattern. Need a topic first? Start with{" "}
                <Link href={IDEAS} className="text-cv-text-primary underline-offset-4 hover:underline">50 motivational video ideas</Link>.
              </p>
            </div>
            <Link href={HOOKS_GUIDE} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Viral hooks for Shorts
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="How the script generator works and what to do with the script." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="You have the words. CreatVid makes the video."
            lead="Paste your script. CreatVid records the voice, builds a scene for every beat and times the captions to each word."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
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
