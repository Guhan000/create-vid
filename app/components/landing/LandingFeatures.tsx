import { LoginButton } from "../LoginButton";
import { Reveal } from "./Reveal";
import { SpotlightLayer } from "./SpotlightLayer";
import { HoverVideo } from "./HoverVideo";
import { AI_SAMPLES, SAMPLES, type Sample } from "./landing-samples";
import { ArrowRight, Check } from "lucide-react";
import { NARRATION_LANGUAGE_COUNT_LABEL } from "@/lib/video-script/language-display";

function FormatBadges({ formats }: { formats: string[] }): React.ReactElement {
  return (
    <div className="flex items-center gap-1.5" aria-label={`Export formats: ${formats.join(", ")}`}>
      {formats.map((f) => (
        <span
          key={f}
          className="rounded-xs border border-cv-border bg-cv-bg-deep px-1.5 py-0.5 font-mono text-caption font-medium text-cv-text-secondary"
        >
          {f}
        </span>
      ))}
    </div>
  );
}

function CreateLink({ label }: { label: string }): React.ReactElement {
  return (
    <LoginButton className="cv-hit relative h-auto w-auto gap-1 whitespace-nowrap rounded-none border-0 bg-transparent p-0 text-label font-semibold text-cv-accent hover:bg-transparent hover:brightness-110 md:w-auto dark:border-0 dark:hover:bg-transparent">
      {label}
      <ArrowRight
        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
        aria-hidden
      />
    </LoginButton>
  );
}

const cardShell =
  "group relative flex flex-col overflow-hidden rounded-lg border border-cv-border bg-cv-bg-elevated transition duration-slow ease-cv hover:-translate-y-1 hover:border-cv-border-strong hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0";

function ModePhone({
  sample,
  tag,
  className,
}: {
  sample: Sample;
  tag: string;
  className?: string;
}): React.ReactElement {
  return (
    <HoverVideo
      sample={sample}
      className={`aspect-[9/16] rounded-lg border border-white/12 shadow-md ${className ?? "w-[150px]"}`}
    >
      <span className="pointer-events-none absolute left-2.5 top-2.5 z-1 rounded-xs border border-white/15 bg-black/55 px-1.5 py-0.5 font-mono text-caption font-semibold text-white">
        {tag}
      </span>
    </HoverVideo>
  );
}

type SmallMode = {
  title: string;
  body: string;
  sample: Sample;
  tag: string;
  formats: string[];
  delay: number;
};

const smallModes: SmallMode[] = [
  {
    title: "Stock footage",
    body: "Real b-roll matched to every line of the script - the fastest, cheapest faceless look.",
    sample: SAMPLES.stock,
    tag: "Stock",
    formats: ["9:16", "16:9"],
    delay: 0,
  },
  {
    title: "3D character",
    body: "Talking 3D animals, mascots and objects with expressive delivery, framed for the feed.",
    sample: SAMPLES.talking2,
    tag: "Character",
    formats: ["9:16", "1:1"],
    delay: 0.06,
  },
  {
    title: "Gameplay",
    body: "Story on top, portrait gameplay underneath - the retention format.",
    sample: SAMPLES.gameplay,
    tag: "Gameplay",
    formats: ["9:16"],
    delay: 0.12,
  },
];

/** The two no-voiceover modes: the video model makes the dialogue and sound. */
const aiModes: SmallMode[] = [
  {
    title: "AI Film",
    body: "Describe a scene and get a multi-shot short film: the characters speak their own lines, with sound from the scene.",
    sample: AI_SAMPLES.film,
    tag: "AI Film",
    formats: ["9:16", "16:9", "1:1"],
    delay: 0,
  },
  {
    title: "AI Clip",
    body: "One clip with sound from Seedance, Kling, Wan, Grok or P-Video. Prompt it, or animate your own photo.",
    sample: AI_SAMPLES.clip,
    tag: "AI Clip",
    formats: ["9:16", "16:9", "1:1"],
    delay: 0.06,
  },
];

