import type { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

type ElevenLabsClientOptions = NonNullable<ConstructorParameters<typeof ElevenLabsClient>[0]>;

/**
 * The ElevenLabs SDK is ~6 MB. Imported at module load, it alone cost ~415 ms
 * of the executor Worker's startup and pushed it past Cloudflare's startup
 * CPU limit (deploy error 10021). Load it on first use instead: every caller
 * is already async, and only the first call in an isolate pays the load.
 * Keep every SDK import in lib/ type-only or behind this function: a single
 * static value import brings the startup cost back.
 */
export async function createElevenLabsClient(options: ElevenLabsClientOptions): Promise<ElevenLabsClient> {
  const { ElevenLabsClient: Client } = await import("@elevenlabs/elevenlabs-js");
  return new Client(options);
}
