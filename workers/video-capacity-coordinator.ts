/**
 * Video capacity coordinator: one Durable Object instance ("global") holds
 * the slot ledger for every gate (lib/video-workflow/capacity.ts). It lives
 * in the creatvid-video-workflow Worker and is reached over the
 * VIDEO_CAPACITY binding. A plain fetch-handler class (no DurableObject base
 * import) so the workflow bundle still loads in Node tests.
 *
 * Requests are handled one at a time per instance, and state is saved after
 * every change, so counts survive evictions and redeploys.
 */
import {
  acquireCapacity,
  CAPACITY_GATES,
  capacityLimitsFromEnv,
  capacitySnapshot,
  leaveCapacity,
  releaseCapacity,
  restoreCapacityLedger,
  userCallCap,
  type CapacityCoordinatorRequest,
  type CapacityLedgerState,
} from "../lib/video-workflow/capacity";

type CoordinatorEnv = {
  VIDEO_CAPACITY_VOICE_UNITS?: string;
  VIDEO_CAPACITY_TRANSCRIPTION_SLOTS?: string;
  VIDEO_CAPACITY_RENDER_UNITS?: string;
  VIDEO_CAPACITY_MEDIA_PER_MINUTE?: string;
};

const STORAGE_KEY = "ledger";

export class VideoCapacityCoordinator {
  private ledger: CapacityLedgerState = restoreCapacityLedger(null);

  constructor(
    private readonly state: DurableObjectState,
    private readonly env: CoordinatorEnv,
  ) {
    void state.blockConcurrencyWhile(async () => {
      this.ledger = restoreCapacityLedger(await state.storage.get(STORAGE_KEY));
    });
  }

  async fetch(request: Request): Promise<Response> {
    let body: CapacityCoordinatorRequest;
    try {
      body = (await request.json()) as CapacityCoordinatorRequest;
    } catch {
      return Response.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
    }
    const now = Date.now();
    const limits = capacityLimitsFromEnv(this.env);

    if (body.op === "snapshot") {
      return Response.json({ ok: true, now, gates: capacitySnapshot(this.ledger, limits, now) });
    }
    if (body.op === "acquire") {
      if (!body.leaseId || !CAPACITY_GATES.includes(body.gate)) {
        return Response.json({ ok: false, error: "Invalid acquire." }, { status: 400 });
      }
      const mode = body.mode === "on" ? "on" : "shadow";
      const userCap = userCallCap(
        { planId: null, rank: body.rank ?? 0, voiceCalls: body.voiceCalls ?? 1 }, body.gate, limits);
      const result = acquireCapacity(this.ledger, {
        leaseId: body.leaseId, gate: body.gate, units: body.units, userId: body.userId, now, limits,
        mode, rank: body.rank ?? 0, userCap,
      });
      await this.state.storage.put(STORAGE_KEY, this.ledger);
      const event = result.granted
        ? (result.wouldWait ? "video_capacity_would_wait" : "video_capacity_acquire")
        : "video_capacity_queued";
      // A waiting step asks again every 10-60s; log only when it joins the line and when it is granted.
      if (result.granted || result.joined) {
        console.log(JSON.stringify({
          event, mode, gate: body.gate, units: body.units, rank: body.rank ?? 0, inflightUnits: result.inflightUnits,
          limit: result.limit, position: result.position, etaSeconds: result.etaSeconds,
        }));
      }
      return Response.json({ ok: true, ...result });
    }
    if (body.op === "leave") {
      const result = leaveCapacity(this.ledger, { leaseId: body.leaseId });
      await this.state.storage.put(STORAGE_KEY, this.ledger);
      return Response.json({ ok: true, ...result });
    }
    if (body.op === "release") {
      const result = releaseCapacity(this.ledger, { leaseId: body.leaseId, now });
      await this.state.storage.put(STORAGE_KEY, this.ledger);
      if (result.released) {
        console.log(JSON.stringify({ event: "video_capacity_release", gate: result.gate, heldMs: result.heldMs }));
      }
      return Response.json({ ok: true, ...result });
    }
    return Response.json({ ok: false, error: "Unknown op." }, { status: 400 });
  }
}
