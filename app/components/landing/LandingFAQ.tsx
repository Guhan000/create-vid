import { Reveal } from "./Reveal";
import { Plus } from "lucide-react";
import { CREATVID, andList } from "@/lib/content/competitors";
import { NARRATION_LANGUAGE_COUNT_LABEL } from "@/lib/video-script/language-display";

/** "YouTube, TikTok, Instagram, Facebook and Threads", from the one list of live platforms. */
const LIVE_PLATFORMS = andList(CREATVID.publishTo);

const faqs = [
  {
    q: "Do I need to film or record anything?",
    a: "No. You type a topic (or paste a script) and CreatVid handles the rest - it writes the scenes, generates the visuals, narrates in a lifelike voice, and adds word-level captions. There's no camera, microphone, or timeline anywhere in the flow.",
  },
  {
    q: "How do credits work?",
    a: "Every video costs credits based on the visual mode you pick - stock footage is the cheapest, moving images sit in the middle, and Animated AI Scenes cost the most. Voice, captions, background music and duration also add to the total. AI Clip is priced by the model, resolution and length you pick, and you always see the exact cost before you generate. If a video fails, its credits go back to your balance.",
  },
  {
    q: "What are AI Film and AI Clip?",
    a: "Two modes without a narrator. AI Film turns one idea into a multi-shot short film where the characters speak their own lines, with sound from the scene and optional captions. AI Clip makes a single clip with sound on the model you choose: Seedance 2.0, Kling 4.0, Wan 3, Grok Imagine or P-Video 2, from a prompt or your own photo.",
  },
  {
    q: "How long is the Video Generation duration?",
    a: "Generation is based on video type, quality and duration. Roughly, it takes 2-10 mins.",
  },
  {
    q: "What do the voices sound like?",
    a: "Narration is generated with ElevenLabs' most natural voice models. You can browse a library of voices with different tones, accents and pacing, and preview any of them before you render.",
  },
    {
    q: "Can I make videos in other languages?",
    a: `Yes - pick from ${NARRATION_LANGUAGE_COUNT_LABEL} narration languages, including Spanish, Hindi, Tamil, French, Japanese, Chinese, Arabic and Hebrew. The script is written in that language, the voiceover speaks it, and the captions are timed to it, right-to-left scripts included. Preview a voice in your language before you generate.`,
  },
  {
    q: "How to cancel my plan?",
    a: "You can cancel your subscription from Manage Subscription Button from billing page, Until paid plan term ends, you can still access your remaining credits",
  },
  {
    q: "Which platforms can I post to?",
    a: `CreatVid posts straight to ${LIVE_PLATFORMS}. Videos export in 9:16, 16:9 or 1:1, so you can also download the MP4 and upload it anywhere else.`,
  },
  {
    q: "Can I buy extra credits?",
    a: "Yes. Subscribers can top up from the billing page: $50 adds 4,000 credits, up to $500 at a time. Top-up credits never expire and stay usable even if you cancel your plan. Top-ups are non-refundable.",
  },
  {
    q: "Is Refund available?",
    a: "No, Refund is not available, Since It costs significant amount from our side to run the app and AI model",
  },
  {
    q: "Can CreatVid post for me?",
    a: `Yes. Connect your accounts once, put finished videos on the dashboard calendar and CreatVid publishes them at the time you pick. Auto-posting is live for every plan on ${LIVE_PLATFORMS}.`,
  },
  {
    q: "Who owns the videos I make?",
    a: "You do. Everything you generate on a paid plan can be used commercially - monetized channels, client work, and ads included. No watermark on any video.",
  },
] as const;

export function LandingFAQ(): React.ReactElement {
  return (
    <section
      id="faq"
      className="mx-auto max-w-[820px] scroll-mt-24 px-4 pb-20 pt-5 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="faq-heading"
    >
      <Reveal className="mb-5 text-center">
        <h2
          id="faq-heading"
          className="font-display text-[clamp(1.7rem,4vw,2.375rem)] font-bold tracking-tight text-cv-text-primary"
        >
          Questions, answered
        </h2>
      </Reveal>

      <div className="flex flex-col">
        {faqs.map((f) => (
          <details key={f.q} className="cv-details group border-b border-cv-border">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-[22px] text-left text-body-lg font-semibold text-cv-text-primary transition-colors hover:text-cv-accent [&::-webkit-details-marker]:hidden">
              {f.q}
              <Plus
                className="h-4 w-4 shrink-0 text-cv-text-tertiary transition-transform duration-200 group-open:rotate-45 group-open:text-cv-accent"
                aria-hidden
              />
            </summary>
            <p className="max-w-[680px] px-1 pb-[22px] text-body leading-relaxed text-cv-text-secondary">
              {f.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
