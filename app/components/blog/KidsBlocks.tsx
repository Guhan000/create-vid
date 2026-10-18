import { Check, X } from "lucide-react";

// MDX blocks for the kids' story channel post. Registered in mdx-components.tsx.
// YouTube wording comes from its made for kids help pages and its kids &
// family quality principles (checked 2026-10-18).

/* ── 2026: what happened to AI kids' channels ────────────────────────── */

const EVENTS: { date: string; what: string; source: string }[] = [
  {
    date: "Feb 26, 2026",
    what: "A New York Times investigation looks at more than 1,000 AI-generated videos recommended to children and finds many of them bizarre and nonsensical: warped faces, extra limbs, garbled text.",
    source: "The New York Times",
  },
  {
    date: "Feb 27, 2026",
    what: "YouTube suspends five of the channels from the Partner Program, cutting off their ad money, and removes some videos for breaking child safety policies.",
    source: "Dexerto, citing YouTube",
  },
  {
    date: "Apr 1, 2026",
    what: "More than 200 groups and experts, organized by Fairplay, ask YouTube to label all AI content, keep it off YouTube Kids and stop AI videos being made for kids at all.",
    source: "Fortune",
  },
  {
    date: "Response",
    what: "YouTube says AI content in the YouTube Kids app is limited to \"a small set of high-quality channels\" and that AI labels for YouTube Kids are in development. It hasn't agreed to a ban.",
    source: "YouTube spokesperson, via Fortune",
  },
];

export function KidsTimeline(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="flex flex-col" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {EVENTS.map((e, i) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li key={e.date} className="relative grid grid-cols-[7.5rem_minmax(0,1fr)] gap-4 pb-6 last:pb-0 sm:grid-cols-[9rem_minmax(0,1fr)]" style={{ margin: 0 }}>
            {i < EVENTS.length - 1 ? <span className="absolute bottom-0 left-[calc(7.5rem+5px)] top-3 w-px bg-cv-border-strong sm:left-[calc(9rem+5px)]" aria-hidden /> : null}
            <span className="pt-0.5 font-mono text-caption font-semibold text-cv-text-tertiary">{e.date}</span>
            <span className="relative flex flex-col gap-1 pl-6">
              <span className="absolute left-0 top-1.5 size-[11px] rounded-full border-2 border-cv-accent bg-cv-bg-deep" aria-hidden />
              <span className="text-body text-cv-text-primary">{e.what}</span>
              <span className="text-caption text-cv-text-tertiary">{e.source}</span>
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">
        The AI kids&apos; content story so far. The rules for made for kids videos didn&apos;t change. How hard YouTube enforces them did.
      </figcaption>
    </figure>
  );
}

/* ── What the made for kids setting turns off ─────────────────────────── */

const OFF = [
  "Comments",
  "Personalized ads",
  "Notifications (the bell)",
  "Cards and end screens",
  "Playback in the miniplayer",
  "Save to playlist and Watch Later",
  "Channel memberships, Super Chat and the donate button",
  "Live chat",
  "Autoplay on the home page",
  "Merch shelf and ticketing",
  "Posts on the channel",
];

const ON = [
  "Ads that aren't personalized, from approved categories",
  "Views, watch time and Partner Program eligibility",
  "Search and recommendations, more often next to other kids' videos",
  "A chance to appear in the YouTube Kids app",
  "Both Shorts and long videos",
];

export function MadeForKidsSwitch(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-cv-border bg-cv-bg-surface p-5">
          <p className="font-mono text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Turned off</p>
          <ul className="mt-3 flex flex-col gap-2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {OFF.map((f) => (
              <li key={f} className="flex items-start gap-2.5 text-body text-cv-text-secondary" style={{ margin: 0, padding: 0 }}>
                <X className="mt-1 size-4 shrink-0 text-cv-danger" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-cv-border bg-cv-bg-surface p-5">
          <p className="font-mono text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Still works</p>
          <ul className="mt-3 flex flex-col gap-2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {ON.map((f) => (
              <li key={f} className="flex items-start gap-2.5 text-body text-cv-text-primary" style={{ margin: 0, padding: 0 }}>
                <Check className="mt-1 size-4 shrink-0 text-cv-success" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">What changes when a video or channel is set as made for kids, from YouTube&apos;s help pages. The setting applies to every viewer, not just children.</figcaption>
    </figure>
  );
}

