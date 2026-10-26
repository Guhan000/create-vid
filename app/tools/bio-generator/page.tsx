import { Breadcrumbs } from "../../components/content/Breadcrumbs";
import { ContentCTA, FaqList, HeroBackdrop } from "../../components/content/ContentSections";
import { ContentShell } from "../../components/content/ContentShell";
import { breadcrumbLd, faqLd, serialize } from "../../components/content/json-ld";
import { Reveal } from "../../components/landing/Reveal";
import { H2, LEAD } from "../../components/seo/section-head";
import { BioGenerator } from "../../components/tools/bios/BioGenerator";
import { postPath } from "@/lib/content/blog";
import { contentOgImage } from "@/lib/content/assets";
import { BIO_PLATFORMS, BIO_STYLES } from "@/lib/content/bios";
import { getTool, toolPath } from "@/lib/content/tools";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import { ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

const TOOL = getTool("bio-generator");
const PATH = toolPath(TOOL.slug);
const TITLE = "Bio Generator for Instagram & TikTok (Free)";
const DESCRIPTION =
  "Six Instagram or TikTok bios in one run, each previewed on a profile and counted against the app's limit: 150 or 80. Free, no sign-up, no made-up facts.";
const BIO_IDEAS = postPath("instagram-bio-ideas");
const TIKTOK_ALGORITHM = postPath("tiktok-algorithm");
const CAPTION_TOOL = toolPath("caption-generator");
const HASHTAG_TOOL = toolPath("hashtag-generator");
const IDEAS_TOOL = toolPath("video-ideas-generator");
const OG_IMAGE = contentOgImage("tool-bio-generator.jpg", "Bio generator for Instagram and TikTok - CreatVid");

const HOW = [
  {
    title: "Say what you post, not who you are",
    body: "\"Cheap weeknight meals for students\" gets bios a stranger understands. \"Foodie, dreamer, coffee addict\" gets bios that could sit on a million other profiles.",
  },
  {
    title: "Add the facts you want in it",
    body: "Only what you type in the facts box can appear: a city, how often you post, a real qualification. The generator never makes up credentials or numbers, so leave the box empty rather than hope.",
  },
  {
    title: "Preview it on the profile",
    body: "Tap Preview on any bio to see it under a name, laid out like the app's header, and check the counter. Instagram stops you at 150 characters and TikTok at 80.",
  },
];

const JOBS = [
  {
    title: "Say what the account is",
    body: "Most people who open your profile just watched one of your videos. The bio tells them whether the rest of the grid is more of that. If they can't tell in a glance, they go back to the feed.",
  },
  {
    title: "Get found in profile search",
    body: "Instagram says the text someone types into search is matched against usernames, bios, captions, hashtags and places, and its own tip is a bio with \"keywords about who you are and what your profile is about\". Your topic, in plain words, is that keyword.",
  },
  {
    title: "Give one next step",
    body: "A reason to follow, a link worth tapping or a way to book you. One is enough. A bio that asks for three things gets none of them.",
  },
];

const PLATFORM_SOURCES: Record<string, string> = {
  instagram: "Instagram's edit-profile limits; \"Breaking down how Instagram Search works\", Instagram, Aug 2021",
  tiktok: "TikTok's edit-profile limit; TikTok publishes no ranking detail for profile search",
};

const FIELDS = [
  {
    title: "Name",
    body: "On Instagram the name above your bio is searchable, separately from your username. \"Priya · Vegan recipes\" can be found by people who've never heard of Priya. Instagram lets you change it twice in 14 days, so settle on one.",
  },
  {
    title: "Username",
    body: "The handle people tag and type. Keep it close to the name people know you by. A topic word in the handle helps search too, but it's harder to change later than your name or bio.",
  },
  {
    title: "Category label",
    body: "Instagram professional accounts can show a label such as \"Digital creator\" or \"Bakery\" under the name. It takes no bio characters, so the bio doesn't need to repeat it. You can hide it in Edit profile.",
  },
  {
    title: "Links",
    body: "Instagram gives you up to five links in their own field, right under the bio, so you don't need to write \"link in bio\". On TikTok a clickable website link is only offered to some accounts; a web address typed into the bio stays plain text.",
  },
];

const MISTAKES = [
  {
    title: "A list of who you are",
    body: "\"Mum. Runner. Coffee lover.\" tells a stranger nothing about what you post. Keep one identity if it's the reason people watch (a nurse explaining health news), and drop the rest.",
  },
  {
    title: "\"Fancy font\" letters",
    body: "Bold or script letters from a font generator are different Unicode characters, not styled text. A search for \"baker\" won't match them, and many screen readers read them out letter by letter or skip them.",
  },
  {
    title: "Saying \"link in bio\" in the bio",
    body: "On Instagram your links sit right under the bio already. Use the words to say why someone should tap: \"Free packing list below\" earns more taps than \"link in bio\".",
  },
  {
    title: "A bio for the account you used to run",
    body: "If your videos moved from gym routines to meal prep, a bio still promising workouts turns away exactly the people your new videos bring in. Reread it whenever your content shifts.",
  },
];

const FAQS = [
  {
    q: "How many characters can an Instagram bio have?",
    a: "150, including spaces, line breaks and emoji. Your name, username, category label and up to five links sit in their own fields around the bio, so they don't use any of the 150. The counter in this tool is strict: it counts most emoji as two characters, so anything that fits here fits on Instagram.",
  },
  {
    q: "How long can a TikTok bio be?",
    a: "80 characters, about one sentence. That's why the TikTok bios this tool writes drop the extras first: a city or schedule only stays in if there's room after the topic. If you also post on Instagram, write the TikTok bio first and expand it, not the other way round.",
  },
  {
    q: "What should I put in my bio?",
    a: "What you post, who it's for or why it's worth following, and one next step if you have one. In that order of importance. A stranger should be able to finish the sentence \"this account is for people who…\" from your bio alone.",
  },
  {
    q: "Can I use the same bio on Instagram and TikTok?",
    a: "Only if it's under 80 characters. Most good Instagram bios aren't, so the tool writes each platform's set separately. Switch the platform and run it again with the same description to get both.",
  },
  {
    q: "Do keywords in a bio help people find me?",
    a: "On Instagram, yes: Instagram has said search matches what people type against bios, usernames and names, among other things. TikTok hasn't published how its search treats bios, so on TikTok put your topic word in your name as well. On both, write the keyword the way a person would say it, once. A row of keywords reads as spam to people before any algorithm.",
  },
  {
    q: "Is what I type saved?",
    a: "Your description and facts are sent to our server to write the bios and aren't stored with your name or account. We keep a short-lived counter for rate limiting that uses a scrambled version of your IP address, not the address itself.",
  },
];

export const metadata: Metadata = {
  title: `${TITLE} | ${SITE_NAME}`,
  description: DESCRIPTION,
  keywords: ["bio generator", "instagram bio generator", "tiktok bio generator", "ai bio generator", "social media bio generator"],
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

export default function BioGeneratorPage(): React.ReactElement {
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
            <span className="text-cv-accent">Bio</span> generator for Instagram and TikTok
          </h1>
          <p className="mt-5 max-w-[640px] text-lg leading-relaxed text-cv-text-secondary [text-wrap:pretty]">
            Say what you post and get six bios, one per style, each sized to the app: 150 characters on Instagram, 80 on TikTok. Preview any of them on a profile before you paste it in.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {["Six styles in one run", "Profile preview + strict counter", "Free, nothing to sign up for"].map((p) => (
              <li key={p} className="flex items-center gap-2 text-body text-cv-text-primary">
                <Check className="size-4 text-cv-success" strokeWidth={2.5} aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24" aria-label="Bio generator">
        <div className="cv-animate-fade-up mx-auto max-w-content" style={{ animationDelay: "0.1s" }}>
          <BioGenerator />
        </div>
      </section>

      {/* How to use: rows, like a checklist */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="how-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="how-heading" className={H2}>
              How to use it
            </h2>
            <p className={LEAD}>One line about your account in, six bios you can paste out.</p>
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

      {/* What a bio is for */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="jobs-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="jobs-heading" className={H2}>
              What a bio has to do in two seconds
            </h2>
            <p className={LEAD}>A profile visit usually comes right after one video. The bio is where that viewer decides whether to stay for the next one.</p>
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
            {BIO_PLATFORMS.map((p) => (
              <div key={p.id} className="flex flex-col gap-4 bg-cv-bg-deep p-6 sm:p-7">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-title font-semibold text-cv-text-primary">{p.name}</p>
                  <p className="font-display text-3xl font-bold tracking-tight text-cv-accent">{p.limit}</p>
                </div>
                <dl className="flex flex-col gap-3 text-body">
                  <div>
                    <dt className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">Bio</dt>
                    <dd className="mt-1 text-cv-text-secondary">{p.rule}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-caption uppercase tracking-wide text-cv-text-tertiary">Links</dt>
                    <dd className="mt-1 text-cv-text-primary">{p.links}</dd>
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
              Six bio styles, and when each one fits
            </h2>
            <p className={LEAD}>Every run writes one of each. Pick by what your profile needs most: to be found, to be understood, or to be remembered.</p>
          </Reveal>
          <ol className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2 lg:grid-cols-3">
            {BIO_STYLES.map((s, i) => (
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
            <p className="text-title font-semibold text-cv-text-primary">Want to see the styles on real kinds of accounts?</p>
            <p className="mt-2 max-w-[720px] text-body text-cv-text-secondary">
              Our Instagram bio guide has 50 written examples across ten account types, from recipe pages to local businesses, with five before-and-after rewrites.
            </p>
            <Link href={BIO_IDEAS} className="mt-4 inline-flex items-center gap-1.5 text-body font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              50 Instagram bio ideas by account type
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* The fields around the bio */}
      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="fields-heading">
        <div className="mx-auto max-w-content">
          <Reveal className="max-w-[680px]">
            <h2 id="fields-heading" className={H2}>
              The fields around your bio
            </h2>
            <p className={LEAD}>The bio is one field of several. Use the others well and the bio has less to carry.</p>
          </Reveal>
          <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-cv-border bg-cv-border sm:grid-cols-2">
            {FIELDS.map((f) => (
              <div key={f.title} className="flex flex-col gap-2 bg-cv-bg-deep p-6">
                <p className="text-title font-semibold text-cv-text-primary">{f.title}</p>
                <p className="text-body text-cv-text-secondary">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mistakes */}
      <section className="border-y border-cv-border bg-cv-bg-surface px-4 py-16 sm:px-6 lg:px-10 lg:py-24" aria-labelledby="mistakes-heading">
        <div className="mx-auto grid max-w-content grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
          <Reveal>
            <h2 id="mistakes-heading" className={H2}>
              Bio mistakes that cost you follows
            </h2>
            <p className={LEAD}>
              The generator avoids these by design. A good bio only converts the people who reach your profile, though. Getting them there is the feed&apos;s job.
            </p>
            <Link href={TIKTOK_ALGORITHM} className="mt-6 inline-flex items-center gap-1.5 text-body-lg font-semibold text-cv-text-primary underline-offset-4 hover:underline">
              How the TikTok algorithm decides who sees a video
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

      <section className="px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="mx-auto max-w-content">
          <FaqList faqs={FAQS} lead="Limits, keywords, links and using one bio on two apps." />
        </div>
      </section>

      <div className="px-4 pb-16 sm:px-6 lg:px-10 lg:pb-28">
        <div className="mx-auto max-w-content">
          <ContentCTA
            title="Your bio says what you post. Now post it."
            lead="Paste a topic. CreatVid writes the script, records the voice, builds a visual for every line and adds on-screen captions timed to each word."
            href="/dashboard/create/faceless"
          >
            <p className="mt-6 text-label text-cv-text-tertiary">
              Next for your profile:{" "}
              <Link href={IDEAS_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Video ideas generator
              </Link>
              {" · "}
              <Link href={CAPTION_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Caption generator
              </Link>
              {" · "}
              <Link href={HASHTAG_TOOL} className="text-cv-text-secondary underline-offset-4 hover:text-cv-text-primary hover:underline">
                Hashtag generator
              </Link>
            </p>
          </ContentCTA>
        </div>
      </div>
    </ContentShell>
  );
}
