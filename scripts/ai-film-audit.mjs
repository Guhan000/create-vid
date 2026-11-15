#!/usr/bin/env node
/**
 * AI Film audit (quality v2, phase A0). Measures a finished film with ffmpeg,
 * with no provider calls and nothing uploaded. It reports:
 * - shot cuts and shot lengths,
 * - dead air (silence) and silence at the start of shots,
 * - loudness (integrated + loudness range),
 * - black frames at the end (small end-card text still counts as black).
 * Cuts come from scene detection, which is a heuristic: dark footage can
 * hide a cut and fast in-shot motion can add one.
 *
 *   npm run ai-film:audit -- film.mp4 [more.mp4 | https://...mp4] [--json]
 *
 * Each value is checked against the v2 targets (docs/ai-film-quality-v2.md).
 * The exit code is 1 when any film misses a target.
 */
import { spawnSync } from "node:child_process";

const SILENCE_DB = -35;
const SILENCE_MIN_SECONDS = 0.5;
const SCENE_THRESHOLD = 0.3;

/** v2 targets. Silence below 0.5s isn't counted. */
export const TARGETS = {
  deadAirPercent: { max: 20, label: "dead air ≤ 20%" },
  longestSilenceSeconds: { max: 2.5, label: "longest silence ≤ 2.5s" },
  silentShotOpeningsPercent: { max: 34, label: "≤ 1/3 of shots open on ≥1s silence" },
  uniformGridPercent: { max: 60, label: "≤ 60% of shots the same length (±0.15s)" },
  loudnessRangeLu: { max: 11, label: "loudness range ≤ 11 LU" },
  integratedLufs: { min: -18, max: -11, label: "integrated −18…−11 LUFS" },
  blackTailSeconds: { max: 2.5, label: "black ending ≤ 2.5s" },
};

function run(args) {
  const result = spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (result.error) throw new Error(`ffmpeg failed to start: ${result.error.message}`);
  return result.stderr ?? "";
}

function probeDuration(source) {
  const result = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", source], { encoding: "utf8" });
  const seconds = Number.parseFloat(result.stdout);
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error(`Could not read the duration of ${source}.`);
  return seconds;
}

/** Silence intervals [start, end] (pure; tested). */
export function parseSilences(log, duration) {
  const intervals = [];
  let open = null;
  for (const line of log.split("\n")) {
    const start = line.match(/silence_start:\s*(-?[\d.]+)/);
    if (start) open = Math.max(0, Number(start[1]));
    const end = line.match(/silence_end:\s*([\d.]+)/);
    if (end && open !== null) {
      intervals.push([open, Number(end[1])]);
      open = null;
    }
  }
  if (open !== null) intervals.push([open, duration]);
  return intervals;
}

/** Cut times from showinfo lines (pure; tested). */
export function parseCuts(log) {
  return [...log.matchAll(/pts_time:([\d.]+)/g)].map((match) => Number(match[1])).filter((t) => t > 0.2);
}

/** Shot lengths from cut times (pure; tested). */
export function shotLengths(cuts, duration) {
  const edges = [0, ...cuts.filter((t) => t < duration - 0.2), duration];
  return edges.slice(1).map((end, i) => Math.round((end - edges[i]) * 100) / 100);
}

/** Share of shots whose length matches the most common length within ±0.15s (pure; tested). */
export function uniformGridPercent(lengths) {
  if (lengths.length < 3) return 0;
  let best = 0;
  for (const anchor of lengths) best = Math.max(best, lengths.filter((value) => Math.abs(value - anchor) <= 0.15).length);
  return Math.round((best / lengths.length) * 100);
}

/** Silent seconds inside [from, to] (pure; tested). */
export function silentSecondsWithin(silences, from, to) {
  return silences.reduce((sum, [start, end]) => sum + Math.max(0, Math.min(end, to) - Math.max(start, from)), 0);
}

