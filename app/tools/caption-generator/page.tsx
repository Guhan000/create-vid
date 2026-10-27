import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { CaptionGenerator } from "../../components/tools/captions/CaptionGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { CAPTION_PLATFORMS, CAPTION_STYLES } from "@/lib/content/captions";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("caption-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Caption Generator for TikTok & Instagram Reels (Free)";
const DESCRIPTION =
  "Six ready-to-post captions for your TikTok or Reel, one per style, with a preview of what shows before \"more\". Free, no sign-up, no #fyp filler.";
const HASHTAG_TOOL = toolPath("hashtag-generator");
const HOOK_TOOL = toolPath("hook-generator");
const BEST_TIME = postPath("best-time-to-post");
const BIO_IDEAS = postPath("instagram-bio-ideas");
const SAFE_ZONES = toolPath("safe-zone-checker");
const BIO_TOOL = toolPath("bio-generator");
const ENGAGEMENT = postPath("good-engagement-rate");
const OG_IMAGE = contentOgImage("tool-caption-generator.jpg", "Caption generator for TikTok and Instagram Reels - CreatVid");

const HOW = [
  { title: "Say what happens in the video", body: "\"Repainting a dresser with one coat of chalk paint\" gets captions about that dresser. \"DIY\" gets captions that fit any video, which means they fit none." },
  { title: "Pick a tone", body: "Friendly, funny, expert or bold, plus emojis or none. All six captions follow it, so you're choosing between angles, not voices." },
  { title: "Check the dimmed part", body: "Switch between TikTok and Instagram to see roughly where each app cuts the caption off. If the point is in the dimmed part, choose a caption that leads with it." },
];

const JOBS = [
  {
    title: "Tell search what the video is",
    body: "TikTok and Instagram both read caption text when someone searches inside the app, and since July 2025 public posts from Instagram professional accounts can appear in Google and Bing results too. A caption that names the subject in plain words is how a video gets found after its first day in the feed.",
  },
  {
    title: "Give a viewer something to do",
    body: "Someone who watched to the end is deciding whether to comment, save or move on. A question they can answer in three words, or a recap worth keeping, turns that moment into a comment or a save instead of a swipe.",
  },
  {
    title: "Add what the video couldn't",
    body: "A 30-second video has no room for the caveat, the exact quantities or the reason you made it. The caption does, and it's where viewers look when the video left them with a question.",
  },
];

const PLATFORM_SOURCES: Record<string, string> = {
  tiktok: "TikTok Content Posting API; TikTok publishes no in-app number",
  instagram: "Instagram's caption limit; @creators account, December 2025, for hashtags",
};

const MISTAKES = [
  { title: "Repeating the hook word for word", body: "Viewers just heard your first line. A caption that says it again wastes the only text they'll read. Add the subject, the detail or the question the video leaves open." },
  { title: "Burying the subject after \"more\"", body: "Most viewers never tap \"more\". If the words that say what the video is sit in the hidden part, searchers and skimmers both miss them. Lead with them." },
  { title: "Engagement bait", body: "\"Comment YES\" and \"tag a friend who\" tell nobody anything. Meta has demoted engagement bait on Facebook since 2017, and a real question gets better comments anyway: ones that show the video landed." },
  { title: "A wall of hashtags", body: "Instagram allows five hashtags per reel now and TikTok counts them toward the caption. Write the caption first, then add a few tags that describe the video." },
];

