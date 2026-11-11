import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { BedtimeStoryGenerator } from "../../components/tools/bedtime-story/BedtimeStoryGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { AGE_BANDS, READ_ALOUD_WPM, STORY_LENGTHS, STORY_SHAPE } from "@/lib/content/bedtime-stories";
import { getNiche, nichePath } from "@/lib/content/niches";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("bedtime-story-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Free Bedtime Story Generator for Kids";
const DESCRIPTION =
  "Write an original bedtime story in seconds: your child as the hero, words pitched to their age, a 3, 5 or 8 minute read and an ending that winds down.";
const CHANNEL_GUIDE = postPath("how-to-start-kids-story-channel");
const TIMER = toolPath("words-to-minutes-calculator");
const OG_IMAGE = contentOgImage("tool-bedtime-story-generator.jpg", "Bedtime story generator - CreatVid");

// The kids' niche page links straight to its generator once it's live, and to the faceless mode until then.
const KIDS = getNiche("kids-stories");
const KIDS_HREF = KIDS?.status === "live" ? nichePath(KIDS.slug) : "/faceless-videos";

const lengths = STORY_LENGTHS.map((l) => `${l.minutes} minutes is about ${l.words} words`).join(", ");

const FAQS = [
  {
    q: "Is the bedtime story generator free?",
    a: "Yes. There's no account and nothing to install. Each visitor can write a few stories every few minutes and up to ten a day, so the tool stays free for everyone.",
  },
  {
    q: "Is my child's name saved?",
    a: "No. The name is optional, and if you add one it's sent to our AI provider only to write that story. We don't keep the name or the story, and the request asks the provider not to store it. For rate limiting we keep a short-lived counter built from a scrambled version of your IP address, not the address itself.",
  },
  {
    q: "How long should a bedtime story be?",
    a: `Long enough to settle, short enough to finish before they drift off. Three minutes suits toddlers, five suits most 5 to 7 year olds and eight works for older children who want a proper adventure. The generator writes to a slow reading pace of ${READ_ALOUD_WPM} words a minute: ${lengths}. Paste any story into the words to minutes calculator to time it at your own pace.`,
  },
  {
    q: "Why do the stories get quieter at the end?",
    a: "Because a bedtime story has a different job from other stories. The exciting part comes in the middle, the problem is solved before the last third, and the ending slows down with short sentences, soft sounds and things going still, finishing on the quietest line. A cliffhanger or a big finish is good writing in a daytime story and a bad idea at 8pm.",
  },
  {
    q: "Will it write stories with characters from TV or films?",
    a: "No. Every story is original, so it won't put a character from a show or film your child loves into the story. It will use the kind of world they like, such as dragons, space, dinosaurs or a farm, with new characters. Ask for \"a puppy who solves mysteries\" rather than a named character.",
  },
  {
    q: "Can I use these stories on YouTube or in a book?",
    a: "You can use them, but two things are worth knowing. On YouTube, a story video aimed at children has to be set as made for kids, which turns off comments and personalized ads. And in the US, text written entirely by AI generally can't be copyrighted, so if you want to publish or sell a story, rewrite it and add your own writing first.",
  },
];

const READING = [
  {
    title: "Read slower than feels natural",
    body: `Around ${READ_ALOUD_WPM} words a minute, slower than most adults talk. Children are listening for the picture, not the plot, and a slow voice is half of what makes a story sleepy.`,
  },
  {
    title: "Let the refrain land",
    body: "Pause before a repeated line (\"Hush, hush, hush\") and let your child say it with you the second or third time. Joining in is what toddlers remember.",
  },
  {
    title: "Drop your voice in the last paragraph",
    body: "Quieter and slower, with longer pauses between sentences. The story is written to get calmer at the end, and your voice should follow it down.",
  },
  {
    title: "Change anything that doesn't fit",
    body: "Swap a pet's name in, cut a scene, or change what the hero is scared of. It's your child's story: read it once beforehand and make it theirs.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["bedtime story generator", "ai bedtime story generator", "bedtime stories for kids", "personalized bedtime story", "story generator for kids", "kids story generator"],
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
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    breadcrumbLd(CRUMBS),
    faqLd(FAQS),
  ]);
}

/**
 * The wind-down curve: one point per beat of STORY_SHAPE, spaced by each
 * beat's share of the story, so the chart is the shape the model is told to
 * write.
 */
