import { stallSignal } from "./errors";

/**
 * Run one provider→R2 media transfer under a stall watchdog: it fails only
 * when no bytes move for `idleMs` (a 5MB R2 part on a ~0.5 Mbps uplink takes
 * ~80s), with a hard cap below the 9.5 min executor step limit. A slow but
 * moving transfer finishes; a stuck one fails fast with a readable reason
 * instead of a bare "operation was aborted due to timeout".
 */
export const TRANSFER_IDLE_MS = 90_000;

export async function withTransferWatchdog<T>(
  params: { label: string; maxMs: number; idleMs?: number },
  run: (watch: { signal: AbortSignal; touch: () => void }) => Promise<T>,
): Promise<T> {
  const watchdog = stallSignal({ idleMs: params.idleMs ?? TRANSFER_IDLE_MS, maxMs: params.maxMs, label: params.label });
  try {
    return await run({ signal: watchdog.signal, touch: watchdog.touch });
  } catch (error) {
    if (watchdog.signal.aborted && watchdog.signal.reason instanceof Error) throw watchdog.signal.reason;
    throw error;
  } finally {
    watchdog.dispose();
  }
}
