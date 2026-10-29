import { ALL_STATS, STATS_CHECKED, STAT_SOURCES, type Stat, type StatSource } from "./stats/short-form-video";

// Stats posts (blog category "Stats") by slug: the figures behind each one,
// for the Dataset JSON-LD. Figures and their sources live in ./stats/<topic>.ts.

export type StatsDataset = { stats: Stat[]; sources: StatSource[]; checked: string };

export const STATS_BY_POST: Record<string, StatsDataset> = {
  "short-form-video-statistics": { stats: ALL_STATS, sources: STAT_SOURCES, checked: STATS_CHECKED },
};
