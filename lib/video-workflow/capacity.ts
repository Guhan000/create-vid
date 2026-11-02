/**
 * Video capacity gates (phase 3: shadow mode). Pure logic shared by the
 * workflow (which gates ElevenLabs executor steps) and the coordinator
 * Durable Object (which keeps the ledger). No Cloudflare APIs, no env reads
 * beyond the values passed in, so it runs in Node tests unchanged.
 *
 * Shadow mode: every request is granted; the ledger records when a request
 * WOULD have waited (over capacity) and how long slots are held, so limits
 * and wait estimates can be checked on real traffic before anything blocks.
 */
import { supportsNarrationLanguage } from "@/lib/elevenlabs/model-routing";
import type { VideoWorkflowExecutorRequest } from "./types";
import type { VideoQueueGate } from "./queue";

export type CapacityMode = "off" | "shadow";

/** Gates enforced so far (the queue contract also reserves media/render). */
export type CapacityGate = Extract<VideoQueueGate, "voice" | "transcription">;
export const CAPACITY_GATES: readonly CapacityGate[] = ["voice", "transcription"];

export type CapacityLimits = Record<CapacityGate, number>;

/**
 * ElevenLabs Creator: 5 concurrent Standard/Multilingual (v3/v4) requests or
 * 10 Turbo/Flash ones. As units: v3/v4/multilingual/music cost 2 and
 * Turbo/Flash cost 1 out of 10, which respects both limits whether ElevenLabs
 * counts the model groups jointly or separately. Speech-to-text has its own
 * pool (20 on Creator); 15 leaves headroom for the ungated checks inside
 * AI Film / 3D Story shots.
 */
export const DEFAULT_CAPACITY_LIMITS: CapacityLimits = { voice: 10, transcription: 15 };

/** A lease nobody released (crashed step) frees itself after this long. */
export const DEFAULT_LEASE_TTL_MS = 15 * 60_000;

export function parseCapacityMode(value: string | undefined | null): CapacityMode {
  return value?.trim().toLowerCase() === "shadow" ? "shadow" : "off";
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function capacityLimitsFromEnv(env: {
  VIDEO_CAPACITY_VOICE_UNITS?: string;
  VIDEO_CAPACITY_TRANSCRIPTION_SLOTS?: string;
}): CapacityLimits {
  return {
    voice: positiveInt(env.VIDEO_CAPACITY_VOICE_UNITS, DEFAULT_CAPACITY_LIMITS.voice),
    transcription: positiveInt(env.VIDEO_CAPACITY_TRANSCRIPTION_SLOTS, DEFAULT_CAPACITY_LIMITS.transcription),
  };
}

const TURBO_MODEL = "eleven_turbo_v2_5";

function languageOf(locale: string | undefined): string {
  try {
    return new Intl.Locale(locale ?? "en-US").language;
  } catch {
    return "en";
  }
}

/**
 * Which gate an executor action needs, and how many units. Mirrors model
 * routing: timed (duration-locked) speech uses Turbo where the language is
 * supported, otherwise Eleven v3; expressive narration is v3/v4.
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
    default:
      return null;
  }
}

export type CapacityLease = {
  gate: CapacityGate;
  units: number;
  userId: string;
  grantedAt: number;
  expiresAt: number;
  /** Granted although the gate was full (shadow mode). */
  overCapacity: boolean;
};

export type CapacityGateStats = {
  granted: number;
  /** Requests that would have waited (gate full) had enforcement been on. */
  wouldWait: number;
  released: number;
  expired: number;
  /** Highest units in flight seen at once. */
  peakUnits: number;
  /** Exponential moving average of slot hold time (released leases). */
  avgHoldMs: number | null;
  maxHoldMs: number;
};

export type CapacityLedgerState = {
  version: 1;
  leases: Record<string, CapacityLease>;
  stats: Record<CapacityGate, CapacityGateStats>;
};

export type CapacityAcquireResult = {
  leaseId: string;
  granted: true;
  wouldWait: boolean;
  inflightUnits: number;
  limit: number;
  /** Rough wait had this request queued: overflow / limit x average hold. */
  etaSeconds: number | null;
};

const HOLD_EMA_WEIGHT = 0.2;