const FAQS = [
  {
    q: "How long should a TikTok caption be?",
    a: "As long as it needs to be, with the point in the first line. TikTok shows roughly the first line before \"more\", and scheduling tools that post through TikTok's API are capped at 2,200 characters. Most of the captions this tool writes are one to three short sentences; the save-for-later style runs longer because it's meant to be opened.",
  },
  {
    q: "How long can an Instagram Reels caption be?",
    a: "Up to 2,200 characters, but only about the first 125 show before \"more\" in the feed. That number is a rule of thumb, not one Instagram publishes, and it shifts with screen size and line breaks. The tool dims everything past that point so you can see what most viewers will actually read.",
  },
  {
    q: "Do captions help a video get more views?",
    a: "Not by themselves. Whether viewers watch and stay decides how far a video travels. What a caption does is help the right people find it in search, give viewers a reason to comment or save, and explain anything the video doesn't. Those are worth doing on every post.",
  },
  {
    q: "Should hashtags go in the caption?",
    a: "Yes, at the end, and only a few. On Instagram a first comment doesn't add extra slots: the five-hashtag limit covers the caption and the first comment together. This tool leaves hashtags out on purpose so the caption reads cleanly; the hashtag generator picks a set sized to each app.",
  },
  {
    q: "Is this for on-screen captions or subtitles?",
    a: "No, this writes the post caption: the text under the video. On-screen captions (the words that appear as someone speaks) are a different thing. CreatVid adds those automatically to every video it makes, timed to each word.",
  },
  {
    q: "Is what I type saved?",
    a: "Your description is sent to our server to write the captions and isn't stored with your name or account. We keep a short-lived counter for rate limiting that uses a scrambled version of your IP address, not the address itself.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["caption generator", "tiktok caption generator", "instagram caption generator", "reels caption generator", "ai caption generator"],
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

export default function CaptionGeneratorPage(): React.ReactElement {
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
            <span className="text-cv-accent">Caption</span> generator for TikTok and Instagram Reels
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Describe your video and get six captions, one per style: one for search, one that starts the comments, one worth saving and three more. Each shows what viewers see before &ldquo;more&rdquo;, so the point never gets cut off.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Six styles in one run", "Preview of the \"more\" cut-off", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Caption generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <CaptionGenerator />
        </div>
      </section>

      {/* How to use: rows, like a checklist */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to use it
            </h2>
            <p className={LEAD}>One sentence about the video in, six captions you can paste out.</p>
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

      {/* What a caption is for */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="jobs-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="jobs-heading" className={H2}>
              What a good caption does in 2026
            </h2>
            <p className={LEAD}>A caption won&apos;t rescue a video nobody watches. It does three smaller jobs that a video can&apos;t do for itself.</p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-3">
            {JOBS.map((j, i) => (
              <li key={j.title} className="flex flex-col gap-2 bg-cv-bg-deep p-6">
                <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{j.title}</p>
                <p className="text-body text-cv-text-secondary">{j.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border md:grid-cols-2">
            {CAPTION_PLATFORMS.map((p) => (
              <div key={p.id} className="flex flex-col gap-4 bg-cv-bg-deep p-6 sm:p-7">
                <p className="text-title font-semibold text-cv-text-primary">{p.name}</p>
                <dl className="flex flex-col gap-3 text-body">
                  <div>
                    <dt className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">Limit</dt>
                    <dd className="mt-1 text-cv-text-secondary">{p.rule}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">Shows before &ldquo;more&rdquo;</dt>
                    <dd className="mt-1 text-cv-text-secondary">About {p.preview} characters or the first line break, whichever comes first. An estimate: the app doesn&apos;t publish it.</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">Hashtags</dt>
                    <dd className="mt-1 text-cv-text-primary">{p.hashtags}</dd>
                  </div>
                </dl>
                <p className="mt-auto border-t border-cv-border pt-3 text-caption text-cv-text-tertiary">Source: {PLATFORM_SOURCES[p.id]}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Styles */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="styles-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="styles-heading" className={H2}>
              Six caption styles, and when each one fits
            </h2>
            <p className={LEAD}>
              Every run writes one of each, so you pick the angle that suits this video instead of rewriting the same sentence six ways.
            </p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-3">
            {CAPTION_STYLES.map((s, i) => (
              <li key={s.id} className="flex flex-col gap-2 bg-cv-bg-deep p-6">
                <span className="font-mono text-caption text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{s.name}</p>
                <p className="text-body text-cv-text-secondary">{s.job}</p>
                <p className="mt-2 text-caption text-cv-text-tertiary">
                  <span className="font-medium text-cv-text-secondary">Best for: </span>
                  {s.bestFor}
                </p>
              </li>
            ))}
          </ol>
          <div className="mt-8 rounded-lg border border-cv-border bg-cv-bg-deep p-6">
            <p className="text-title font-semibold text-cv-text-primary">Caption or captions?</p>
            <p className="mt-2 max-w-[720px] text-body text-cv-text-secondary">
              This tool writes the <span className="text-cv-text-primary">post caption</span>, the text under your video. The words that pop up on screen as someone speaks are{" "}
              <span className="text-cv-text-primary">on-screen captions</span>, and they&apos;re part of the video file. CreatVid adds those to every video it makes, timed word by word, in the style you choose.
            </p>
            <Link href="/faceless-videos" className="mt-4 inline-flex items-center gap-1.5 text-body font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              See videos with word-by-word captions
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href={SAFE_ZONES} className="mt-2 flex w-fit items-center gap-1.5 text-body font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Check on-screen captions clear each app&apos;s buttons
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Mistakes */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="mistakes-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="mistakes-heading" className={H2}>
              Caption mistakes that cost you comments
            </h2>
            <p className={LEAD}>
              The generator avoids these by design. They&apos;re worth knowing when you edit a caption by hand, and so is posting when your viewers are actually around.
            </p>
            <Link href={BEST_TIME} className="mt-6 inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Best time to post on TikTok, Reels and Shorts
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href={ENGAGEMENT} className="mt-3 flex w-fit items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              What a good engagement rate looks like
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href={BIO_IDEAS} className="mt-3 flex w-fit items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              50 Instagram bio ideas for the profile behind the post
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {MISTAKES.map((m, i) => (
              <Reveal key={m.title} delay={i * 0.05}>
                <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4 py-5">
                  <span className="font-mono text-label font-semibold text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-title font-semibold text-cv-text-primary">{m.title}</p>
                    <p className="mt-1 text-body-lg text-cv-text-secondary">{m.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Length, hashtags, reach and the other kind of captions." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="The caption is the easy part. Get the video done too."
            lead="Paste your topic. CreatVid writes the script, records the voice, builds a visual for every line and adds on-screen captions timed to each word."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Before you post:{" "}
              <Link href={HASHTAG_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Hashtag generator
              </Link>
              {" · "}
              <Link href={HOOK_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Hook generator
              </Link>
              {" · "}
              <Link href={BEST_TIME} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                When to post
              </Link>
              {" · "}
              <Link href={BIO_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Bio generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
