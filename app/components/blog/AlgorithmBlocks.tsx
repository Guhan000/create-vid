// MDX blocks for the YouTube Shorts algorithm post. Registered in mdx-components.tsx.

/* ── How one Short gets distributed ──────────────────────────────────── */

const STAGES: { n: string; name: string; what: string; sees: string; metric: string }[] = [
  {
    n: "01",
    name: "Seed",
    what: "The Short is shown in the feed to a small group of viewers whose history suggests they might like it.",
    sees: "Who it was shown to, and what they've watched before",
    metric: "Traffic source: Shorts feed",
  },
  {
    n: "02",
    name: "Stay or swipe",
    what: "Each viewer decides in the first second or two. Swiping on is a clear no.",
    sees: "Whether people kept watching past the opening seconds",
    metric: "Stayed to watch vs swiped away",
  },
  {
    n: "03",
    name: "Watch and react",
    what: "The ones who stayed either finish, replay, like, share, comment and subscribe, or drift off halfway.",
    sees: "How much of it they watched, and what they did after",
    metric: "Average % viewed, retention graph, likes, shares",
  },
  {
    n: "04",
    name: "Widen or stall",
    what: "If that group responded well for viewers like them, the Short is shown to more people like them, and the loop repeats.",
    sees: "Whether the response holds as the audience gets wider",
    metric: "Views over time: a second or third rise",
  },
];

