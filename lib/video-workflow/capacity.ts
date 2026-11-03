/**
 * Video capacity gates. Pure logic shared by the workflow (which takes a slot
 * around provider-heavy executor steps) and the coordinator Durable Object
 * (which keeps the ledger). No Cloudflare APIs and no env reads beyond the
 * values passed in, so it runs in Node tests unchanged.
 *
 * Modes (VIDEO_CAPACITY_MODE on the workflow Worker):
 * - off:    the coordinator is never called.
 * - shadow: every request is granted; the ledger records when one WOULD have
 *           waited and how long slots are held.
 * - on:     a full gate makes the step wait its turn. Order: plan priority,
 *           raised by time spent waiting (so nobody starves), then arrival.
 *
 * Gates:
 * - voice:         ElevenLabs TTS + music, in units (v3/v4/music = 2, Turbo = 1)
 * - transcription: ElevenLabs speech-to-text, in calls
 * - render:        Remotion Lambda, in estimated concurrent functions
 * - media:         Replicate prediction starts, a rate (per minute), no hold
 */
import { supportsNarrationLanguage } from "@/lib/elevenlabs/model-routing";
import type { VideoWorkflowExecutorRequest } from "./types";
import type { VideoQueueGate } from "./queue";

export type CapacityMode = "off" | "shadow" | "on";
export type CapacityGate = VideoQueueGate;
export const CAPACITY_GATES: readonly CapacityGate[] = ["voice", "transcription", "media", "render"];
/** Gates that hold a slot until the step finishes; `media` is a start rate. */
const HELD_GATES: readonly CapacityGate[] = ["voice", "transcription", "render"];

export type CapacityLimits = {
  voice: number;
  transcription: number;
  render: number;
  /** Replicate prediction starts per minute. */
  media: number;
};

/**
 * - voice 10: ElevenLabs Creator allows 5 concurrent v3/v4 or 10 Turbo/Flash
 *   requests; as units (v3 = 2, Turbo = 1) 10 respects both. Pro: 20.
 * - transcription 15: speech-to-text pool is 20 on Creator; headroom for the
 *   ungated checks inside AI Film / 3D Story shots.
 * - render 800: AWS Lambda concurrency is 1000 in us-east-1; keep 20% spare.
 * - media 300/min: Replicate allows 600 prediction starts a minute.
 */
export const DEFAULT_CAPACITY_LIMITS: CapacityLimits = { voice: 10, transcription: 15, render: 800, media: 300 };

/** A lease nobody released (crashed step) frees itself after this long. */
export const DEFAULT_LEASE_TTL_MS = 15 * 60_000;
/** Renders wait up to 45 min for Lambda; keep their lease a little longer. */
export const RENDER_LEASE_TTL_MS = 60 * 60_000;
/** A waiter that stopped polling (its workflow died) leaves the line. */
export const WAITER_STALE_MS = 5 * 60_000;
/** Waiting this long raises a request by one plan tier. */
export const PRIORITY_AGING_MS = 5 * 60_000;
/** Remotion's framesPerLambda default (lib/remotion/render-lambda.ts). */
export const RENDER_FRAMES_PER_LAMBDA = 120;

