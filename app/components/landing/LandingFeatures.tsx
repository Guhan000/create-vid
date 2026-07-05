import { THUMB_GRADIENTS } from "./thumbnails";

const items = [
  {
    tag: "FACELESS",
    cap: "WHY THE OCEAN GLOWS",
    title: "Narrated shorts from a topic",
    desc: "Type a topic. We write a scene-by-scene script, match visuals, and narrate it in a real voice — no camera, no editing.",
    grad: THUMB_GRADIENTS[0],
  },
  {
    tag: "AVATAR",
    cap: "MEET YOUR PRESENTER",
    title: "Talking-head video, no filming",
    desc: "Pick a lifelike avatar and voice, paste your script, and get a presenter-led video in minutes.",
    grad: THUMB_GRADIENTS[7],
  },
  {
    tag: "PRODUCT VIDEO",
    cap: "LINK IN, AD OUT",
    title: "Turn a product link into an ad",
    desc: "Drop a URL. We pull the images, write the hook, and cut a scroll-stopping product spot.",
    grad: THUMB_GRADIENTS[3],
  },
  {
    tag: "AI CLIPS",
    cap: "ONE VIDEO, TEN CLIPS",
    title: "Long recording into viral clips",
    desc: "Upload a long video. We find the best moments, add captions, and reframe them vertical.",
    grad: THUMB_GRADIENTS[4],
  },
] as const;

export function LandingFeatures(): React.ReactElement {
  return (
    <section
      id="features"
      className="mx-auto max-w-[1180px] scroll-mt-24 px-4 py-20 sm:px-6 sm:py-24 lg:px-10"
      aria-labelledby="features-heading"
    >
      <div className="mb-12 text-center sm:mb-14">
        <p className="mb-3.5 font-mono text-[11px] font-medium tracking-[0.14em] text-cv-accent">
          ONE APP · FOUR WAYS TO MAKE VIDEO
        </p>
        <h2
          id="features-heading"
          className="mx-auto max-w-2xl font-display text-[clamp(1.9rem,4.5vw,2.6rem)] font-bold leading-tight tracking-tight text-cv-text-primary"
        >
          Whatever you&rsquo;re posting, there&rsquo;s a mode for it
        </h2>
      </div>

      <ul className="grid gap-5 sm:grid-cols-2">
        {items.map((f) => (
          <li
            key={f.tag}
            className="group flex flex-col overflow-hidden rounded-2xl border border-cv-border bg-cv-bg-elevated transition hover:border-cv-border-strong"
          >
            <div
              className="relative flex h-[172px] items-end p-[18px]"
              style={{ background: f.grad }}
            >
              <span className="absolute left-[18px] top-4 rounded-md border border-white/15 bg-black/40 px-2.5 py-[5px] font-mono text-[10px] font-semibold tracking-[0.12em] text-white">
                {f.tag}
              </span>
              <div className="max-w-[70%] font-[800] text-xl text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
                {f.cap}
              </div>
            </div>
            <div className="px-6 pb-7 pt-5">
              <h3 className="font-display text-[21px] font-semibold tracking-tight text-cv-text-primary">
                {f.title}
              </h3>
              <p className="mt-2.5 text-[14.5px] leading-normal text-cv-text-secondary">
                {f.desc}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
