#!/usr/bin/env node
/**
 * Capacity queue load simulation (phase 7). Replays many videos through the
 * REAL coordinator ledger (lib/video-workflow/capacity.ts, mode "on") on a
 * virtual clock: no network, no providers, no cost, runs in seconds.
 *
 * Each video walks its pipeline; gated steps ask for a slot, wait the
 * ledger's retry delay when refused, hold the slot for the step's duration
 * and release it. Step times are rough production figures (±25% jitter).
 *
 *   node scripts/simulate-video-queue.mjs                    # 50 and 200 at once + steady load
 *   node scripts/simulate-video-queue.mjs --burst 200        # one scenario
 *   node scripts/simulate-video-queue.mjs --steady 8 --minutes 30
 *   node scripts/simulate-video-queue.mjs --burst 200 --voice-units 20   # ElevenLabs Pro
 */
import { pathToFileURL } from "node:url";
import { loadScriptModule } from "./load-script-module.mjs";

const cap = await loadScriptModule("lib/video-workflow/capacity.ts");
const { QUEUE_MAX_WAIT_MINUTES } = await loadScriptModule("lib/video-workflow/queue.ts");

const SEC = 1000;
const MIN = 60 * SEC;

/** Share of videos per plan (roughly a young subscriber base). */
export const DEFAULT_PLAN_MIX = { starter: 0.4, creator: 0.3, pro: 0.2, ultra_pro: 0.07, ultra_meter_1: 0.03 };

/**
 * Pipelines as ordered steps. `work` = ungated time; gated steps hold their
 * slot for `ms` (media is a start token, then `ms` of ungated provider time).
 */
const PIPELINES = {
  // Faceless v3 narration, half with AI-composed music, 6 images, 60s render.
  faceless: (rand) => [
    { work: 40 * SEC },
    { gate: "voice", units: 2, ms: 20 * SEC },
    { gate: "transcription", units: 1, ms: 8 * SEC },
    ...(rand() < 0.5 ? [{ gate: "voice", units: 2, ms: 40 * SEC }] : []),
    ...Array.from({ length: 6 }, () => ({ gate: "media", units: 1, ms: 12 * SEC })),
    { gate: "render", units: cap.renderUnits(1800), ms: 90 * SEC },
  ],
  // UGC / 3D: Turbo timed speech, one presenter take, captions from the take.
  ugc: () => [
    { work: 30 * SEC },
    { gate: "voice", units: 1, ms: 10 * SEC },
    { gate: "media", units: 1, ms: 150 * SEC },
    { gate: "transcription", units: 1, ms: 10 * SEC },
    { gate: "render", units: cap.renderUnits(1800), ms: 80 * SEC },
  ],
  // AI Film: no ElevenLabs voice; sheets, keyframes, shots, caption STT.
  ai_film: () => [
    { gate: "media", units: 3, ms: 40 * SEC },
    ...Array.from({ length: 4 }, () => ({ gate: "media", units: 1, ms: 10 * SEC })),
    ...Array.from({ length: 4 }, () => ({ gate: "media", units: 1, ms: 120 * SEC })),
    { gate: "transcription", units: 1, ms: 10 * SEC },
    { gate: "render", units: cap.renderUnits(2160), ms: 100 * SEC },
  ],
};
export const DEFAULT_TYPE_MIX = { faceless: 0.6, ugc: 0.25, ai_film: 0.15 };

function seeded(seed) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    return x / 2 ** 32;
  };
}

