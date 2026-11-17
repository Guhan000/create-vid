import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { SafeZoneChecker } from "../../components/tools/safe-zone/SafeZoneChecker";
import { SafeZoneFrame } from "../../components/tools/safe-zone/SafeZoneFrame";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { COMBINED_NOTCH, COMBINED_SAFE, FRAME, SAFE_PLATFORMS, SAFE_ZONES, SPECS_CHECKED, safeRect, type SafeViewId } from "@/lib/content/video-specs";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Rendered per request until page caching is set up. The HTML is the same for
// every visitor: the header checks sign-in in the browser.
export const dynamic = "force-dynamic";

const TOOL = getTool("safe-zone-checker");
const PATH = toolPath(TOOL.slug);
const TITLE = "Safe Zone Checker: TikTok, Reels & Shorts (Free)";
const DESCRIPTION =
  "See what TikTok, Reels and YouTube Shorts cover on your vertical video, check captions on all three at once, and get free 1080×1920 templates.";
const GUIDE = postPath("vertical-video-size");
const CAPTIONS = toolPath("caption-generator");
const OG_IMAGE = contentOgImage("tool-safe-zone-checker.jpg", "Safe zone checker for TikTok, Instagram Reels and YouTube Shorts - CreatVid");
const CHECKED = new Date(`${SPECS_CHECKED}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const T = SAFE_ZONES.tiktok;
const I = SAFE_ZONES.instagram;
const Y = SAFE_ZONES.youtube;
const S = COMBINED_SAFE;
const n = (x: number): string => Math.round(x).toLocaleString("en-US");

const FAQS = [
  {
    q: "What is the TikTok safe zone?",
    a: `On a 1080 × 1920 video, keep text and faces out of the top ${n(T.margins.top)} px, the bottom ${n(T.margins.bottom)} px and ${n(T.margins.left)} px on each side, plus a ${n(T.column!.w)} px column on the right from ${n(T.column!.y)} px down, where the like, comment and share buttons sit. That's TikTok's own standard safe zone file for in-feed ads, which is drawn at 720 × 1280, scaled up 1.5 times.`,
  },
  {
    q: "What is the Instagram Reels safe zone?",
    a: `Meta asks you to keep at least 14% of the top, 35% of the bottom and 6% of each side free of text and logos. On a 1080 × 1920 Reel that's ${n(I.margins.top)} px at the top, ${n(I.margins.bottom)} px at the bottom and ${n(I.margins.left)} px on each side, which leaves a clear area of ${n(safeRect(I).w)} × ${n(safeRect(I).h)} px.`,
  },
  {
    q: "What is the YouTube Shorts safe zone?",
    a: `Google's vertical safe zone overlay leaves ${n(safeRect(Y).w)} × ${n(safeRect(Y).h)} px clear: ${n(Y.margins.top)} px from the top, ${n(Y.margins.bottom)} px from the bottom, ${n(Y.margins.left)} px from the left and ${n(Y.margins.right)} px from the right. The right margin is the widest of the three apps because the Shorts buttons run down that side.`,
  },
  {
    q: "Is there one safe zone that works on TikTok, Reels and Shorts?",
    a: `Yes. Take the tightest margin on each side and you get a ${n(S.w)} × ${n(S.h)} px box that starts ${n(S.x)} px from the left and ${n(S.y)} px from the top. Avoid its bottom-right corner below ${n(COMBINED_NOTCH!.y)} px, where TikTok's buttons reach in. Anything inside it is clear on all three apps, so one export works everywhere.`,
  },
  {
    q: "Do these safe zones apply to normal posts, or only ads?",
    a: "All three companies publish their safe zones for ads, because that's where they publish creative specs. Organic posts play in the same full-screen feed under the same buttons, so the ad zones are the best published reference. Two things differ: organic captions can be longer than ad captions, and TikTok says its zone grows with caption length, so leave extra room at the bottom if you write long captions.",
  },
  {
    q: "Where should captions go on a vertical video?",
    a: `In the middle band, between ${n(S.y)} and ${n(S.y + S.h)} px down and ${n(S.x)} to ${n(S.x + S.w)} px across on a 1080 × 1920 frame. Captions in the lower third, the TV habit, land in the band where all three apps show the account name, post caption and sound.`,
  },
  {
    q: "Is my video uploaded anywhere?",
    a: "No. The file opens in your browser and stays there. The templates are drawn in your browser too.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: [
    "safe zone checker",
    "tiktok safe zone",
    "instagram reels safe zone",
    "youtube shorts safe zone",
    "safe zone template",
    "tiktok safe zone template",
    "reels safe zone template",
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

const FRAMES: { view: SafeViewId; name: string }[] = [
  { view: "tiktok", name: T.name },
  { view: "instagram", name: I.name },
  { view: "youtube", name: Y.name },
  { view: "all", name: "All three" },
];

const EDITOR_STEPS = [
  { title: "Start a 1080 × 1920 project", body: "The template is drawn at that size. On any other 9:16 size, scale it to fill the frame; the zones scale with it." },
  { title: "Put the PNG on the top track", body: "Stretch it over the whole timeline. It's transparent apart from the shaded bands, so you can still see and edit everything under it." },
  { title: "Keep text, faces and logos inside the dashed box", body: "Check the frames where something big happens: the first second, every caption change, the end card." },
  { title: "Hide it before you export", body: "Turn the track off or delete it. A shaded band left on is easy to miss in a quick export." },
];

const MARGIN_COLS = ["top", "bottom", "left", "right"] as const;

export default function SafeZoneCheckerPage(): React.ReactElement {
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
            <span className="text-cv-accent">Safe zone</span> checker for TikTok, Reels and Shorts
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Drop in a frame of your video to see what TikTok, Instagram Reels and YouTube Shorts cover with buttons and captions. Drag your caption, title or logo into place to check it on all
            three apps at once, then download the zones as a template for your editor.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Zones from TikTok's, Meta's and Google's own specs", "Your file never leaves your browser", "Free 1080 × 1920 PNG templates"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Safe zone checker">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <SafeZoneChecker />
        </div>
      </section>

      {/* The numbers, per app and combined. */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="pixels-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="pixels-heading" className={H2}>
              TikTok, Reels and Shorts safe zones in pixels
            </h2>
            <p className={LEAD}>
              Measured on a {FRAME.w} × {FRAME.h}{" "}
              frame. Each app keeps a different edge clear: TikTok the sides, Reels the top, Shorts the right. Put them together and the box that&apos;s safe
              everywhere is {n(S.w)} × {n(S.h)} px.
            </p>
          </Reveal>

          <Reveal className="mt-10">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">
              {FRAMES.map((f) => (
                <figure key={f.view} className="flex flex-col gap-2">
                  <SafeZoneFrame view={f.view} labels={false} className="bg-gradient-to-b from-cv-bg-elevated to-cv-bg-deep" />
                  <figcaption className="text-center text-label font-medium text-cv-text-secondary">{f.name}</figcaption>
                </figure>
              ))}
            </div>
          </Reveal>

          <Reveal className="mt-10">
            <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
              <table className="w-full min-w-[720px] text-left text-body">
                <caption className="sr-only">Safe zone margins in pixels on a 1080 by 1920 vertical video</caption>
                <thead className="bg-cv-bg-elevated text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      App
                    </th>
                    {MARGIN_COLS.map((c) => (
                      <th key={c} scope="col" className="px-4 py-3 text-right font-semibold">
                        {c}
                      </th>
                    ))}
                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                      Clear area
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cv-border">
                  {SAFE_PLATFORMS.map((p) => {
                    const s = safeRect(p);
                    return (
                      <tr key={p.id}>
                        <th scope="row" className="px-4 py-3 align-top font-medium text-cv-text-primary">
                          {p.name}
                          {p.column ? (
                            <span className="block text-caption font-normal text-cv-text-tertiary">
                              + {n(p.column.w)} px button column from {n(p.column.y)} px down
                            </span>
                          ) : null}
                        </th>
                        {MARGIN_COLS.map((c) => (
                          <td key={c} className="px-4 py-3 text-right align-top font-mono tabular-nums text-cv-text-secondary">
                            {n(p.margins[c])}
                          </td>
                        ))}
                        <td className="px-4 py-3 text-right align-top font-mono tabular-nums text-cv-text-primary">
                          {n(s.w)} × {n(s.h)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-cv-accent-wash">
                    <th scope="row" className="px-4 py-3 align-top font-semibold text-cv-text-primary">
                      All three
                      <span className="block text-caption font-normal text-cv-text-tertiary">minus the corner below {n(COMBINED_NOTCH!.y)} px, right of {n(COMBINED_NOTCH!.x)} px</span>
                    </th>
                    {[S.y, FRAME.h - S.y - S.h, S.x, FRAME.w - S.x - S.w].map((v, i) => (
                      <td key={MARGIN_COLS[i]} className="px-4 py-3 text-right align-top font-mono tabular-nums text-cv-text-primary">
                        {n(v)}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right align-top font-mono font-semibold tabular-nums text-cv-accent">
                      {n(S.w)} × {n(S.h)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-caption text-cv-text-tertiary">Pixels from each edge. Checked {CHECKED}.</p>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="sources-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
          <Reveal>
            <h2 id="sources-heading" className={H2}>
              Why safe zone templates disagree
            </h2>
            <p className={LEAD}>
              Search for a TikTok safe zone and you&apos;ll find top margins anywhere from 131 to 240 px. Some are scaled from TikTok&apos;s file, some are measured by hand off a screenshot, and most
              don&apos;t say which. The numbers here come from what each company publishes itself, and the list says exactly what that is.
            </p>
          </Reveal>
          <div className="flex flex-col divide-y divide-cv-border border-y border-cv-border">
            {SAFE_PLATFORMS.map((p, i) => (
              <Reveal key={p.id} delay={i * 0.06}>
                <div className="flex flex-col gap-2 py-5">
                  <p className="text-title font-semibold text-cv-text-primary">{p.name}</p>
                  <p className="text-body text-cv-text-secondary">{p.published}</p>
                  <p className="text-body text-cv-text-secondary">{p.note}</p>
                  <a
                    href={p.source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-fit text-caption text-cv-text-tertiary underline decoration-cv-border-strong underline-offset-4 hover:text-cv-text-primary"
                  >
                    {p.source.label}
                  </a>
                </div>
              </Reveal>
            ))}
            <Reveal>
              <p className="py-5 text-body text-cv-text-secondary">
                All three are published for ads. Organic posts play in the same full-screen feed under the same buttons, so they&apos;re the best reference there is, with one caveat: your own
                caption can run longer than an ad&apos;s, which pushes the text at the bottom higher. If you write long captions, keep important things further up.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="editor-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="editor-heading" className={H2}>
              How to use a safe zone template in CapCut, Premiere or Resolve
            </h2>
            <p className={LEAD}>Download the template for one app or the combined one, then lay it over your edit. It works the same way in any editor that has tracks.</p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-4">
            {EDITOR_STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-3 bg-cv-bg-deep p-5 sm:p-6">
                <span className="font-mono text-body text-cv-text-tertiary">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-title font-semibold text-cv-text-primary">{s.title}</p>
                <p className="text-body text-cv-text-secondary">{s.body}</p>
              </li>
            ))}
          </ol>

          <Reveal className="mt-12 flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-deep p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="min-w-0 flex-1">
              <p className="text-title font-semibold text-cv-text-primary">The rest of the specs</p>
              <p className="mt-1 text-body text-cv-text-secondary">
                Size, length limits, export settings and what happens when a video is the wrong shape, for all three apps, with the 2026 changes.
              </p>
            </div>
            <Link href={GUIDE} className="inline-flex shrink-0 items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              Vertical video size guide
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="The numbers for each app, the one box that works on all three, and where captions belong." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Vertical videos, made for you."
            lead="Give CreatVid a topic and get a scripted, voiced 1080 × 1920 video with word-by-word captions in minutes. Schedule it straight to TikTok, Instagram, YouTube, Facebook or Threads, or download the MP4."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Or see how it works:{" "}
              <Link href="/faceless-videos" className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Faceless video generator
              </Link>
              {" · "}
              <Link href={CAPTIONS} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Caption generator
              </Link>
              {" · "}
              <Link href={toolPath("aspect-ratio-calculator")} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Aspect ratio calculator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