function WindDownCurve(): React.ReactElement {
  const W = 600;
  const H = 200;
  const PAD = 24;
  const points = STORY_SHAPE.map((s, i) => {
    const mid = STORY_SHAPE.slice(0, i).reduce((sum, b) => sum + b.share, 0) + s.share / 2;
    return { ...s, x: PAD + mid * (W - PAD * 2), y: H - PAD - s.energy * (H - PAD * 2) };
  });
  const startY = points[0].y;
  const path = [`M${PAD} ${startY}`, ...points.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`), `L${W - PAD} ${points[points.length - 1].y}`].join(" ");
  return (
    <figure className="flex flex-col gap-3">
      <div
        role="img"
        aria-label="Energy across a bedtime story: it starts calm, rises to a gentle peak during the adventure in the middle, then falls below where it started, ending at its lowest point as the hero falls asleep."
        className="rounded-xl border border-cv-border bg-cv-bg-elevated px-4 pb-4 pt-6 sm:px-6"
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" aria-hidden>
          <line x1={PAD} x2={W - PAD} y1={startY} y2={startY} stroke="var(--cv-border-strong)" strokeDasharray="4 6" />
          <text x={W - PAD} y={startY - 8} textAnchor="end" fill="var(--cv-text-tertiary)" fontSize="12">
            where it started
          </text>
          <path d={path} fill="none" stroke="var(--cv-accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {points.map((p) => (
            <g key={p.id}>
              <circle cx={p.x} cy={p.y} r="6" fill="var(--cv-bg-elevated)" stroke="var(--cv-accent)" strokeWidth="2.5" />
            </g>
          ))}
        </svg>
        <ol className="mt-2 grid grid-cols-5 gap-2 text-center" style={{ listStyle: "none", padding: 0 }}>
          {points.map((p) => (
            <li key={p.id} className="text-caption font-medium leading-tight text-cv-text-secondary">
              {p.name}
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Energy across a story written by the generator. Each step is spaced by its share of the words. The peak comes in the middle and the story ends lower than it began.
      </figcaption>
    </figure>
  );
}

export default function BedtimeStoryGeneratorPage(): React.ReactElement {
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
            <span className="text-cv-accent">Bedtime</span> story generator
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Tell it what tonight&apos;s story is about and get an original one to read aloud: your child as the hero if you like, words pitched to their age, the length you have time for, and an ending that gets quieter instead of more exciting.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Ages 2 to 10, each with its own rules", "3, 5 or 8 minutes read aloud", "Free, and the name is never saved"].map((p) => (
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
          <BedtimeStoryGenerator />
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="shape-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Reveal>
            <h2 id="shape-heading" className={H2}>
              The shape of a story that winds down
            </h2>
            <p className={LEAD}>
              Most stories build to their biggest moment near the end. A bedtime story can&apos;t: the last thing your child hears before sleep should be the calmest. So every story the generator writes follows the same five steps, with the excitement in the middle and a long, slow landing.
            </p>
          </Reveal>
          <Reveal delay={0.06} className="flex flex-col gap-8">
            <WindDownCurve />
            <ol className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
              {STORY_SHAPE.map((s, i) => (
                <li key={s.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 py-4">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <span>
                    <span className="block text-title font-semibold text-cv-text-primary">
                      {s.name} <span className="font-mono text-caption font-normal text-cv-text-tertiary">~{Math.round(s.share * 100)}%</span>
                    </span>
                    <span className="mt-1 block text-body text-cv-text-secondary">{s.job}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="ages-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="ages-heading" className={H2}>
              What changes with your child&apos;s age
            </h2>
            <p className={LEAD}>
              A story that delights a six-year-old loses a toddler by the second sentence and bores a nine-year-old by the third. Each age band gives the generator its own rules for sentence length, plot and what to leave out.
            </p>
          </Reveal>
          <Reveal delay={0.06} className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[640px] text-left text-body">
                <caption className="sr-only">Story rules by age band</caption>
                <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Age</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Sentences</th>
                    <th scope="col" className="px-4 py-3 font-semibold">What holds them</th>
                    <th scope="col" className="px-4 py-3 font-semibold">What to leave out</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {AGE_BANDS.map((a) => (
                    <tr key={a.id} className="align-top">
                      <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium text-cv-text-primary">
                        {a.label}
                      </th>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-cv-text-secondary">{a.sentences}</td>
                      <td className="px-4 py-3 text-cv-text-secondary">{a.works}</td>
                      <td className="px-4 py-3 text-cv-text-secondary">{a.skip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="read-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Reveal>
            <h2 id="read-heading" className={H2}>
              How to read it so it works
            </h2>
            <p className={LEAD}>The words do half the job. Your voice does the other half.</p>
            <p className="mt-4 text-body text-cv-text-secondary">
              Read from paper or a dimmed phone held away from your child&apos;s eyes. Pediatric sleep advice generally suggests keeping screens off for the hour before bed, which is one more reason a story read aloud beats a video at bedtime. To check how long any story takes at your own pace, use the{" "}
              <Link href={TIMER} className="text-cv-text-primary underline decoration-cv-border-strong underline-offset-4 hover:decoration-cv-text-primary">
                words to minutes calculator
              </Link>
              .
            </p>
          </Reveal>
          <Reveal delay={0.06} className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {READING.map((r) => (
              <div key={r.title}>
                <h3 className="text-title font-semibold text-cv-text-primary">{r.title}</h3>
                <p className="mt-2 text-body text-cv-text-secondary">{r.body}</p>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="channel-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <h2 id="channel-heading" className="text-title font-semibold text-cv-text-primary">
                Making story videos for a kids&apos; channel?
              </h2>
              <p className="mt-1 text-body text-cv-text-secondary">
                Children&apos;s channels play by different rules: made for kids settings, lower ad rates and a 2026 crackdown on low-quality AI videos. The guide covers what to post and how to stay on the right side of it.
              </p>
            </div>
            <Link href={CHANNEL_GUIDE} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Start a kids&apos; story channel
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Length, privacy, ages and using the stories elsewhere." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Turn a story into a narrated video"
            lead="Paste a story into CreatVid and get a 30 to 90 second video back: a calm narrator, soft illustrated scenes for every line and captions, in 9:16 for Shorts or 16:9 for a TV."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or start from a format:{" "}
              <Link href={KIDS_HREF} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                {KIDS?.status === "live" ? "Bedtime story video generator" : "Faceless video generator"}
              </Link>
              {" · "}
              <Link href={toolPath("youtube-shorts-script-generator")} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Shorts script generator
              </Link>
              {" · "}
              <Link href={toolPath("ai-story-generator")} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Stories for teens and adults
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