function pick(mix, rand) {
  let roll = rand();
  for (const [key, share] of Object.entries(mix)) {
    roll -= share;
    if (roll <= 0) return key;
  }
  return Object.keys(mix).at(-1);
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

/**
 * @param {object} options
 * @param {{ at: number }[]} options.arrivals  start times (ms) of each video
 */
export function simulateQueue({
  arrivals,
  limits = cap.DEFAULT_CAPACITY_LIMITS,
  planMix = DEFAULT_PLAN_MIX,
  typeMix = DEFAULT_TYPE_MIX,
  seed = 7,
  /** Videos per user (>1 exercises per-user caps). */
  videosPerUser = 1,
} = {}) {
  const rand = seeded(seed);
  const state = cap.emptyCapacityLedger();
  const events = [];
  const push = (at, fn) => {
    let i = events.length;
    while (i > 0 && events[i - 1].at > at) i -= 1;
    events.splice(i, 0, { at, fn });
  };
  const jitter = (ms) => Math.round(ms * (0.75 + rand() * 0.5));
  const peaks = { voice: 0, transcription: 0, render: 0 };
  const violations = [];
  const videos = arrivals.map((at, index) => {
    const plan = pick(planMix, rand);
    const type = pick(typeMix, rand);
    const profile = cap.capacityProfileForPlan(plan);
    return { index, at, plan, type, profile, userId: `user-${Math.floor(index / videosPerUser)}`,
      steps: PIPELINES[type](rand), cursor: 0, waitedMs: 0, maxSingleWaitMs: 0, doneAt: null, timedOut: false };
  });

  const advance = (video, now) => {
    if (video.cursor >= video.steps.length) { video.doneAt = now; return; }
    const step = video.steps[video.cursor];
    if (step.work !== undefined) {
      video.cursor += 1;
      push(now + jitter(step.work), (t) => advance(video, t));
      return;
    }
    ask(video, step, `${video.index}:${video.cursor}`, now, null);
  };

  const ask = (video, step, leaseId, now, waitStartedAt) => {
    const result = cap.acquireCapacity(state, {
      leaseId, gate: step.gate, units: step.units, userId: video.userId, now, limits, mode: "on",
      rank: video.profile.rank, userCap: cap.userCallCap(video.profile, step.gate, limits),
    });
    if (!result.granted) {
      const started = waitStartedAt ?? now;
      if (now - started >= QUEUE_MAX_WAIT_MINUTES * MIN) {
        cap.leaveCapacity(state, { leaseId });
        video.timedOut = true;
        video.waitedMs += now - started;
        video.doneAt = now;
        return;
      }
      push(now + result.retryAfterSeconds * SEC, (t) => ask(video, step, leaseId, t, started));
      return;
    }
    if (waitStartedAt !== null) {
      video.waitedMs += now - waitStartedAt;
      video.maxSingleWaitMs = Math.max(video.maxSingleWaitMs, now - waitStartedAt);
    }
    if (step.gate !== "media") {
      const inflight = cap.inflightUnits(state, step.gate);
      peaks[step.gate] = Math.max(peaks[step.gate], inflight);
      if (inflight > limits[step.gate]) violations.push(`${step.gate} ${inflight}>${limits[step.gate]} at ${now}`);
    }
    video.cursor += 1;
    const holdMs = jitter(step.ms);
    push(now + holdMs, (t) => {
      if (step.gate !== "media") cap.releaseCapacity(state, { leaseId, now: t });
      advance(video, t);
    });
  };

  for (const video of videos) push(video.at, (t) => advance(video, t));
  let guard = 0;
  while (events.length) {
    const { at, fn } = events.shift();
    fn(at);
    if (++guard > 5_000_000) throw new Error("Simulation did not settle.");
  }

  const byPlan = {};
  for (const video of videos) (byPlan[video.plan] ??= []).push(video);
  const summarize = (list) => ({
    videos: list.length,
    timedOut: list.filter((v) => v.timedOut).length,
    waitP50Min: +(percentile(list.map((v) => v.waitedMs), 50) / MIN).toFixed(1),
    waitP90Min: +(percentile(list.map((v) => v.waitedMs), 90) / MIN).toFixed(1),
    waitMaxMin: +(Math.max(0, ...list.map((v) => v.waitedMs)) / MIN).toFixed(1),
    totalP50Min: +(percentile(list.map((v) => v.doneAt - v.at), 50) / MIN).toFixed(1),
  });
  return {
    all: summarize(videos),
    byPlan: Object.fromEntries(Object.entries(byPlan).map(([plan, list]) => [plan, summarize(list)])),
    unfinished: videos.filter((v) => v.doneAt === null).length,
    peaks,
    limits,
    violations,
    leftoverLeases: Object.keys(state.leases).length,
    leftoverWaiters: Object.keys(state.waiters).length,
    stats: state.stats,
  };
}

export const burst = (count) => Array.from({ length: count }, () => 0);
export const steady = (perMinute, minutes) =>
  Array.from({ length: Math.round(perMinute * minutes) }, (_, i) => Math.round((i / perMinute) * MIN));

function printReport(title, report) {
  console.log(`\n=== ${title} ===`);
  const row = (name, s) => console.log(
    `${name.padEnd(14)} ${String(s.videos).padStart(5)} videos  wait p50 ${String(s.waitP50Min).padStart(5)} min  p90 ${String(s.waitP90Min).padStart(5)}  max ${String(s.waitMaxMin).padStart(5)}  total p50 ${String(s.totalP50Min).padStart(5)} min  timed out ${s.timedOut}`);
  row("all", report.all);
  for (const plan of ["ultra_meter_1", "ultra_pro", "pro", "creator", "starter"]) {
    if (report.byPlan[plan]) row(plan, report.byPlan[plan]);
  }
  console.log(`peak in use: voice ${report.peaks.voice}/${report.limits.voice} units, speech-to-text ${report.peaks.transcription}/${report.limits.transcription}, render ${report.peaks.render}/${report.limits.render} functions`);
  console.log(`limit violations: ${report.violations.length}; unfinished: ${report.unfinished}; leftover slots: ${report.leftoverLeases}; leftover waiters: ${report.leftoverWaiters}`);
}

function arg(name) {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? undefined : Number(process.argv[at + 1]);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const limits = { ...cap.DEFAULT_CAPACITY_LIMITS, ...(arg("voice-units") ? { voice: arg("voice-units") } : {}) };
  const scenarios = [];
  if (arg("burst")) scenarios.push([`${arg("burst")} videos at once`, burst(arg("burst"))]);
  if (arg("steady")) scenarios.push([`${arg("steady")} videos/min for ${arg("minutes") ?? 30} min`, steady(arg("steady"), arg("minutes") ?? 30)]);
  if (!scenarios.length) {
    scenarios.push(["50 videos at once", burst(50)], ["200 videos at once", burst(200)],
      ["5 videos/min for 60 min (steady)", steady(5, 60)], ["12 videos/min for 30 min (overload)", steady(12, 30)]);
  }
  console.log(`Limits: voice ${limits.voice} units, speech-to-text ${limits.transcription}, render ${limits.render}, Replicate starts ${limits.media}/min`);
  for (const [title, arrivals] of scenarios) printReport(title, simulateQueue({ arrivals, limits }));
}