export function parseCapacityMode(value: string | undefined | null): CapacityMode {
  const mode = value?.trim().toLowerCase();
  return mode === "shadow" || mode === "on" ? mode : "off";
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function capacityLimitsFromEnv(env: {
  VIDEO_CAPACITY_VOICE_UNITS?: string;
  VIDEO_CAPACITY_TRANSCRIPTION_SLOTS?: string;
  VIDEO_CAPACITY_RENDER_UNITS?: string;
  VIDEO_CAPACITY_MEDIA_PER_MINUTE?: string;
}): CapacityLimits {
  return {
    voice: positiveInt(env.VIDEO_CAPACITY_VOICE_UNITS, DEFAULT_CAPACITY_LIMITS.voice),
    transcription: positiveInt(env.VIDEO_CAPACITY_TRANSCRIPTION_SLOTS, DEFAULT_CAPACITY_LIMITS.transcription),
    render: positiveInt(env.VIDEO_CAPACITY_RENDER_UNITS, DEFAULT_CAPACITY_LIMITS.render),
    media: positiveInt(env.VIDEO_CAPACITY_MEDIA_PER_MINUTE, DEFAULT_CAPACITY_LIMITS.media),
  };
}

// ---------- plans ----------

/**
 * Owner decisions (2026-11-02): higher plans go first, Ultra Meter 1 highest;
 * per-user caps limit how many of one user's ElevenLabs voice calls run at
 * once (never a whole video). No subscription (e.g. cancelled with credits
 * left) ranks lowest.
 */
const PLAN_PRIORITY: Record<string, number> = {
  ultra_meter_1: 5,
  ultra_pro: 4,
  pro: 3,
  creator: 2,
  standard: 1,
  starter: 1,
};
const PLAN_VOICE_CALLS: Record<string, number> = {
  ultra_meter_1: 5,
  ultra_pro: 5,
  pro: 3,
  creator: 2,
  standard: 1,
  starter: 1,
};

export type CapacityProfile = { planId: string | null; rank: number; voiceCalls: number };

export function capacityProfileForPlan(planId: string | null | undefined): CapacityProfile {
  const id = typeof planId === "string" && planId.trim() ? planId.trim() : null;
  return {
    planId: id,
    rank: (id && PLAN_PRIORITY[id]) || 0,
    voiceCalls: (id && PLAN_VOICE_CALLS[id]) || 1,
  };
}

/**
 * One user's concurrent voice calls, capped below the pool's v3 size so a
 * single user can never hold every slot (Creator pool: 5 v3 calls => max 4).
 */
export function userCallCap(profile: CapacityProfile, gate: CapacityGate, limits: CapacityLimits): number {
  if (gate !== "voice") return Number.POSITIVE_INFINITY;
  const poolCalls = Math.max(1, Math.floor(limits.voice / 2));
  return Math.max(1, Math.min(profile.voiceCalls, poolCalls - 1));
}

// ---------- which steps take which gate ----------

const TURBO_MODEL = "eleven_turbo_v2_5";

function languageOf(locale: string | undefined): string {
  try {
    return new Intl.Locale(locale ?? "en-US").language;
  } catch {
    return "en";
  }
}

/** Estimated concurrent Lambda functions for one render (renderers + main). */
export function renderUnits(durationInFrames: number, framesPerLambda = RENDER_FRAMES_PER_LAMBDA): number {
  const frames = Number.isFinite(durationInFrames) && durationInFrames > 0 ? durationInFrames : 30 * 90;
  return Math.ceil(frames / framesPerLambda) + 1;
}

/**
 * Which gate an executor action needs, and how many units. Mirrors model
 * routing: timed (duration-locked) speech uses Turbo where the language is
 * supported, otherwise Eleven v3; expressive narration is v3/v4. Renders are
 * gated around trigger + wait by the workflow, not here.
 */
export function capacityGateFor(
  request: VideoWorkflowExecutorRequest,
): { gate: CapacityGate; units: number } | null {
  switch (request.action) {
    case "generate_voice": {
      const timedTurbo = Boolean(request.payload.targetDurationSeconds) &&
        supportsNarrationLanguage(TURBO_MODEL, languageOf(request.payload.narrationLocale));
      return { gate: "voice", units: timedTurbo ? 1 : 2 };
    }
    case "reconcile_narration_timing":
      // May re-record with v3; held briefly. Count the expensive case.
      return { gate: "voice", units: 2 };
    case "generate_music":
      // Library tracks are played as-is: no ElevenLabs call.
      return request.payload.musicSettings?.source === "library" ? null : { gate: "voice", units: 2 };
    case "transcribe_voice":
    case "transcribe_presenter_take":
    case "transcribe_final_scene_videos":
      return { gate: "transcription", units: 1 };
    // Replicate prediction starts (a rate, not a held slot).
    case "generate_scene_image":
    case "generate_scene_video":
    case "generate_presenter_take":
    case "generate_story_shot":
    case "generate_ai_film_video":
    case "generate_ai_clip_video":
    case "generate_avatar_video":
    case "generate_talking_character_video":
      return { gate: "media", units: 1 };
    case "prepare_story_plan":
    case "prepare_ai_film":
      // Character sheets: a few images per plan.
      return { gate: "media", units: 3 };
    default:
      return null;
  }
}

// ---------- ledger ----------

export type CapacityLease = {
  gate: CapacityGate;
  units: number;
  userId: string;
  grantedAt: number;
  expiresAt: number;
  /** Granted although the gate was full (shadow mode). */
  overCapacity: boolean;
};

export type CapacityWaiter = {
  gate: CapacityGate;
  units: number;
  userId: string;
  rank: number;
  /** Concurrent calls this user may hold at this gate. */
  userCap: number;
  enqueuedAt: number;
  lastSeenAt: number;
};

export type CapacityGateStats = {
  granted: number;
  /** Requests that found the gate full (waited in "on", would have in "shadow"). */
  wouldWait: number;
  released: number;
  expired: number;
  /** Highest units in flight seen at once. */
  peakUnits: number;
  /** Exponential moving average of slot hold time (released leases). */
  avgHoldMs: number | null;
  maxHoldMs: number;
  /** Exponential moving average of time spent waiting before a grant ("on"). */
  avgWaitMs: number | null;
  maxWaitMs: number;
};

export type CapacityLedgerState = {
  version: 2;
  leases: Record<string, CapacityLease>;
  waiters: Record<string, CapacityWaiter>;
  /** Token bucket for the media (start rate) gate. */
  media: { tokens: number; updatedAt: number | null };
  stats: Record<CapacityGate, CapacityGateStats>;
};

export type CapacityAcquireParams = {
  leaseId: string;
  gate: CapacityGate;
  units: number;
  userId: string;
  now: number;
  limits: CapacityLimits;
  mode?: Exclude<CapacityMode, "off">;
  /** Plan priority (capacityProfileForPlan); 0 = lowest. */
  rank?: number;
  /** Max concurrent calls for this user at this gate (userCallCap). */
  userCap?: number;
  ttlMs?: number;
};

export type CapacityAcquireResult = {
  leaseId: string;
  granted: boolean;
  /** The gate was full when asked (this request waited, or would have). */
  wouldWait: boolean;
  inflightUnits: number;
  limit: number;
  /** 1 = next in line; null when granted. */
  position: number | null;
  /** Rough wait from measured hold times / the start rate; null if unknown. */
  etaSeconds: number | null;
  /** When to ask again (only when not granted). */
  retryAfterSeconds: number | null;
  /** This call put the request in line (its first denied ask). */
  joined: boolean;
  /** Coordinator clock, so the workflow's wait timing replays deterministically. */
  now: number;
};

const EMA_WEIGHT = 0.2;
/** "No per-user cap", kept finite for storage. */
const NO_USER_CAP = 1_000_000;
/** Assumed hold times until real ones are measured. */
const DEFAULT_HOLD_MS: Record<CapacityGate, number> = { voice: 30_000, transcription: 15_000, media: 0, render: 120_000 };

function emptyStats(): CapacityGateStats {
  return { granted: 0, wouldWait: 0, released: 0, expired: 0, peakUnits: 0, avgHoldMs: null, maxHoldMs: 0, avgWaitMs: null, maxWaitMs: 0 };
}

export function emptyCapacityLedger(): CapacityLedgerState {
  return {
    version: 2,
    leases: {},
    waiters: {},
    media: { tokens: 0, updatedAt: null },
    stats: { voice: emptyStats(), transcription: emptyStats(), media: emptyStats(), render: emptyStats() },
  };
}

/** Accept stored state from an older/newer deploy defensively (v1 = phase 3 shadow). */
export function restoreCapacityLedger(value: unknown): CapacityLedgerState {
  const fresh = emptyCapacityLedger();
  const version = (value as { version?: unknown } | null)?.version;
  if (!value || typeof value !== "object" || (version !== 1 && version !== 2)) return fresh;
  const stored = value as Partial<CapacityLedgerState>;
  for (const gate of CAPACITY_GATES) {
    const stats = stored.stats?.[gate];
    if (stats && typeof stats === "object") fresh.stats[gate] = { ...emptyStats(), ...stats };
  }
  for (const [id, lease] of Object.entries(stored.leases ?? {})) {
    if (lease && HELD_GATES.includes(lease.gate) && Number.isFinite(lease.expiresAt)) fresh.leases[id] = lease;
  }
  for (const [id, waiter] of Object.entries(stored.waiters ?? {})) {
    if (waiter && CAPACITY_GATES.includes(waiter.gate) && Number.isFinite(waiter.lastSeenAt)) fresh.waiters[id] = waiter;
  }
  if (stored.media && Number.isFinite(stored.media.tokens)) fresh.media = { ...stored.media };
  return fresh;
}

export function inflightUnits(state: CapacityLedgerState, gate: CapacityGate): number {
  let total = 0;
  for (const lease of Object.values(state.leases)) if (lease.gate === gate) total += lease.units;
  return total;
}

function userCalls(state: CapacityLedgerState, gate: CapacityGate, userId: string): number {
  let calls = 0;
  for (const lease of Object.values(state.leases)) if (lease.gate === gate && lease.userId === userId) calls += 1;
  return calls;
}

/** Drop leases past their TTL (a step that crashed before releasing). */
export function expireLeases(state: CapacityLedgerState, now: number): string[] {
  const expired: string[] = [];
  for (const [id, lease] of Object.entries(state.leases)) {
    if (lease.expiresAt <= now) {
      delete state.leases[id];
      state.stats[lease.gate].expired += 1;
      expired.push(id);
    }
  }
  return expired;
}

/** Drop waiters whose workflow stopped asking (died or timed out). */
export function expireWaiters(state: CapacityLedgerState, now: number): void {
  for (const [id, waiter] of Object.entries(state.waiters)) {
    if (now - waiter.lastSeenAt > WAITER_STALE_MS) delete state.waiters[id];
  }
}

/** Plan rank, raised one tier per PRIORITY_AGING_MS spent waiting. */
export function effectivePriority(waiter: Pick<CapacityWaiter, "rank" | "enqueuedAt">, now: number): number {
  return waiter.rank + Math.floor(Math.max(0, now - waiter.enqueuedAt) / PRIORITY_AGING_MS);
}

function orderedWaiters(state: CapacityLedgerState, gate: CapacityGate, now: number): [string, CapacityWaiter][] {
  return Object.entries(state.waiters)
    .filter(([, waiter]) => waiter.gate === gate)
    .sort(([idA, a], [idB, b]) =>
      effectivePriority(b, now) - effectivePriority(a, now) ||
      a.enqueuedAt - b.enqueuedAt ||
      idA.localeCompare(idB));
}

function refillMedia(state: CapacityLedgerState, limits: CapacityLimits, now: number): number {
  const burst = Math.max(1, Math.ceil(limits.media / 6)); // ten seconds' worth
  const perMs = limits.media / 60_000;
  const last = state.media.updatedAt;
  const tokens = last === null ? burst : Math.min(burst, state.media.tokens + Math.max(0, now - last) * perMs);
  state.media = { tokens, updatedAt: now };
  return tokens;
}

function foldEma(previous: number | null, sample: number): number {
  return previous === null ? sample : Math.round(previous * (1 - EMA_WEIGHT) + sample * EMA_WEIGHT);
}

function clampSeconds(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.ceil(value)));
}

