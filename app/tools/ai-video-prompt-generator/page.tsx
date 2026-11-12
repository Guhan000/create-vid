import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { VideoPromptGenerator } from "../../components/tools/video-prompts/VideoPromptGenerator";
import { AI_CLIP_MAX_REFERENCES, AI_CLIP_PROMPT_MAX } from "@/lib/ai-clip/models";
import { AI_CLIP_MAX_SECONDS } from "@/lib/ai-clip/settings";
import { contentOgImage } from "@/lib/content/assets";
import { postPath } from "@/lib/content/blog";
import { getTool, toolPath } from "@/lib/content/tools";
import {
  CAMERA_MOVES,
  FILLER_WORDS,
  PROMPT_FIXES,
  PROMPT_LENGTHS,
  PROMPT_PARTS,
  TARGETS,
  referenceSyntax,
  targetModel,
} from "@/lib/content/video-prompts";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the edge page cache. The HTML is the
// same for every visitor: ?idea= / ?model= prefill is read in the browser.
export const dynamic = "force-static";

const TOOL = getTool("ai-video-prompt-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "AI Video Prompt Generator for Seedance & Kling";
const DESCRIPTION =
  "Free AI video prompt generator: turn one idea into 3 shot-ready prompts with camera, light and sound for Seedance 2.0, Kling 4.0, Wan 3 and more.";
const GUIDE = postPath("how-to-make-ai-videos");
const SCRIPT_TOOL = toolPath("youtube-shorts-script-generator");
const HOOKS = toolPath("hook-generator");
const OG_IMAGE = contentOgImage("tool-ai-video-prompt-generator.jpg", "AI video prompt generator with camera, light and sound - CreatVid");

const CLIP_TARGETS = TARGETS.filter((t) => t.modelIds.length > 0);
const CLIP_NAMES = CLIP_TARGETS.map((t) => t.label);
const listOf = (names: string[]): string => `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const FAQS = [
  {
    q: "Is the AI video prompt generator free?",
    a: "Yes. There's no account and no trial. Each visitor gets up to ten runs a day, five every few minutes, and every run writes three prompts. Surprise me picks a shot idea in your browser and doesn't count against the limit.",
  },
  {
    q: "Which AI video models do the prompts work in?",
    a: `The model picker tunes the prompt for ${listOf(CLIP_NAMES)}, the models in CreatVid's AI Clip. Pick Other models for Veo, Sora, Runway or Luma: you get the same seven-part structure, and you should check that model's own guide for how it wants dialogue written.`,
  },
  {
    q: "How long should an AI video prompt be?",
    a: `Long enough to describe one shot, and no longer. About ${PROMPT_LENGTHS[0].words[0]} to ${PROMPT_LENGTHS[0].words[1]} words suits a 5-second clip with one action, and about ${PROMPT_LENGTHS[2].words[0]} to ${PROMPT_LENGTHS[2].words[1]} a 15-second clip with three. Past that, models start dropping details or blending them together. CreatVid's AI Clip accepts up to ${AI_CLIP_PROMPT_MAX.toLocaleString("en-US")} characters.`,
  },
  {
    q: "Why does every prompt start with the camera?",
    a: "Because it's the part people leave out, and the model fills the gap with a slow, generic drift. Saying where the camera is and how it moves (a low tracking shot, a slow push-in, a locked-off frame) changes the whole clip more than any adjective. It's also how you get a shot that reads on a phone screen.",
  },
  {
    q: "Can I add a photo or a reference image to the prompt?",
    a: `In CreatVid's AI Clip, yes: a start frame, an end frame on models that support one, or up to ${AI_CLIP_MAX_REFERENCES} reference images for a character, product or place. Seedance refers to references as [Image1], Kling as @image_1, and CreatVid adds that line for you if your prompt doesn't already use it.`,
  },
  {
    q: "Can I write prompts with celebrities, brands or movie characters?",
    a: "No. The generator writes original people, products and characters, and leaves logos and readable text out of the scene. Real people and famous characters are what video models refuse or get you in trouble for, and lettering usually comes out garbled anyway.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "ai video prompt generator",
    "video prompt generator",
    "text to video prompt generator",
    "seedance prompt generator",
    "kling prompt generator",
    "ai video prompts",
    "veo 3 prompt generator",
  ],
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
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    breadcrumbLd(CRUMBS),
    faqLd(FAQS),
  ]);
}

