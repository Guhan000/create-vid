import { Breadcrumbs } from "../components/content/Breadcrumbs";
import { HeroBackdrop } from "../components/content/ContentSections";
import { ContentShell } from "../components/content/ContentShell";
import { breadcrumbLd, serialize } from "../components/content/json-ld";
import { HoverVideo } from "../components/landing/HoverVideo";
import { AI_SAMPLES, SAMPLES, type Sample } from "../components/landing/landing-samples";
import { Reveal } from "../components/landing/Reveal";
import { Badge } from "../components/ui/Badge";
import { LIVE_AUDIENCES, audiencePath } from "@/lib/content/audiences";
import { LIVE_NICHES, NICHES, nichePath } from "@/lib/content/niches";
import { AI_FILM_COST, COST_60, n } from "@/lib/content/video-costs";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TITLE = "AI Video Generators for Every Format and Niche";
const DESCRIPTION =
  "Pick a format (faceless, UGC, 3D character, gameplay) or a niche like horror stories, and generate ready-to-post Shorts, TikToks and Reels with AI.";

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  alternates: { canonical: "/videos" },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", url: "/videos", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE.url] },
};

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Videos", path: "/videos" },
];

/** The four product formats, each with a real sample render. */
const FORMATS: { label: string; href: string; body: string; sample: Sample }[] = [
  { label: "Faceless videos", href: "/faceless-videos", body: "Script, voice, AI or stock visuals and captions from one idea.", sample: SAMPLES.facelessAi },
  { label: "UGC videos", href: "/ugc-videos", body: "An AI creator reads your script to camera, lip-synced.", sample: SAMPLES.avatar },
  { label: "3D character videos", href: "/3d-character-videos", body: "Any animal, object or mascot as a talking 3D character.", sample: SAMPLES.talking },
  { label: "Gameplay videos", href: "/gameplay-videos", body: "Narrated stories over Minecraft, Subway Surfer and more.", sample: SAMPLES.gameplay },
  { label: "AI Film", href: "/ai-film", body: "Multi-shot short films where characters speak, with their own sound.", sample: AI_SAMPLES.film },
  { label: "AI Clip", href: "/ai-clip", body: "One clip from Seedance, Kling, Wan, Grok or P-Video, with sound.", sample: AI_SAMPLES.clip },
];

/** Which format fits which channel. Costs: one 60-second video with voice, music and captions. */
const FIT: { label: string; bestFor: string; onScreen: string; cost: string }[] = [
  { label: "Faceless", bestFor: "Explainers, history, money, stories", onScreen: "Narration over stock clips, moving AI images or Animated AI Scenes", cost: `${n(COST_60.stock)}-${n(COST_60.fullAiUltra)}` },
  { label: "Gameplay", bestFor: "Reddit-style stories, confessions, facts", onScreen: "Narration and captions over licensed gameplay", cost: n(COST_60.gameplay) },
  { label: "UGC", bestFor: "UGC ads, product explainers, updates", onScreen: "A realistic AI creator speaking to camera", cost: `${n(COST_60.avatarHigh)}-${n(COST_60.avatarUltra)}` },
  { label: "3D character", bestFor: "Comedy, mascots, kids' education", onScreen: "A 3D animal, object or character speaking", cost: `${n(COST_60.characterHigh)}-${n(COST_60.characterUltra)}` },
  { label: "AI Film", bestFor: "Skits, recurring characters, story series", onScreen: "Several AI shots with dialogue and sound, no narrator", cost: `${n(AI_FILM_COST.high60)}-${n(AI_FILM_COST.ultra60)}` },
];