function emptyStats(): CapacityGateStats {
  return { granted: 0, wouldWait: 0, released: 0, expired: 0, peakUnits: 0, avgHoldMs: null, maxHoldMs: 0 };
}

export function emptyCapacityLedger(): CapacityLedgerState {
  return { version: 1, leases: {}, stats: { voice: emptyStats(), transcription: emptyStats() } };
}

/** Accept stored state from an older/newer deploy defensively. */
export function restoreCapacityLedger(value: unknown): CapacityLedgerState {
  const fresh = emptyCapacityLedger();
  if (!value || typeof value !== "object" || (value as { version?: unknown }).version !== 1) return fresh;
  const stored = value as Partial<CapacityLedgerState>;
  for (const gate of CAPACITY_GATES) {
    const stats = stored.stats?.[gate];
    if (stats && typeof stats === "object") fresh.stats[gate] = { ...emptyStats(), ...stats };
  }
  for (const [id, lease] of Object.entries(stored.leases ?? {})) {
    if (lease && CAPACITY_GATES.includes(lease.gate) && Number.isFinite(lease.expiresAt)) fresh.leases[id] = lease;
  }
  return fresh;
}

export function inflightUnits(state: CapacityLedgerState, gate: CapacityGate): number {
  let total = 0;
  for (const lease of Object.values(state.leases)) if (lease.gate === gate) total += lease.units;
  return total;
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

/**
 * Shadow acquire: always grants, recording whether the gate was full. The
 * lease id is the caller's stable step key, so a retried acquire for the same
 * step returns the existing lease instead of double counting.
 */
export function acquireCapacity(
  state: CapacityLedgerState,
  params: { leaseId: string; gate: CapacityGate; units: number; userId: string; now: number; limits: CapacityLimits; ttlMs?: number },
): CapacityAcquireResult {
  const { leaseId, gate, now } = params;
  const limit = params.limits[gate];
  const units = Math.max(1, Math.min(Math.floor(params.units), limit));
  expireLeases(state, now);
  const existing = state.leases[leaseId];
  if (existing) {
    return { leaseId, granted: true, wouldWait: existing.overCapacity, inflightUnits: inflightUnits(state, gate), limit, etaSeconds: null };
  }
  const before = inflightUnits(state, gate);
  const wouldWait = before + units > limit;
  const stats = state.stats[gate];
  const overflow = before + units - limit;
  const etaSeconds = wouldWait && stats.avgHoldMs !== null
    ? Math.ceil((overflow / limit) * (stats.avgHoldMs / 1000))
    : null;
  state.leases[leaseId] = {
    gate,
    units,
    userId: params.userId,
    grantedAt: now,
    expiresAt: now + (params.ttlMs ?? DEFAULT_LEASE_TTL_MS),
    overCapacity: wouldWait,
  };
  stats.granted += 1;
  if (wouldWait) stats.wouldWait += 1;
  stats.peakUnits = Math.max(stats.peakUnits, before + units);
  return { leaseId, granted: true, wouldWait, inflightUnits: before + units, limit, etaSeconds };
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
  stats.avgHoldMs = stats.avgHoldMs === null ? heldMs : Math.round(stats.avgHoldMs * (1 - HOLD_EMA_WEIGHT) + heldMs * HOLD_EMA_WEIGHT);
  return { released: true, gate: lease.gate, heldMs };
}

export function capacitySnapshot(state: CapacityLedgerState, limits: CapacityLimits, now: number) {
  expireLeases(state, now);
  return Object.fromEntries(CAPACITY_GATES.map((gate) => [gate, {
    limit: limits[gate],
    inflightUnits: inflightUnits(state, gate),
    leases: Object.values(state.leases).filter((lease) => lease.gate === gate).length,
    ...state.stats[gate],
  }])) as Record<CapacityGate, CapacityGateStats & { limit: number; inflightUnits: number; leases: number }>;
}

/** Wire format between the workflow and the coordinator Durable Object. */
export type CapacityCoordinatorRequest =
  | { op: "acquire"; leaseId: string; gate: CapacityGate; units: number; userId: string }
  | { op: "release"; leaseId: string }
  | { op: "snapshot" };