export function ShortsFunnel(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {STAGES.map((s) => (
          // inline reset: .cv-prose li padding would otherwise win over utilities
          <li key={s.n} className="grid grid-cols-1 gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:grid-cols-[9rem_minmax(0,1fr)]" style={{ margin: 0 }}>
            <span className="flex items-baseline gap-3 sm:flex-col sm:gap-1">
              <span className="font-mono text-label font-semibold text-cv-accent">{s.n}</span>
              <span className="font-display text-xl font-bold tracking-tight text-cv-text-primary">{s.name}</span>
            </span>
            <span className="flex flex-col gap-2">
              <span className="text-body text-cv-text-primary">{s.what}</span>
              <span className="text-body text-cv-text-secondary">
                <span className="mr-2 font-mono text-caption font-semibold uppercase tracking-[0.06em] text-cv-text-tertiary">YouTube sees</span>
                {s.sees}
              </span>
              <span className="border-t border-cv-border pt-2 text-caption text-cv-text-tertiary">In Studio: {s.metric}</span>
            </span>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">
        The test-and-widen loop most creators describe, matched to the Studio metric that shows each stage. YouTube hasn&apos;t published the thresholds between stages, and it doesn&apos;t have a fixed number of rounds.
      </figcaption>
    </figure>
  );
}

/* ── What changed, dated ─────────────────────────────────────────────── */

const CHANGES: { date: string; what: string; means: string; source: string; href: string }[] = [
  {
    date: "Mar 31, 2025",
    what: "Shorts views count every time a Short starts to play or replay, with no minimum watch time. The old count is kept as \"engaged views\".",
    means: "Your view count went up; your earnings didn't. Compare old and new Shorts by engaged views.",
    source: "YouTube Help",
    href: "https://support.google.com/youtube/answer/10059070",
  },
  {
    date: "Jul 15, 2025",
    what: "The \"repetitious content\" monetization rule is renamed \"inauthentic content\".",
    means: "Mass-produced, near-identical videos can lose monetization. Faceless and AI-assisted videos with original scripts aren't the target.",
    source: "YouTube Help",
    href: "https://support.google.com/youtube/answer/1311392",
  },
  {
    date: "Jun 25, 2026",
    what: "The dislike button is removed from the Shorts player and the like becomes a heart. \"Not interested\" now asks viewers for a reason.",
    means: "Negative feedback on Shorts comes through \"Not interested\" and \"Don't recommend this channel\" instead of dislikes.",
    source: "Press reports",
    href: "https://ppc.land/youtube-shorts-removes-dislike-button-adds-heart-icon-and-2x-speed/",
  },
  {
    date: "Jul 16, 2026",
    what: "The monetization policy spells out three kinds of content that can't earn, including template-based videos and AI personas on sensitive topics.",
    means: "A rule about earning, not ranking, but it names the same low-effort videos the October change goes after.",
    source: "TechCrunch",
    href: "https://techcrunch.com/2026/07/20/youtube-clarifies-policies-around-ai-slop-and-upsetting-videos/",
  },
  {
    date: "Aug 24, 2026",
    what: "Public views count from the first frame on every format, not only Shorts. Engaged views still decide monetization.",
    means: "YouTube says there's \"no change to recommendations\". It's a counting change, not a ranking one.",
    source: "YouTube blog",
    href: "https://blog.youtube/inside-youtube/engaged-views-youtube-explained/",
  },
  {
    date: "Oct 1, 2026",
    what: "Shorts recommendations favor original content. Channels that mainly re-upload or aggregate other creators' videos will likely get less distribution in the Shorts feed.",
    means: "The biggest ranking change of the year for clip, compilation and repost channels. Details below.",
    source: "YouTube Community",
    href: "https://support.google.com/youtube/thread/470890423",
  },
  {
    date: "Feb 1, 2027",
    what: "To keep earning from Shorts, a channel needs 10 million qualified Shorts views in 90 days. New applicants need 20 million (or 8,000 watch hours).",
    means: "Reach is now directly tied to whether Shorts pay at all, not only to how much.",
    source: "YouTube blog",
    href: "https://blog.youtube/news-and-events/youtube-partner-program-updates-2027-new-opportunities-earn/",
  },
];

export function AlgoTimeline(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <ol className="flex flex-col border-l border-cv-border-strong" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {CHANGES.map((c) => (
          <li key={c.date} className="relative pb-6 pl-6 last:pb-0" style={{ margin: 0 }}>
            <span className="absolute -left-[5px] top-1.5 size-2.5 rounded-full bg-cv-accent" aria-hidden />
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-label font-semibold text-cv-text-primary">{c.date}</span>
              <a href={c.href} target="_blank" rel="noopener noreferrer" className="text-caption text-cv-text-tertiary underline-offset-4 hover:underline">
                {c.source}
              </a>
            </div>
            <p className="mt-2 text-body text-cv-text-primary">{c.what}</p>
            <p className="mt-1 text-body text-cv-text-secondary">{c.means}</p>
          </li>
        ))}
      </ol>
      <figcaption className="text-caption text-cv-text-tertiary">
        Every change to how Shorts are counted, ranked or paid since March 2025, with its source. Checked October 17, 2026.
      </figcaption>
    </figure>
  );
}

/* ── Reading your own numbers ────────────────────────────────────────── */

const DIAGNOSES: { pattern: string; likely: string; fix: string }[] = [
  {
    pattern: "Most viewers swipe away",
    likely: "The first frame and first line don't promise anything.",
    fix: "Open on the most surprising thing in the video. Put the hook on screen as text in frame one.",
  },
  {
    pattern: "They stay, then the retention line slides from 5 seconds on",
    likely: "The hook promised something the middle takes too long to deliver.",
    fix: "Cut the setup. Pay off part of the hook by the halfway mark.",
  },
  {
    pattern: "Good retention, but views stop after the first few hundred",
    likely: "The test audience liked it, but it's a narrow topic or it gives nobody a reason to share.",
    fix: "Try the same idea for a wider audience, or end on a line people want to send to someone.",
  },
  {
    pattern: "Views took off weeks after posting",
    likely: "Common. Shorts often find a new audience long after upload.",
    fix: "Don't delete slow Shorts. Make a follow-up to the one that woke up.",
  },
  {
    pattern: "Reach fell across the whole channel in October 2026",
    likely: "If most of your uploads are clips or reposts of other creators' videos, the original content change.",
    fix: "Shift the channel to videos where the script, voice or story is yours.",
  },
];

export function ShortsDiagnosis(): React.ReactElement {
  return (
    <figure className="flex flex-col gap-3">
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table>
          <thead>
            <tr>
              <th>What you see in Studio</th>
              <th>The likely reason</th>
              <th>What to change</th>
            </tr>
          </thead>
          <tbody>
            {DIAGNOSES.map((d) => (
              <tr key={d.pattern}>
                <td className="font-semibold text-cv-text-primary">{d.pattern}</td>
                <td>{d.likely}</td>
                <td>{d.fix}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="text-caption text-cv-text-tertiary">
        Patterns to compare against your own Shorts, not official YouTube rules. Judge a Short against your channel&apos;s other Shorts, never against benchmarks from someone else&apos;s.
      </figcaption>
    </figure>
  );
}