/* ── A one-page channel bible ────────────────────────────────────────── */

const BIBLE: { label: string; value: string }[] = [
  { label: "Channel", value: "Moss & Friends: calm bedtime stories" },
  { label: "For", value: "Ages 3 to 6, watched with a parent on the TV" },
  { label: "World", value: "One overgrown garden, always at dusk" },
  { label: "Cast", value: "Moss the snail (curious, slow), Wren the moth (kind, a bit of a worrier), Old Toad (sleepy, knows everything)" },
  { label: "Every episode", value: "One small wish or worry, one gentle trip somewhere in the garden, home, asleep by the end" },
  { label: "Look and sound", value: "Claymotion · Lily - Warm Story US · Soft Horizon · captions on for read-along · 16:9 at 90s" },
  { label: "Never", value: "Villains, shouting, cliffhangers, real brands, characters from other shows" },
];

export function ChannelBible(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-elevated">
        <div className="border-b border-cv-border px-5 py-3 font-mono text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">Channel bible · one page</div>
        <dl className="divide-y divide-cv-border">
          {BIBLE.map((b) => (
            <div key={b.label} className="grid grid-cols-1 gap-1 px-5 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
              <dt className="text-caption font-semibold text-cv-text-tertiary sm:pt-0.5">{b.label}</dt>
              <dd className="text-body text-cv-text-primary" style={{ margin: 0 }}>
                {b.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">An example channel bible. Paste the cast, world and &ldquo;never&rdquo; lines into every brief, so the hundredth episode matches the first.</figcaption>
    </figure>
  );
}

/* ── YouTube's quality principles, as a pre-upload check ─────────────── */

const HIGH = [
  { name: "Looking after yourself and others", eg: "Kindness, friendship, brushing teeth" },
  { name: "Learning and curiosity", eg: "Hobbies, how things work, fun facts" },
  { name: "Creativity, play and imagination", eg: "Imaginary worlds, making up stories" },
  { name: "Life skills and experiences", eg: "First day at school, the dentist" },
  { name: "Shows them the world", eg: "Characters of different ages and backgrounds" },
];

const LOW = [
  { name: "Heavily promotional", eg: "Built around toys, food or brands" },
  { name: "Encourages negative behavior", eg: "Unsafe pranks, unkindness, unhealthy habits" },
  { name: "Deceptively educational", eg: "\"Learn colors\" that teaches them wrong" },
  { name: "Hard to follow", eg: "Jumbled story, no clear beginning, middle and end" },
  { name: "Sensational or misleading", eg: "Bizarre scenes, keyword-stuffed titles" },
  { name: "Strange use of children's characters", eg: "Famous characters in odd or risky situations" },
];

export function QualityCheck(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {[
          { title: "Boosted", items: HIGH, icon: <Check className="mt-1 size-4 shrink-0 text-cv-success" aria-hidden /> },
          { title: "Limited ads, or out of YPP", items: LOW, icon: <X className="mt-1 size-4 shrink-0 text-cv-danger" aria-hidden /> },
        ].map((col) => (
          <div key={col.title} className="rounded-lg border border-cv-border bg-cv-bg-surface p-5">
            <p className="font-mono text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">{col.title}</p>
            <ul className="mt-3 flex flex-col gap-3" style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {col.items.map((p) => (
                <li key={p.name} className="flex items-start gap-2.5" style={{ margin: 0, padding: 0 }}>
                  {col.icon}
                  <span className="flex flex-col">
                    <span className="text-body font-medium text-cv-text-primary">{p.name}</span>
                    <span className="text-caption text-cv-text-tertiary">{p.eg}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        YouTube&apos;s quality principles for kids and family content, shortened. High-quality videos are recommended more and help decide YouTube Kids and monetization; low-quality ones can get limited or no ads.
      </figcaption>
    </figure>
  );
}
