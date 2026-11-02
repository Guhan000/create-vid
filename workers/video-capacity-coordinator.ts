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
  capacityLimitsFromEnv,
  capacitySnapshot,
  releaseCapacity,
  restoreCapacityLedger,
  type CapacityCoordinatorRequest,
  type CapacityLedgerState,
} from "../lib/video-workflow/capacity";

type CoordinatorEnv = {
  VIDEO_CAPACITY_VOICE_UNITS?: string;
  VIDEO_CAPACITY_TRANSCRIPTION_SLOTS?: string;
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
      if (!body.leaseId || !limits[body.gate]) {
        return Response.json({ ok: false, error: "Invalid acquire." }, { status: 400 });
      }
      const result = acquireCapacity(this.ledger, {
        leaseId: body.leaseId, gate: body.gate, units: body.units, userId: body.userId, now, limits,
      });
      await this.state.storage.put(STORAGE_KEY, this.ledger);
      console.log(JSON.stringify({
        event: result.wouldWait ? "video_capacity_would_wait" : "video_capacity_acquire",
        gate: body.gate, units: body.units, inflightUnits: result.inflightUnits, limit: result.limit,
        etaSeconds: result.etaSeconds,
      }));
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
