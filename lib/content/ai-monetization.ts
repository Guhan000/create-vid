// YouTube's monetization rules as they apply to AI-made videos, for the post
// "Does YouTube monetize AI videos?" and its cover. Quotes are verbatim from
// YouTube's channel monetization policies page; re-read it when updating
// POLICY_CHECKED and bump the post's updatedAt.

export const POLICY_CHECKED = "2026-10-11";

export const POLICY_SOURCES = {
  monetization: {
    label: "YouTube Help: YouTube channel monetization policies",
    href: "https://support.google.com/youtube/answer/1311392?hl=en",
  },
  disclosure: {
    label: "YouTube Help: Disclosing use of altered or synthetic content",
    href: "https://support.google.com/youtube/answer/14328491?hl=en",
  },
  ypp: {
    label: "YouTube Help: YouTube Partner Program overview & eligibility",
    href: "https://support.google.com/youtube/answer/72851?hl=en",
  },
  july2026: {
    label: "TechCrunch: YouTube clarifies policies around AI slop and upsetting videos (Jul 20, 2026)",
    href: "https://techcrunch.com/2026/07/20/youtube-clarifies-policies-around-ai-slop-and-upsetting-videos/",
  },
} as const;

export type PolicySection = {
  id: string;
  /** The heading on YouTube's page. */
  name: string;
  /** One line in plain words. */
  plain: string;
  /** Verbatim from the "not allowed" examples. */
  quote: string;
  /** What it means for a channel that uses AI. */
  forAi: string;
};

export const POLICY_SECTIONS: PolicySection[] = [
  {
    id: "repetitive",
    name: "Generic or repetitive content",
    plain: "Videos that feel interchangeable, as if one template made them all.",
    quote: "AI-generated content made with generic or unoriginal templates giving the impression of mass production without adding the creator's original, authentic insights or perspective",
    forAi: "The rule that catches most AI channels. Same structure, same visuals, a new keyword each day.",
  },
  {
    id: "reused",
    name: "Reused content",
    plain: "Other people's material with nothing meaningful added.",
    quote: "Content that exclusively features readings of other materials you did not originally create, like text from websites or news feeds",
    forAi: "An AI voice reading a Reddit post, an article or a news feed word for word doesn't make it yours.",
  },
  {
    id: "off-putting",
    name: "Unsatisfying or off-putting content",
    plain: "Built to shock or manipulate, with no real story.",
    quote: "videos that stitch together unrelated or inconsistent AI clips to surprise or shock viewers",
    forAi: "Random AI clips for shock, staged animals in peril, fake disasters made to look real.",
  },
  {
    id: "personas",
    name: "AI personas related to sensitive topics",
    plain: "An AI presenting itself as a human expert on health, law, money or politics.",
    quote: "AI-generated podcast hosts offering financial guidance, investment tips, or wealth management advice",
    forAi: "AI avatars giving advice in these topics can't be monetized at all, however good the script.",
  },
];

export type Verdict = "earns" | "label" | "risky" | "no";

export const VERDICT_LABEL: Record<Verdict, string> = {
  earns: "Can earn",
  label: "Can earn, label it",
  risky: "Risky",
  no: "Won't earn",
};

export const AI_SETUPS: { setup: string; verdict: Verdict; why: string }[] = [
  {
    setup: "Your own script, AI voiceover, stock footage",
    verdict: "earns",
    why: "AI does the production. The idea and the writing are yours.",
  },
  {
    setup: "AI-drafted script you edit and fact-check, AI images, one new idea per video",
    verdict: "earns",
    why: "YouTube lists \"using AI to edit your video scripts\" as fine. What matters is that each video is different.",
  },
  {
    setup: "Animated or clearly stylized AI story series, recurring characters, new plot each episode",
    verdict: "earns",
    why: "\"A series following a set of characters across episodes\" is allowed when each one has \"a distinct storyline\".",
  },
  {
    setup: "Photoreal AI scenes of real historical events",
    verdict: "label",
    why: "Fine to monetize, but realistic scenes of real events need the altered or synthetic content label.",
  },
  {
    setup: "A photoreal AI presenter explaining science or history",
    verdict: "label",
    why: "Allowed outside the sensitive topics. Label it if viewers could take the presenter for a real person.",
  },
  {
    setup: "AI voice cloned from a real, identifiable person",
    verdict: "risky",
    why: "Needs the label and that person's permission. Without permission it can be removed on a privacy complaint.",
  },
  {
    setup: "Same stock loop every day with a different quote on screen",
    verdict: "risky",
    why: "Looks like \"scrolling text with minimal or no narrative\". Give each video its own story and visuals.",
  },
  {
    setup: "Image slideshow with an AI voice reading a summary",
    verdict: "risky",
    why: "Slideshows are named in the repetitive content examples. Add motion, your own angle and a real script.",
  },
  {
    setup: "Reddit posts read word for word over gameplay",
    verdict: "no",
    why: "\"Readings of other materials you did not originally create\" is reused content. Rewrite the story in your own words.",
  },
  {
    setup: "Unrelated AI clips stitched together for shock",
    verdict: "no",
    why: "Named outright under unsatisfying or off-putting content.",
  },
  {
    setup: "AI \"doctor\" or AI finance host giving advice",
    verdict: "no",
    why: "AI personas on health, legal, money or political advice can't be monetized at all.",
  },
];
