/**
 * Provider gate: one Durable Object ("global") counts provider jobs in flight
 * so the engine never goes over a provider's limit (Loopling: 10 per account,
 * we use 8). Holder = render id, so acquire/release are idempotent. A holder
 * older than STALE_MS is dropped (a leaked slot can't block a provider for
 * good; the engine gives up on a job after an hour anyway).
 *
 * A plain fetch-handler class (no DurableObject base import), like the
 * capacity coordinator, so it loads in Node tests.
 */
import type { Gate } from "@/lib/providers/jobs";
import type { ProviderId } from "@/lib/providers/types";

export const STALE_MS = 2 * 3600_000;
type Ledger = Record<string, Record<string, number>>;
type GateRequest = { op: "acquire" | "release" | "snapshot"; provider?: ProviderId; holder?: string; limit?: number };

/** Pure ledger step, shared by the Durable Object and tests. */
export function applyGate(ledger: Ledger, req: GateRequest, nowMs: number): { ledger: Ledger; ok: boolean } {
  if (req.op === "snapshot" || !req.provider || !req.holder) return { ledger, ok: true };
  const held = { ...(ledger[req.provider] ?? {}) };
  for (const [h, at] of Object.entries(held)) if (nowMs - at > STALE_MS) delete held[h];
  if (req.op === "release") {
    delete held[req.holder];
    return { ledger: { ...ledger, [req.provider]: held }, ok: true };
  }
  if (req.holder in held) return { ledger: { ...ledger, [req.provider]: held }, ok: true };
  if (Object.keys(held).length >= (req.limit ?? Infinity)) return { ledger: { ...ledger, [req.provider]: held }, ok: false };
  held[req.holder] = nowMs;
  return { ledger: { ...ledger, [req.provider]: held }, ok: true };
}

export class ProviderGateObject {
  private ledger: Ledger = {};

  constructor(private readonly state: DurableObjectState) {
    void state.blockConcurrencyWhile(async () => {
      this.ledger = (await state.storage.get<Ledger>("ledger")) ?? {};
    });
  }

  async fetch(request: Request): Promise<Response> {
    const body = (await request.json().catch(() => null)) as GateRequest | null;
    if (!body?.op) return Response.json({ ok: false, error: "bad request" }, { status: 400 });
    const next = applyGate(this.ledger, body, Date.now());
    if (next.ledger !== this.ledger) {
      this.ledger = next.ledger;
      await this.state.storage.put("ledger", this.ledger);
    }
    return Response.json(body.op === "snapshot" ? { ok: true, ledger: this.ledger } : { ok: next.ok });
  }
}

/** Gate client for the runner, backed by the Durable Object. */
export function durableGate(ns: DurableObjectNamespace, limits: Record<ProviderId, number>): Gate {
  const stub = () => ns.get(ns.idFromName("global"));
  const call = async (req: GateRequest) => {
    const res = await stub().fetch("https://gate/", { method: "POST", body: JSON.stringify(req) });
    if (!res.ok) throw new Error(`Provider gate error ${res.status}`);
    return ((await res.json()) as { ok: boolean }).ok;
  };
  return {
    acquire: (provider, holder) => call({ op: "acquire", provider, holder, limit: limits[provider] }),
    release: async (provider, holder) => {
      await call({ op: "release", provider, holder });
    },
  };
}
