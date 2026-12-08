/**
 * R7 (docs/studio/r7-plan.md L1): what a studio_episodes row is. The column
 * has no CHECK (adding one rebuilds the table), so values are checked here.
 * - episode: a video of its own (every row before R7)
 * - chapter: one part of a long video, hidden as a video of its own
 * - cut: number 0, the chapters (or a series' episodes) joined into one video;
 *   it stands for the project in Library, Schedule and sharing
 */
export const EPISODE_KINDS = ["episode", "chapter", "cut"] as const;
export type EpisodeKind = (typeof EPISODE_KINDS)[number];

export const episodeKind = (v: unknown): EpisodeKind => (EPISODE_KINDS.includes(v as EpisodeKind) ? (v as EpisodeKind) : "episode");

/** SQL for the rows listed as videos (Library, Schedule): everything but a chapter. Use with an `e.` prefix or without. */
export const LISTED_KIND_SQL = "kind <> 'chapter'";

/** The cut is always number 0 of its project. */
export const CUT_NUMBER = 0;

/** R7 · L-D11: a chapter card's length, seconds. */
export const CHAPTER_CARD_SECONDS = 2;

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** The seconds a cut bills (everything but the end card, as an export): the chapters plus their cards. Client-safe. */
export function cutSeconds(chapterLengths: number[], cards = true): number {
  return r3(chapterLengths.reduce((s, x) => s + x, 0) + (cards ? CHAPTER_CARD_SECONDS * chapterLengths.length : 0));
}