export default function VideosPage(): React.ReactElement {
  const upcoming = NICHES.filter((n) => n.status !== "live");
  const jsonLd = serialize([
    {
      "@type": "CollectionPage",
      "@id": `${SITE_URL}/videos`,
      name: TITLE,
      description: DESCRIPTION,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: [
          ...FORMATS.map((f) => ({ name: f.label, path: f.href })),
          ...LIVE_AUDIENCES.map((a) => ({ name: a.hero.title, path: audiencePath(a.slug) })),
          ...LIVE_NICHES.map((n) => ({ name: n.hero.title, path: nichePath(n.slug) })),
        ].map(
          (item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, url: `${SITE_URL}${item.path}` }),
        ),
      },
    },
    breadcrumbLd(CRUMBS),
  ]);

  return (
    <ContentShell jsonLd={jsonLd}>
      <section className="relative overflow-hidden px-4 pb-12 pt-8 sm:px-6 lg:px-10 lg:pb-16 lg:pt-12" aria-labelledby="gen-heading">
        <HeroBackdrop />
        <div className="cv-animate-fade-up relative mx-auto max-w-content">
          <Breadcrumbs crumbs={CRUMBS} className="mb-6" />
          <h1
            id="gen-heading"
            className="max-w-[18ch] font-display text-[clamp(2.5rem,4vw+1rem,4.5rem)] font-bold leading-[1.04] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            AI video generators for every <span className="text-cv-accent">format</span>
          </h1>
          <p className="mt-5 max-w-[600px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Start from a format, or from a niche with the hooks, script and settings already worked out. Every video comes out ready for TikTok, Shorts and Reels.
          </p>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-labelledby="formats-heading">
        <div className="mx-auto max-w-content">
          <h2 id="formats-heading" className="text-section font-semibold text-cv-text-primary">
            By format
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
            {FORMATS.map((f, i) => (
              <li key={f.href}>
                <Reveal delay={i * 0.06} className="h-full">
                  {/* whole card is the link, so hovering the clip still plays it */}
                  <Link
                    href={f.href}
                    className="group flex h-full flex-col overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface transition-colors duration-slow ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                  >
                    <HoverVideo sample={f.sample} showControl={false} className="aspect-[9/16] w-full" />
                    <div className="flex flex-1 flex-col p-4 sm:p-5">
                      <h3 className="text-title font-semibold text-cv-text-primary">{f.label}</h3>
                      <p className="mt-1 hidden text-body text-cv-text-secondary sm:block">{f.body}</p>
                      <span className="mt-auto inline-flex items-center gap-1 pt-4 text-label font-medium text-cv-text-secondary transition-colors group-hover:text-cv-text-primary">
                        Open
                        <ArrowUpRight className="size-4" aria-hidden />
                      </span>
                    </div>
                  </Link>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {LIVE_AUDIENCES.length > 0 ? (
        <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-labelledby="platforms-heading">
          <div className="mx-auto max-w-content">
            <h2 id="platforms-heading" className="text-section font-semibold text-cv-text-primary">
              By platform
            </h2>
            <p className="mt-2 max-w-[560px] text-body text-cv-text-secondary">
              The settings, rules and posting steps for each app, with real renders.
            </p>
            <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {LIVE_AUDIENCES.map((a) => (
                <li key={a.slug}>
                  <Link
                    href={audiencePath(a.slug)}
                    className="group flex h-full flex-col rounded-lg border border-cv-border bg-cv-bg-surface p-6 transition-colors duration-slow ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                  >
                    <span className="text-title font-semibold text-cv-text-primary">{a.hero.title}</span>
                    <span className="mt-2 text-body text-cv-text-secondary">{a.summary}</span>
                    <span className="mt-auto inline-flex items-center gap-1 pt-5 text-label font-medium text-cv-text-secondary transition-colors group-hover:text-cv-text-primary">
                      Open
                      <ArrowUpRight className="size-4" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-labelledby="fit-heading">
        <div className="mx-auto max-w-content">
          <h2 id="fit-heading" className="text-section font-semibold text-cv-text-primary">
            Which format fits your channel
          </h2>
          <p className="mt-2 max-w-[560px] text-body text-cv-text-secondary">
            Pick by what your viewers need to see. Costs are credits for one 60-second video with captions (plus voice and music, except AI Film, whose sound comes from the shots).
          </p>
          <div className="mt-6 cv-scroll-fade-x rounded-lg border border-cv-border">
            <table className="w-full min-w-[640px] text-left text-body">
              <thead className="bg-cv-bg-surface text-caption uppercase tracking-[0.06em] text-cv-text-tertiary">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Format</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Best for</th>
                  <th scope="col" className="px-4 py-3 font-semibold">On screen</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Credits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cv-border bg-cv-bg-deep">
                {FIT.map((r) => (
                  <tr key={r.label}>
                    <th scope="row" className="px-4 py-3 font-semibold text-cv-text-primary">{r.label}</th>
                    <td className="px-4 py-3 text-cv-text-secondary">{r.bestFor}</td>
                    <td className="px-4 py-3 text-cv-text-secondary">{r.onScreen}</td>
                    <td className="px-4 py-3 text-right font-mono text-cv-text-primary">{r.cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="border-t border-cv-border px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="niches-heading">
        <div className="mx-auto max-w-content">
          <h2 id="niches-heading" className="text-section font-semibold text-cv-text-primary">
            By niche
          </h2>
          <p className="mt-2 max-w-[560px] text-body text-cv-text-secondary">
            Niche generators come with tested hooks, an example script and the settings that work for that kind of story.
          </p>
          {LIVE_NICHES.length > 0 ? (
            <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {LIVE_NICHES.map((n) => (
                <li key={n.slug}>
                  <Link
                    href={nichePath(n.slug)}
                    className="group flex h-full flex-col rounded-lg border border-cv-border bg-cv-bg-surface p-6 transition-colors duration-slow ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                  >
                    <span className="text-title font-semibold text-cv-text-primary">{n.hero.title}</span>
                    <span className="mt-2 text-body text-cv-text-secondary">{n.summary}</span>
                    <span className="mt-auto inline-flex items-center gap-1 pt-5 text-label font-medium text-cv-text-secondary transition-colors group-hover:text-cv-text-primary">
                      Open
                      <ArrowUpRight className="size-4" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {upcoming.length > 0 ? (
            <ul className="mt-6 divide-y divide-cv-border overflow-hidden rounded-lg border border-cv-border bg-cv-bg-surface">
              {upcoming.map((n) => (
                <li key={n.slug} className="flex flex-col gap-1 p-5 sm:flex-row sm:items-center sm:gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-title font-semibold text-cv-text-primary">{n.hero.title}</span>
                    <Badge tone="idle" dot={false}>
                      Soon
                    </Badge>
                  </div>
                  <span className="text-body text-cv-text-secondary sm:ml-auto sm:text-right">{n.summary}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>
    </ContentShell>
  );
}