function ModeCardBody({
  title,
  body,
  formats,
}: {
  title: string;
  body: string;
  formats: string[];
}): React.ReactElement {
  return (
    <>
      <h3 className="font-display text-lg font-bold tracking-tight text-cv-text-primary">{title}</h3>
      <p className="mt-1.5 text-label leading-normal text-cv-text-secondary">{body}</p>
      <div className="mt-auto flex items-center justify-between pt-3.5">
        <CreateLink label="Create" />
        <FormatBadges formats={formats} />
      </div>
    </>
  );
}

/* ── Section ─────────────────────────────────────────────────────────── */

export function LandingFeatures(): React.ReactElement {
  return (
    <section
      id="features"
      className="mx-auto max-w-page scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="features-heading"
    >
      <Reveal className="mb-12 text-center sm:mb-13">
        <h2
          id="features-heading"
          className="mx-auto mb-3.5 max-w-2xl font-display text-[clamp(1.9rem,4.5vw,2.65rem)] font-bold leading-[1.1] tracking-tight text-cv-text-primary [text-wrap:balance]"
        >
          Whatever you&rsquo;re posting, there&rsquo;s a mode for it
        </h2>
        <p className="mx-auto max-w-[620px] text-base text-cv-text-secondary">
          Seven ways to make video, one app. Hover or tap any sample to watch a
          real render - every mode exports ready to post.
        </p>
      </Reveal>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {/* Faceless - flagship */}
        <Reveal className={`${cardShell} sm:col-span-2 lg:col-span-4`}>
          <SpotlightLayer />
          <div className="flex h-full flex-col gap-7 p-6 sm:p-8 md:flex-row md:items-center">
            <div className="flex-1">
              <h3 className="font-display text-2xl font-bold tracking-tight text-cv-text-primary">
                Faceless video
              </h3>
              <p className="mt-2 max-w-[46ch] text-body leading-relaxed text-cv-text-secondary">
                Narrated shorts from a one-line brief. The pipeline writes the
                script, records the voice, times the captions and scores the
                music - in {NARRATION_LANGUAGE_COUNT_LABEL} languages, no camera required.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {["Script", "Voice", "Captions", "Music"].map((s) => (
                  <li
                    key={s}
                    className="flex items-center gap-1.5 rounded-full border border-cv-border bg-cv-bg-deep px-2.5 py-1 text-xs font-semibold text-cv-text-primary"
                  >
                    <Check className="h-3 w-3 text-cv-accent" aria-hidden />
                    {s}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
                <CreateLink label="Create a faceless video" />
                <FormatBadges formats={["9:16", "1:1", "16:9"]} />
              </div>
            </div>
            <div className="flex justify-center gap-3 md:shrink-0">
              <ModePhone sample={SAMPLES.facelessAi2} tag="AI Scenes" className="w-[140px] sm:w-[150px]" />
              <ModePhone sample={SAMPLES.facelessAi} tag="AI Scenes" className="mt-8 w-[140px] sm:w-[150px]" />
            </div>
          </div>
        </Reveal>

        {/* UGC (generator family "avatar") */}
        <Reveal delay={0.08} className={`${cardShell} lg:col-span-2`}>
          <SpotlightLayer />
          <div className="flex h-full flex-col p-6">
            <div className="flex justify-center pb-5">
              <ModePhone sample={SAMPLES.avatar} tag="UGC" />
            </div>
            <ModeCardBody
              title="UGC"
              body="An AI creator talks to camera: UGC ads, explainers and direct-response."
              formats={["9:16"]}
            />
          </div>
        </Reveal>

        {smallModes.map((m) => (
          <Reveal key={m.title} delay={m.delay} className={`${cardShell} lg:col-span-2`}>
            <SpotlightLayer />
            <div className="flex h-full flex-col p-6">
              <div className="flex justify-center pb-5">
                <ModePhone sample={m.sample} tag={m.tag} />
              </div>
              <ModeCardBody title={m.title} body={m.body} formats={m.formats} />
            </div>
          </Reveal>
        ))}

        {aiModes.map((m) => (
          <Reveal key={m.title} delay={m.delay} className={`${cardShell} lg:col-span-3`}>
            <SpotlightLayer />
            <div className="flex h-full flex-col p-6">
              <div className="flex justify-center pb-5">
                <ModePhone sample={m.sample} tag={m.tag} />
              </div>
              <ModeCardBody title={m.title} body={m.body} formats={m.formats} />
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