export default function AiVideoPromptGeneratorPage(): React.ReactElement {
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
            AI video <span className="text-cv-accent">prompt</span> generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Describe a shot in one sentence and get three prompts a video model can actually follow: where the camera is and how it moves, what happens in what order, the light, the look and the sound. Tuned for the model you pick, sized for the clip length.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {[`Tuned for ${CLIP_TARGETS.length} video models`, "Camera, light and sound in every prompt", "Free, no sign-up"].map((p) => (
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
          <VideoPromptGenerator />
        </div>
      </section>

      {/* The seven parts, with the example prompt's own fragments. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="anatomy-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal className="lg:sticky lg:top-28 lg:self-start">
            <h2 id="anatomy-heading" className={H2}>
              What goes into a good AI video prompt
            </h2>
            <p className={LEAD}>
              A video prompt is a shot description, not a wish. Seven parts, in this order, cover everything a model needs to decide: the camera, the subject, the action, the place, the light, the look and the sound. Leave one out and the model guesses, and its guess is usually the most average version.
            </p>
            <p className="mt-4 text-body text-cv-text-secondary">
              The fragments on the right come from the first example prompt in the generator above, a golden retriever delivering the mail.
            </p>
          </Reveal>
          <Reveal delay={0.06}>
            <ol className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
              {PROMPT_PARTS.map((p, i) => (
                <li key={p.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 py-5">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="text-title font-semibold text-cv-text-primary">{p.name}</span>
                    <span className="text-body text-cv-text-secondary">{p.job}</span>
                    <span className="self-start rounded-md border border-cv-gold-muted bg-cv-accent-wash px-3 py-1.5 font-mono text-caption text-cv-text-primary [overflow-wrap:anywhere]">
                      {p.example}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      {/* Model guide: facts from the AI Clip registry, tips from the generator. */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="models-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[720px]">
            <h2 id="models-heading" className={H2}>
              How to prompt Seedance, Kling, Wan, Grok and P-Video
            </h2>
            <p className={LEAD}>
              The seven parts work everywhere, but each model rewards something different. These are the rules the generator follows for each one, next to what the model can do inside CreatVid&apos;s AI Clip.
            </p>
          </Reveal>
          <Reveal delay={0.06} className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[760px] text-left text-body">
                <caption className="sr-only">AI video models: what each is best at, clip length, top resolution, reference image syntax and how to prompt it</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Model</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Best at</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Length · top quality</th>
                    <th scope="col" className="px-4 py-3 font-semibold">How to prompt it</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {CLIP_TARGETS.map((t) => {
                    const model = targetModel(t);
                    const refs = referenceSyntax(t);
                    return (
                      <tr key={t.id} className="align-top">
                        <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium text-cv-text-primary">
                          {t.label}
                          {model ? <span className="block text-caption font-normal text-cv-text-tertiary">{model.provider}</span> : null}
                        </th>
                        <td className="px-4 py-3 text-cv-text-secondary">{model?.bestFor}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-caption text-cv-text-secondary">
                          {model ? `${model.minSeconds}-${model.maxSeconds}s · ${model.resolutions[model.resolutions.length - 1]}` : null}
                        </td>
                        <td className="px-4 py-3 text-cv-text-secondary">
                          {t.rule}
                          {refs ? <span className="mt-1 block text-caption text-cv-text-tertiary">Reference images: {refs}</span> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-caption text-cv-text-tertiary">
              Lengths and resolutions are what CreatVid&apos;s AI Clip offers for each model. Every model there generates its own sound.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="fixes-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[720px]">
            <h2 id="fixes-heading" className={H2}>
              Bad prompt, better prompt: four fixes
            </h2>
            <p className={LEAD}>
              Most weak prompts fail the same few ways: no camera, no specific subject, too much happening at once, or an instruction instead of a picture. Each pair below fixes one of them.
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
            {PROMPT_FIXES.map((p, i) => (
              <Reveal key={p.weak} delay={i * 0.05}>
                <div className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-deep p-5">
                  <p className="text-body text-cv-text-tertiary line-through decoration-cv-border-strong">&quot;{p.weak}&quot;</p>
                  <p className="text-body-lg text-cv-text-primary [text-wrap:pretty]">&quot;{p.strong}&quot;</p>
                  <p className="mt-auto text-caption font-semibold uppercase tracking-[0.06em] text-cv-accent">{p.fix}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-8">
            <p className="text-body text-cv-text-secondary">And cut the filler. These words add nothing a model can draw, so the generator never writes them:</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {FILLER_WORDS.map((w) => (
                <li key={w} className="rounded-full border border-cv-border px-3 py-1 text-caption text-cv-text-tertiary line-through">
                  {w}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="camera-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="camera-heading" className={H2}>
              Camera moves to put in a prompt
            </h2>
            <p className={LEAD}>
              Video models know the language of a film set. Name the move and you get it. These eight cover almost every short-form shot, and most of them read well on a vertical phone screen.
            </p>
          </Reveal>
          <Reveal delay={0.06}>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CAMERA_MOVES.map((m) => (
                <div key={m.name} className="flex flex-col gap-1.5 rounded-lg border border-cv-border bg-cv-bg-surface p-5">
                  <dt className="text-title font-semibold text-cv-text-primary">{m.name}</dt>
                  <dd className="text-body text-cv-text-secondary">{m.what}</dd>
                  <dd className="text-caption text-cv-text-tertiary">{m.use}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-labelledby="more-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-4 md:grid-cols-2">
          <h2 id="more-heading" className="sr-only">
            More guides and tools
          </h2>
          <Reveal className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:p-8">
            <p className="text-title font-semibold text-cv-text-primary">Making a full video, not one clip?</p>
            <p className="text-body text-cv-text-secondary">The guide to making AI videos covers the six kinds, from narrated faceless Shorts to AI films with dialogue, and which one fits your idea.</p>
            <Link href={GUIDE} className="mt-auto inline-flex items-center gap-1.5 pt-2 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              How to make AI videos
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <Reveal delay={0.06} className="flex h-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:p-8">
            <p className="text-title font-semibold text-cv-text-primary">Need words, not a shot?</p>
            <p className="text-body text-cv-text-secondary">For narrated videos, write the voiceover first and let each line get its own scene. Start with an opening line that stops the scroll.</p>
            <div className="mt-auto flex flex-wrap gap-x-6 gap-y-2 pt-2">
              <Link href={SCRIPT_TOOL} className="inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                Script generator
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href={HOOKS} className="inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                Hook generator
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Models, length, reference images and what the generator won't write." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Turn the prompt into a clip"
            lead={`Paste it into AI Clip, pick ${listOf(CLIP_NAMES)}, and get one clip with its own sound, 1 to ${AI_CLIP_MAX_SECONDS} seconds, in 9:16, 16:9 or 1:1.`}
            href="/dashboard/create/ai-clip"
            action="Make your first clip"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              <Link href="/ai-clip" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                See AI Clip examples
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