/**
 * Ask for a slot. Shadow always grants (recording wouldWait). "on" grants only
 * the highest-priority waiter that fits; everyone else gets their place in
 * line and when to ask again. The lease id is the caller's stable step key:
 * repeating an acquire for a step that already holds a slot is a no-op.
 */
export function acquireCapacity(state: CapacityLedgerState, params: CapacityAcquireParams): CapacityAcquireResult {
  const { leaseId, gate, now, limits } = params;
  const mode = params.mode ?? "shadow";
  const limit = limits[gate];
  const units = Math.max(1, Math.min(Math.floor(params.units), limit));
  // Finite so the stored ledger survives any serialization (Infinity -> null).
  const userCap = Number.isFinite(params.userCap) ? Math.max(1, Math.floor(params.userCap!)) : NO_USER_CAP;
  const stats = state.stats[gate];
  expireLeases(state, now);
  expireWaiters(state, now);

  const base = { leaseId, limit, now, joined: false };
  const existing = state.leases[leaseId];
  if (existing) {
    return { ...base, granted: true, wouldWait: existing.overCapacity, inflightUnits: inflightUnits(state, gate),
      position: null, etaSeconds: null, retryAfterSeconds: null };
  }

  /** This request's place in line from an earlier ask, if any. */
  const waiter = state.waiters[leaseId];
  const grant = (wouldWait: boolean): CapacityAcquireResult => {
    if (waiter) {
      const waitedMs = Math.max(0, now - waiter.enqueuedAt);
      stats.avgWaitMs = foldEma(stats.avgWaitMs, waitedMs);
      stats.maxWaitMs = Math.max(stats.maxWaitMs, waitedMs);
    }
    // Always leave the line, including an entry added by this same call.
    delete state.waiters[leaseId];
    stats.granted += 1;
    if (wouldWait && !waiter) stats.wouldWait += 1;
    if (gate === "media") {
      state.media.tokens = Math.max(0, state.media.tokens - units);
      return { ...base, granted: true, wouldWait, inflightUnits: 0, position: null, etaSeconds: null, retryAfterSeconds: null };
    }
    const before = inflightUnits(state, gate);
    state.leases[leaseId] = {
      gate, units, userId: params.userId, grantedAt: now,
      expiresAt: now + (params.ttlMs ?? (gate === "render" ? RENDER_LEASE_TTL_MS : DEFAULT_LEASE_TTL_MS)),
      overCapacity: wouldWait && mode === "shadow",
    };
    stats.peakUnits = Math.max(stats.peakUnits, before + units);
    return { ...base, granted: true, wouldWait, inflightUnits: before + units, position: null, etaSeconds: null, retryAfterSeconds: null };
  };

  const tokens = gate === "media" ? refillMedia(state, limits, now) : 0;
  const inflight = gate === "media" ? 0 : inflightUnits(state, gate);
  const fits = gate === "media"
    ? tokens >= units
    : inflight + units <= limit && userCalls(state, gate, params.userId) < userCap;

  if (mode === "shadow") return grant(!fits);

  // "on": join (or refresh our place in) the line, then grant only the head.
  const firstAsk = !waiter;
  state.waiters[leaseId] = {
    gate, units, userId: params.userId, rank: params.rank ?? 0, userCap,
    enqueuedAt: waiter?.enqueuedAt ?? now, lastSeenAt: now,
  };
  const line = orderedWaiters(state, gate, now);
  // A waiter blocked only by its own user cap must not hold up everyone else.
  const eligible = line.filter(([, w]) => gate === "media" || userCalls(state, gate, w.userId) < w.userCap);
  if (fits && eligible[0]?.[0] === leaseId) return grant(false);
  if (firstAsk) stats.wouldWait += 1;

  const position = line.findIndex(([id]) => id === leaseId) + 1;
  const unitsAhead = line.slice(0, position).reduce((sum, [, w]) => sum + w.units, 0);
  let etaSeconds: number;
  let retryAfterSeconds: number;
  if (gate === "media") {
    const perSecond = limits.media / 60;
    etaSeconds = Math.ceil(Math.max(0, unitsAhead - tokens) / perSecond);
    retryAfterSeconds = clampSeconds(etaSeconds, 5, 30);
  } else {
    const holdSeconds = (stats.avgHoldMs ?? DEFAULT_HOLD_MS[gate]) / 1000;
    const shortfall = Math.max(units, unitsAhead - Math.max(0, limit - inflight));
    etaSeconds = Math.ceil((shortfall / limit) * holdSeconds);
    retryAfterSeconds = clampSeconds(etaSeconds / 2, 10, 60);
  }
  return { ...base, granted: false, wouldWait: true, inflightUnits: inflight, position, etaSeconds, retryAfterSeconds, joined: firstAsk };
}