/** Every metric plus a pass/fail per target (pure; tested). */
export function scoreFilm({ duration, silences, cuts, loudness, blackTail }) {
  const lengths = shotLengths(cuts, duration);
  const starts = [0, ...cuts.filter((t) => t < duration - 0.2)];
  const silent = silentSecondsWithin(silences, 0, duration);
  const openings = starts.filter((start) => silentSecondsWithin(silences, start, start + 1) >= 0.9).length;
  const metrics = {
    durationSeconds: Math.round(duration * 100) / 100,
    shots: lengths.length,
    shotLengths: lengths,
    deadAirPercent: Math.round((silent / duration) * 100),
    speechOrSoundSeconds: Math.round((duration - silent) * 10) / 10,
    longestSilenceSeconds: Math.round(Math.max(0, ...silences.map(([start, end]) => end - start)) * 100) / 100,
    silentShotOpeningsPercent: starts.length ? Math.round((openings / starts.length) * 100) : 0,
    uniformGridPercent: uniformGridPercent(lengths),
    integratedLufs: loudness.integrated,
    loudnessRangeLu: loudness.range,
    blackTailSeconds: Math.round(blackTail * 100) / 100,
  };
  const checks = Object.entries(TARGETS).map(([key, target]) => {
    const value = metrics[key];
    const ok = value === null || value === undefined
      ? true
      : (target.max === undefined || value <= target.max) && (target.min === undefined || value >= target.min);
    return { key, label: target.label, value, ok };
  });
  return { metrics, checks, passed: checks.every((check) => check.ok) };
}

function auditFile(source) {
  const duration = probeDuration(source);
  const silenceLog = run(["-i", source, "-vn", "-af", `silencedetect=n=${SILENCE_DB}dB:d=${SILENCE_MIN_SECONDS}`, "-f", "null", "-"]);
  const sceneLog = run(["-i", source, "-an", "-vf", `select='gt(scene,${SCENE_THRESHOLD})',showinfo`, "-f", "null", "-"]);
  const loudLog = run(["-i", source, "-vn", "-af", "ebur128", "-f", "null", "-"]);
  const blackLog = run(["-i", source, "-an", "-vf", "blackdetect=d=0.3:pix_th=0.10:pic_th=0.90", "-f", "null", "-"]);
  const summary = loudLog.slice(loudLog.lastIndexOf("Summary:"));
  const integrated = Number(summary.match(/I:\s*(-?[\d.]+)\s*LUFS/)?.[1] ?? Number.NaN);
  const range = Number(summary.match(/LRA:\s*([\d.]+)\s*LU/)?.[1] ?? Number.NaN);
  const blacks = [...blackLog.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const tail = blacks.find(([, end]) => end >= duration - 0.15);
  return scoreFilm({
    duration,
    silences: parseSilences(silenceLog, duration),
    cuts: parseCuts(sceneLog),
    loudness: { integrated: Number.isFinite(integrated) ? integrated : null, range: Number.isFinite(range) ? range : null },
    blackTail: tail ? tail[1] - tail[0] : 0,
  });
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const sources = args.filter((arg) => arg !== "--json");
  if (!sources.length) {
    console.error("Usage: npm run ai-film:audit -- film.mp4 [more.mp4 | https://…] [--json]");
    process.exit(2);
  }
  const reports = sources.map((source) => ({ source, ...auditFile(source) }));
  if (json) {
    console.log(JSON.stringify(reports, null, 2));
  } else {
    for (const report of reports) {
      console.log(`\n${report.source}`);
      console.log(`  ${report.metrics.durationSeconds}s · ${report.metrics.shots} shots · lengths ${report.metrics.shotLengths.join(", ")}`);
      for (const check of report.checks) console.log(`  ${check.ok ? "PASS" : "FAIL"}  ${check.label.padEnd(40)} ${check.value ?? "n/a"}`);
    }
  }
  if (reports.some((report) => !report.passed)) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
