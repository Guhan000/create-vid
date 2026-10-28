import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { ThumbnailPreviewTool } from "../../components/tools/thumbnail/ThumbnailPreviewTool";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { AB_TEST, FILE_LIMITS, SOURCES, SURFACES, THUMB_FORMATS, THUMBS_CHECKED } from "@/lib/content/thumbnails";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Rendered per request until page caching is set up. The HTML is the same for
// every visitor: the header checks sign-in in the browser.
export const dynamic = "force-dynamic";

const TOOL = getTool("youtube-thumbnail-preview");
const PATH = toolPath(TOOL.slug);
const TITLE = "YouTube Thumbnail Preview & Checker (Free)";
const DESCRIPTION =
  "See your thumbnail on YouTube's Home, Search, Up next and phone feed in dark or light mode, compare up to three, and check it against the 2026 rules.";
const GUIDE = postPath("youtube-thumbnail-size");
const TITLES = toolPath("youtube-shorts-title-generator");
const SEO = postPath("youtube-seo");
const OG_IMAGE = contentOgImage("tool-youtube-thumbnail-preview.jpg", "YouTube thumbnail preview and checker - CreatVid");
const CHECKED = new Date(`${THUMBS_CHECKED}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const V = THUMB_FORMATS.video;
const S = THUMB_FORMATS.short;
const UP_NEXT = SURFACES.find((s) => s.id === "upnext")!;
const n = (x: number): string => String(x); // pixel sizes, written like YouTube does: 3840 × 2160

const FAQS = [
  {
    q: "How do I preview a YouTube thumbnail before I upload it?",
    a: "Drop the image into the preview above. It shows the thumbnail with your title and channel name on YouTube's Home page, in search results, in the Up next column beside the player and in the phone app's feed, in dark or light mode. Check Up next first: at about 168 px wide, it's the smallest of the four.",
  },
  {
    q: "Is my thumbnail uploaded anywhere?",
    a: "No. The image opens in your browser and stays there. The size, file size and format checks run in your browser too, so nothing is sent to CreatVid or YouTube.",
  },
  {
    q: "How does YouTube's thumbnail A/B test pick a winner?",
    a: `By watch time, not clicks. You can test up to ${AB_TEST.variants} thumbnails, titles or title and thumbnail pairs in YouTube Studio on a computer, and the option with the highest share of watch time is shown to everyone. Tests finish within two weeks. If there's no clear winner, the first option you uploaded stays.`,
  },
  {
    q: "Can I A/B test a Shorts thumbnail?",
    a: "No. YouTube's test doesn't run on Shorts, and a video that becomes a Short loses any tests it had. It also doesn't run on videos that are made for kids, for mature audiences or private. For a Short, compare options here and pick the one that still reads on the Shorts shelf.",
  },
  {
    q: "Why does my thumbnail have black bars?",
    a: `It isn't the shape YouTube expects. A video thumbnail should be ${V.ratioLabel}, ideally ${n(V.recommended.w)} × ${n(V.recommended.h)}, and a Short thumbnail ${S.ratioLabel}. A 4:3 or square image is fitted inside the box with bars, which also makes everything in it smaller. The checker shows the shape of your file and the size to export at instead.`,
  },
  {
    q: "Why can't I upload a custom thumbnail?",
    a: `Custom thumbnails need a verified YouTube account. Phone uploads are also limited to ${FILE_LIMITS.mobileMb} MB, while YouTube Studio on a computer takes up to ${FILE_LIMITS.desktopMb} MB, and every channel has a daily limit on thumbnail uploads. For Shorts, the option is only in YouTube Studio on a computer.`,
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["youtube thumbnail preview", "youtube thumbnail tester", "youtube thumbnail checker", "thumbnail preview tool", "youtube thumbnail test", "youtube thumbnail a/b test"],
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

const RULES = [
  { label: "Shape", value: `${V.ratioLabel} · ${S.ratioLabel} for Shorts`, body: "Anything else is fitted into the box with bars or cropped." },
  { label: "Size", value: `${n(V.recommended.w)} × ${n(V.recommended.h)}`, body: `Recommended. The minimum is ${V.min.px} px wide (${S.min.px} px tall for a Short).` },
  { label: "File size", value: `${FILE_LIMITS.desktopMb} MB · ${FILE_LIMITS.mobileMb} MB`, body: "On a computer, and from the phone app. The checker flags files only a computer can upload." },
  { label: "Format", value: "JPG or PNG", body: "The two formats YouTube names. Anything else gets a warning." },
];

const TESTS = [
  {
    title: "Shrink it",
    body: `Look at Up next first. At about ${UP_NEXT.width} px wide, small text disappears and busy backgrounds turn to noise. If the idea doesn't survive there, it won't on a phone either.`,
  },
  { title: "Squint", body: "Turn on the blur. What's left is the shape and contrast people react to while scrolling. One clear subject should still stand out." },
  { title: "Drain the color", body: "Switch to black and white. If the subject and the text sink into the background, the contrast was coming from color alone. Lighten or darken one of them." },
  { title: "Flip the theme", body: "Check light mode as well as dark. Dark edges that look framed on a black page can look heavy on white, and pale ones can vanish." },
  { title: "Cover the corner", body: "Keep the bottom-right corner clear. The length badge sits there on almost every video thumbnail, so anything you put there gets covered." },
];

export default function ThumbnailPreviewPage(): React.ReactElement {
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
            <span className="text-cv-accent">YouTube thumbnail</span> preview and checker
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Drop in a thumbnail to see it next to your title on YouTube&apos;s Home page, in search, in the Up next column and in the phone app, at the size each one shows it. Add up to three
            options to compare, and check each one against YouTube&apos;s current size and file rules.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Dark and light mode", "Videos and Shorts", "Your image never leaves your browser"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Thumbnail preview">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <ThumbnailPreviewTool />
        </div>
      </section>

      {/* The five checks the preview is built for. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="tests-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="tests-heading" className={H2}>
              Five ways to test a thumbnail before you publish
            </h2>
            <p className={LEAD}>
              You design a thumbnail on a big screen, but most people see it a few centimetres wide, next to a dozen others. Each of these takes a few seconds in the preview above, and each catches
              a different mistake.
            </p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-5">
            {TESTS.map((t, i) => (
              <li key={t.title} className="flex flex-col gap-3 bg-cv-bg-deep p-5 sm:p-6">
                <span className="font-mono text-body text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{t.title}</p>
                <p className="text-body text-cv-text-secondary">{t.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Preview vs. YouTube's own test. */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="ab-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Reveal>
            <h2 id="ab-heading" className={H2}>
              Then let YouTube&apos;s A/B test pick the winner
            </h2>
            <p className={LEAD}>
              A preview tells you whether a thumbnail reads. Only real viewers can tell you whether it works. Narrow your ideas down to the best {`${AB_TEST.variants} here`}, then run them through
              YouTube&apos;s own test, which shows each option to different viewers at the same time.
            </p>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {[
              {
                k: "What it measures",
                v: "Watch time share, not clicks. YouTube says a thumbnail should also help viewers avoid clicking the wrong video, so it judges tests on overall watch time instead of click-through rate.",
              },
              { k: "How long", v: `Up to two weeks. Tests between options that look alike run longer, because there's less difference to measure.` },
              {
                k: "Where",
                v: `YouTube Studio on a computer, with advanced features turned on. Under Thumbnail, choose A/B Testing and upload up to ${AB_TEST.variants} options.`,
              },
              { k: "Not available for", v: "Shorts, videos made for kids, videos for mature audiences, private videos, and scheduled lives and Premieres until they end." },
              {
                k: "Upload at full size",
                v: `If one option is smaller than ${n(AB_TEST.fullRes.w)} × ${n(AB_TEST.fullRes.h)}, YouTube shrinks all of them to ${AB_TEST.downscaled.w} × ${AB_TEST.downscaled.h} for the test. The checker warns you when a file is that small.`,
              },
            ].map((row, i) => (
              <Reveal key={row.k} delay={i * 0.05}>
                <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
                  <p className="text-body font-semibold text-cv-text-primary">{row.k}</p>
                  <p className="text-body text-cv-text-secondary">{row.v}</p>
                </div>
              </Reveal>
            ))}
            <Reveal>
              <div className="flex flex-col gap-2 py-4">
                <p className="text-body text-cv-text-secondary">
                  The result is one of three: <strong className="font-semibold text-cv-text-primary">Winner</strong>,{" "}
                  <strong className="font-semibold text-cv-text-primary">Performed Same</strong> or <strong className="font-semibold text-cv-text-primary">Inconclusive</strong>. The last two are
                  common, and YouTube says so. They usually mean the options were too alike or the video didn&apos;t get enough impressions; next time, test ideas that differ more.
                </p>
                <a
                  href={SOURCES.abTest.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-fit text-caption text-cv-text-tertiary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary"
                >
                  {SOURCES.abTest.label}
                </a>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* What the checker tests. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="rules-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="rules-heading" className={H2}>
              What the checker tests
            </h2>
            <p className={LEAD}>
              Every check comes from YouTube&apos;s thumbnail help page, which changed in 2025 and 2026. If a guide still says 1280 × 720 and 2 MB, it was written before the change.
            </p>
          </Reveal>
          <Reveal className="mt-10">
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-4">
              {RULES.map((r) => (
                <div key={r.label} className="flex flex-col gap-2 bg-cv-bg-deep p-5 sm:p-6">
                  <span className="font-mono text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">{r.label}</span>
                  <span className="font-mono text-title font-semibold text-cv-text-primary">{r.value}</span>
                  <span className="text-body text-cv-text-secondary">{r.body}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-caption text-cv-text-tertiary">
              From{" "}
              <a href={SOURCES.thumbnails.url} target="_blank" rel="noopener noreferrer" className="underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary">
                YouTube&apos;s thumbnail help page
              </a>
              . Checked {CHECKED}.
            </p>
          </Reveal>

          <Reveal className="mt-12 flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-deep p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold text-cv-text-primary">The full size guide</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                Sizes for videos, Shorts and podcasts, what changed in 2025 and 2026, how vertical videos get a 4:5 thumbnail, and how to read your click-through rate.
              </p>
            </div>
            <Link href={GUIDE} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              YouTube thumbnail size guide
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Previewing, YouTube's A/B test, Shorts, and why a thumbnail won't upload." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Thumbnail ready. Now the video."
            lead="Give CreatVid a topic and get a scripted, voiced video with captions and a visual for every line, in 16:9 or 9:16. Schedule it straight to YouTube."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or work on the rest of the click:{" "}
              <Link href={TITLES} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Title generator
              </Link>
              {" · "}
              <Link href={SEO} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                YouTube SEO guide
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
