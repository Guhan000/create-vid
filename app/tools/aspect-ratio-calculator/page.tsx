import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { AspectRatioCalculator } from "../../components/tools/aspect-ratio/AspectRatioCalculator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { RATIO_PRESETS, RESOLUTIONS, cropPlan, decimalRatio, fitPlan, fmt, nearestNamed, pct, simplify } from "@/lib/content/aspect-ratios";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the edge page cache. A shared link's
// sizes (?w=1920&h=1080&to=9:16) are read in the browser.
export const dynamic = "force-static";

const TOOL = getTool("aspect-ratio-calculator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Aspect Ratio Calculator: 16:9, 9:16 & Any Size";
const DESCRIPTION =
  "Find the aspect ratio of any size, resize without stretching, and see what a 16:9 to 9:16 crop or fit keeps, with the ffmpeg command. Free, no sign-up.";
const GUIDE = postPath("horizontal-to-vertical-video");
const SIZES = postPath("vertical-video-size");
const SAFE = toolPath("safe-zone-checker");
const OG_IMAGE = contentOgImage("tool-aspect-ratio-calculator.jpg", "Aspect ratio calculator: a 16:9 frame with the 9:16 window a crop keeps - CreatVid");

const HD = { w: 1920, h: 1080 };
const VERTICAL = { w: 1080, h: 1920 };
const CROP = cropPlan(HD, VERTICAL);
const FIT = fitPlan(HD, VERTICAL);
const CROP_4K = cropPlan({ w: 3840, h: 2160 }, VERTICAL);
const r = (w: number, h: number): string => {
  const s = simplify(w, h);
  return `${s.w}:${s.h}`;
};

/** Worked examples for "how to calculate", computed, not typed. */
const EXAMPLES = [
  { w: 1920, h: 1080 },
  { w: 1080, h: 1920 },
  { w: 1080, h: 1350 },
  { w: 2560, h: 1080 },
  { w: 4096, h: 2160 },
  { w: 1366, h: 768 },
];

const FAQS = [
  {
    q: "How do you calculate an aspect ratio?",
    a: "Divide the width and the height by their greatest common divisor, the biggest number that divides both evenly. For 1920 × 1080 that's 120, which gives 16:9. For a quick decimal, divide the width by the height: 1920 ÷ 1080 = 1.78, written 1.78:1.",
  },
  {
    q: "What is 16:9 in pixels?",
    a: "Any size where the width is 1.78 times the height: 1280 × 720 (720p), 1920 × 1080 (1080p), 2560 × 1440 (1440p) and 3840 × 2160 (4K UHD). To get the height for any width, multiply the width by 9 and divide by 16.",
  },
  {
    q: "What aspect ratio is 1080 × 1920?",
    a: "9:16, the vertical shape TikTok, Instagram Reels, YouTube Shorts and Stories use. It's 1920 × 1080 turned on its side, and it's the size to export vertical videos at.",
  },
  {
    q: "How do I convert 16:9 to 9:16 without losing anything?",
    a: `You can't fill a 9:16 screen with a 16:9 picture without losing something. Crop it and you keep ${pct(CROP.kept)} of the picture at full screen size. Fit it and you keep the whole picture, but it fills only ${pct(FIT.screen)} of the screen, with bars or a blurred copy around it. The calculator shows both for your size.`,
  },
  {
    q: "Is 21:9 really 21:9?",
    a: "Not exactly. Ultrawide monitors sold as 21:9 are usually 2560 × 1080, which is 64:27 (2.37:1), or 3440 × 1440, which is 43:18 (2.39:1). 21:9 is a rounded marketing name for that family of shapes.",
  },
  {
    q: "What aspect ratio is 4K?",
    a: "Consumer 4K (UHD), 3840 × 2160, is 16:9. Cinema 4K (DCI), 4096 × 2160, is 256:135, about 1.90:1, a little wider. Most cameras label both as 4K, so check the pixel width.",
  },
  {
    q: "Why does my video need even dimensions?",
    a: "Most video uses 4:2:0 color, which stores color at half the width and half the height of the picture. Encoders like H.264 need both sides to divide by 2 for that, so a 607-pixel-wide crop fails or gets resized. The calculator rounds every size it gives you to even numbers.",
  },
  {
    q: "Is my file uploaded anywhere?",
    a: "No. If you open an image or video to read its size, it stays in your browser. Everything is calculated on your device.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "aspect ratio calculator",
    "aspect ratio converter",
    "video aspect ratio calculator",
    "16:9 calculator",
    "16:9 to 9:16",
    "image resize calculator",
    "pixel aspect ratio calculator",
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

const STEPS = [
  { title: "Find the common divisor", body: "The biggest number that divides both sides evenly. For 1920 and 1080 it's 120." },
  { title: "Divide both sides by it", body: "1920 ÷ 120 = 16 and 1080 ÷ 120 = 9, so the ratio is 16:9." },
  { title: "Or divide width by height", body: "1920 ÷ 1080 = 1.78. Written 1.78:1, it's how cinema shapes like 2.39:1 are named." },
  { title: "Round odd results to a name", body: "1366 × 768 works out to 683:384. It's within 0.1% of 16:9, so that's what everyone calls it." },
];

export default function AspectRatioCalculatorPage(): React.ReactElement {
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
            <span className="text-cv-accent">Aspect ratio</span> calculator for video and images
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Type a width and a height, or open a file, to get its exact aspect ratio. Resize it without stretching, then see what converting it to 9:16, 4:5 or any other shape keeps and
            loses, with the crop numbers and a ready ffmpeg command.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Exact and decimal ratios", "Crop and fit math for any shape", "Your file never leaves your browser"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Aspect ratio calculator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <AspectRatioCalculator />
        </div>
      </section>

      {/* How to calculate, with computed examples. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="how-heading" className={H2}>
              How to calculate an aspect ratio
            </h2>
            <p className={LEAD}>
              An aspect ratio is the width of a picture compared with its height, written as two whole numbers (16:9) or as a decimal to one (1.78:1). It says nothing about size: 1280 × 720 and
              3840 × 2160 are both 16:9.
            </p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-3 bg-cv-bg-deep p-5 sm:p-6">
                <span className="font-mono text-body text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{s.title}</p>
                <p className="text-body text-cv-text-secondary">{s.body}</p>
              </li>
            ))}
          </ol>
          <Reveal className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[620px] text-left text-body">
                <caption className="sr-only">Worked aspect ratio examples</caption>
                <thead className="bg-cv-bg-elevated text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Size
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Exact ratio
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Decimal
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Called
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {EXAMPLES.map((e) => (
                    <tr key={`${e.w}x${e.h}`}>
                      <th scope="row" className="px-4 py-3 font-mono font-medium tabular-nums text-cv-text-primary">
                        {fmt(e.w)} × {fmt(e.h)}
                      </th>
                      <td className="px-4 py-3 font-mono tabular-nums text-cv-text-secondary">{r(e.w, e.h)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-cv-text-secondary">{decimalRatio(e.w, e.h)}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-cv-text-primary">{nearestNamed(e.w, e.h).label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Reference: shapes and sizes. */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="sizes-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="sizes-heading" className={H2}>
              Common aspect ratios and their sizes
            </h2>
            <p className={LEAD}>
              The shapes people export to most, with the size to export at. Every phone app crops or letterboxes anything else, so matching the shape before you upload is what decides how
              the video looks.
            </p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-2">
            <Reveal>
              <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
                <table className="w-full min-w-[460px] text-left text-body">
                  <caption className="sr-only">Common aspect ratios, export sizes and where they are used</caption>
                  <thead className="bg-cv-bg-elevated text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Ratio
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Export at
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Used for
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cv-border">
                    {RATIO_PRESETS.map((p) => (
                      <tr key={p.id}>
                        <th scope="row" className="px-4 py-3 font-mono font-semibold tabular-nums text-cv-text-primary">
                          {p.label}
                        </th>
                        <td className="px-4 py-3 font-mono tabular-nums text-cv-text-secondary">
                          {fmt(p.size.w)} × {fmt(p.size.h)}
                        </td>
                        <td className="px-4 py-3 text-cv-text-secondary">{p.use}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>
            <Reveal delay={0.06}>
              <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
                <table className="w-full min-w-[460px] text-left text-body">
                  <caption className="sr-only">Common video resolutions by shape</caption>
                  <thead className="bg-cv-bg-elevated text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Resolution
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Pixels
                      </th>
                      <th scope="col" className="px-4 py-3 font-semibold">
                        Ratio
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cv-border">
                    {RESOLUTIONS.flatMap((g) =>
                      g.rows.map((row) => (
                        <tr key={row.name}>
                          <th scope="row" className="px-4 py-3 font-medium text-cv-text-primary">
                            {row.name}
                            {row.note ? <span className="block text-caption font-normal text-cv-text-tertiary">{row.note}</span> : null}
                          </th>
                          <td className="px-4 py-3 font-mono tabular-nums text-cv-text-secondary">
                            {fmt(row.w)} × {fmt(row.h)}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-cv-text-secondary">{r(row.w, row.h)}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Crop vs fit, the trade. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="trade-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16">
          <Reveal>
            <h2 id="trade-heading" className={H2}>
              Changing the shape always costs something
            </h2>
            <p className={LEAD}>
              Going from 16:9 to 9:16 is the change people make most, and the numbers are the same in both directions: you either lose most of the picture or most of the screen.
            </p>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {[
              {
                t: "Crop: full screen, part of the picture",
                b: `A 9:16 window cut from a ${fmt(HD.w)} × ${fmt(HD.h)} frame is ${fmt(CROP.crop.w)} × ${fmt(CROP.crop.h)}: ${pct(CROP.kept)} of the picture. It then has to be enlarged ${CROP.scale.toFixed(2)}× to reach ${fmt(VERTICAL.w)} × ${fmt(VERTICAL.h)}, which softens it. From 4K the same window is ${fmt(CROP_4K.crop.w)} × ${fmt(CROP_4K.crop.h)} and gets shrunk instead, so it stays sharp.`,
              },
              {
                t: "Fit: the whole picture, part of the screen",
                b: `Shrunk to fit a ${fmt(VERTICAL.w)} × ${fmt(VERTICAL.h)} frame, the same picture is ${fmt(FIT.fg.w)} × ${fmt(FIT.fg.h)} and fills ${pct(FIT.screen)} of the screen, with ${fmt(FIT.bar)} px of bars above and below. A blurred, enlarged copy behind it hides the bars but not the small picture.`,
              },
              {
                t: "Reframe: follow the subject",
                b: "Editors like Premiere Pro (Auto Reframe), Final Cut Pro (Smart Conform) and DaVinci Resolve Studio (Smart Reframe) move the crop window shot by shot to keep the subject in it. The step-by-step guide covers each one, and the free ways to do it.",
              },
            ].map((x, i) => (
              <Reveal key={x.t} delay={i * 0.06}>
                <div className="flex flex-col gap-2 py-5">
                  <p className="text-title font-semibold text-cv-text-primary">{x.t}</p>
                  <p className="text-body text-cv-text-secondary">{x.b}</p>
                </div>
              </Reveal>
            ))}
            <Reveal>
              <Link href={GUIDE} className="inline-flex items-center gap-1.5 py-5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                How to convert horizontal video to vertical
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Even numbers. */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="even-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <h2 id="even-heading" className={H2}>
              Why video sizes have to be even numbers
            </h2>
            <p className={LEAD}>
              Nearly every video you watch stores color in 4:2:0: brightness for every pixel, color for each 2 × 2 block. So the width and height both have to divide by 2. Ask an H.264 encoder
              for a {fmt(HD.h * 9 / 16, 1)} or 607-pixel-wide frame and it stops with an error or quietly resizes. The calculator rounds every crop, fit and resize it gives you to even numbers,
              and so do its ffmpeg commands.
            </p>
          </Reveal>
          <Reveal delay={0.06} className="flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-6 sm:p-8">
            <p className="text-title font-semibold text-cv-text-primary">Before you upload a vertical video</p>
            <p className="text-body text-cv-text-secondary">
              Export at {fmt(VERTICAL.w)} × {fmt(VERTICAL.h)}, and keep captions and faces out of the areas TikTok, Reels and Shorts cover with buttons and text. Both are checked in two other free
              tools.
            </p>
            <div className="flex flex-col gap-2">
              <Link href={SIZES} className="inline-flex items-center gap-1.5 text-body font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                Vertical video size, length and export settings
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link href={SAFE} className="inline-flex items-center gap-1.5 text-body font-semibold text-cv-text-primary underline-offset-4 hover:underline">
                Safe zone checker for TikTok, Reels and Shorts
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-t border-cv-border px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Ratios, pixel sizes, crops and the even-number rule." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Videos made in the shape you need."
            lead="Give CreatVid a topic and get a scripted, voiced video with word-by-word captions, rendered at 9:16, 16:9 or 1:1 from the start. Schedule it to TikTok, Instagram, YouTube, Facebook or Threads, or download the MP4."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or see how it works:{" "}
              <Link href="/faceless-videos" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Faceless video generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