/** Release a lease and fold its hold time into the gate's average. */
export function releaseCapacity(
  state: CapacityLedgerState,
  params: { leaseId: string; now: number },
): { released: boolean; gate: CapacityGate | null; heldMs: number | null } {
  const lease = state.leases[params.leaseId];
  if (!lease) return { released: false, gate: null, heldMs: null };
  delete state.leases[params.leaseId];
  const heldMs = Math.max(0, params.now - lease.grantedAt);
  const stats = state.stats[lease.gate];
  stats.released += 1;
  stats.maxHoldMs = Math.max(stats.maxHoldMs, heldMs);
  stats.avgHoldMs = foldEma(stats.avgHoldMs, heldMs);
  return { released: true, gate: lease.gate, heldMs };
}

/** Leave the line without a slot (the workflow gave up, e.g. the 60-min limit). */
export function leaveCapacity(state: CapacityLedgerState, params: { leaseId: string }): { left: boolean } {
  const present = Boolean(state.waiters[params.leaseId]);
  delete state.waiters[params.leaseId];
  return { left: present };
}

export function capacitySnapshot(state: CapacityLedgerState, limits: CapacityLimits, now: number) {
  expireLeases(state, now);
  expireWaiters(state, now);
  return Object.fromEntries(CAPACITY_GATES.map((gate) => [gate, {
    limit: limits[gate],
    inflightUnits: gate === "media" ? 0 : inflightUnits(state, gate),
    leases: Object.values(state.leases).filter((lease) => lease.gate === gate).length,
    waiting: Object.values(state.waiters).filter((waiter) => waiter.gate === gate).length,
    ...state.stats[gate],
  }])) as Record<CapacityGate, CapacityGateStats & { limit: number; inflightUnits: number; leases: number; waiting: number }>;
}

/** Wire format between the workflow and the coordinator Durable Object. */
export type CapacityCoordinatorRequest =
  | {
      op: "acquire";
      leaseId: string;
      gate: CapacityGate;
      units: number;
      userId: string;
      mode?: Exclude<CapacityMode, "off">;
      rank?: number;
      /** Plan voice calls; the coordinator applies userCallCap with its limits. */
      voiceCalls?: number;
    }
  | { op: "release"; leaseId: string }
  | { op: "leave"; leaseId: string }
  | { op: "snapshot" };
