/**
 * The saved-character job on the engine (R3 · C2, D11): one credit hold for
 * the whole job (the images and the voice sample, at the price the form
 * showed), the images through the provider runner, the sample through
 * ElevenLabs, then the library row is updated. The hold is settled when
 * everything was made and given back when anything failed (what was made
 * is kept, so trying again only needs the missing part).
 *
 * Every step is a Workflow step, so a replay changes nothing: the hold and
 * the settle or refund are idempotent per reference.
 */
import { refundCredits, reserveCredits, settleCredits } from "@/lib/credits/ledger";
import { estimateUsd } from "@/lib/providers/catalog";
import { seedFrom } from "@/lib/providers/adapters/shared";
import { getCharacter, finishCharacter } from "@/lib/studio/characters";
import type { Asset, ImageAsset, VoiceSampleAsset } from "./assets";
import { characterAssets, characterCredits, type CharacterRemake } from "./character-assets";
import { driveJob, iso, nowMs, type EngineDeps, type FinalProgress, type StepLike } from "./episode-jobs";
import { storeAudio, STUDIO_CREDIT_SOURCE } from "./episode-media";
import { recordDirectJob } from "./store";

export type CharacterJobInput = { kind: "character"; castId: string; userId: string; runId: string; images: boolean; voice: boolean };

export type CharacterJobResult = { ok: true; credits: number } | { ok: false; message: string };

const renderId = (input: CharacterJobInput, name: string) => `char:${input.castId}:${input.runId}:${name}`;
export const characterHoldRef = (input: Pick<CharacterJobInput, "castId" | "runId">) => `char:${input.castId}:${input.runId}`;
const errText = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 300);

type Made = { name: string; key: string; ok: boolean; message?: string };

async function makeImage(step: StepLike, deps: EngineDeps, input: CharacterJobInput, asset: ImageAsset): Promise<Made> {
  const id = renderId(input, asset.name);
  const startedAt = await step.do(`character ${asset.name} start`, async () => {
    await deps.d1.prepare("INSERT OR IGNORE INTO renders (id, user_id, episode_id, kind, status) VALUES (?, ?, NULL, 'image', 'running')").bind(id, input.userId).run();
    return nowMs(deps);
  });
  const p: FinalProgress = await driveJob(step, deps, `character ${asset.name}`, { renderId: id, request: asset.request, estimateUsd: estimateUsd(asset.request), outputKey: asset.key }, input.userId, startedAt);
  return step.do(`character ${asset.name} done`, async () => {
    const ok = p.state === "succeeded";
    const message = ok ? undefined : p.state === "refused" ? `The image model refused it: ${p.message}` : p.message;
    await deps.d1
      .prepare("UPDATE renders SET status = ?, r2_key = ?, error = ?, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ? AND status NOT IN ('succeeded', 'failed')")
      .bind(ok ? "succeeded" : "failed", ok ? asset.key : null, message ?? null, iso(deps), iso(deps), id, input.userId)
      .run();
    return { name: asset.name, key: asset.key, ok, ...(message ? { message } : {}) };
  });
}

function makeSample(step: StepLike, deps: EngineDeps, input: CharacterJobInput, asset: VoiceSampleAsset): Promise<Made> {
  return step.do(`character ${asset.name}`, async () => {
    const id = renderId(input, asset.name);
    const request = { voiceId: asset.voiceId, text: asset.text };
    if (!deps.audio) return { name: asset.name, key: asset.key, ok: false, message: "Voices aren't set up on the engine (ELEVENLABS_API_KEY)." };
    try {
      const out = await deps.audio.speech({ voiceId: asset.voiceId, text: asset.text, seed: seedFrom(asset.key) });
      await storeAudio(deps, out.audio, asset.key);
      await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: null, kind: "audio", provider: deps.audio.id, model: "voice-sample", status: "succeeded", costUsd: out.costUsd, request, r2Key: asset.key, now: deps.now });
      return { name: asset.name, key: asset.key, ok: true };
    } catch (err) {
      await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: null, kind: "audio", provider: deps.audio.id, model: "voice-sample", status: "failed", costUsd: 0, request, error: errText(err), now: deps.now });
      return { name: asset.name, key: asset.key, ok: false, message: errText(err) };
    }
  });
}

export async function runCharacterJob(step: StepLike, deps: EngineDeps, input: CharacterJobInput): Promise<CharacterJobResult> {
  const remake: CharacterRemake = { images: input.images, voice: input.voice };
  const ref = characterHoldRef(input);

  const prepared = await step.do("character hold", async (): Promise<{ ok: true; assets: Asset[]; credits: number } | { ok: false; message: string }> => {
    const c = await getCharacter(deps.d1, input.userId, input.castId);
    if (!c) return { ok: false, message: "Character not found." };
    const assets = characterAssets({ id: c.id, name: c.name, look: c.look, voiceId: c.voiceId, photoKeys: c.photoKeys }, { userId: input.userId, runId: input.runId, mediaBaseUrl: deps.mediaBaseUrl }, remake);
    if (!assets.length) return { ok: true, assets, credits: 0 };
    // Held in mock runs too, like an episode's holds (mock only makes the provider cost $0).
    const credits = characterCredits(assets);
    if (credits > 0) {
      const res = await reserveCredits(deps.d1, { userId: input.userId, reference: ref, amount: credits, source: STUDIO_CREDIT_SOURCE, lines: assets.map((a) => ({ character: a.name })) }, { now: deps.now?.() });
      if (!res.ok) return { ok: false, message: res.error };
    }
    return { ok: true, assets, credits };
  });
  if (!prepared.ok) {
    await step.do("character failed", () => finishCharacter(deps.d1, input.userId, input.castId, { ok: false, error: prepared.message }, deps.now?.()));
    return { ok: false, message: prepared.message };
  }

  // The headshot first when the full body is drawn from it; the sample alongside.
  const results = new Map<string, Promise<Made>>();
  const start = (asset: Asset): Promise<Made> => {
    const running = results.get(asset.name);
    if (running) return running;
    const job = (async (): Promise<Made> => {
      if (asset.kind === "voice_sample") return makeSample(step, deps, input, asset);
      for (const name of asset.after) {
        const before = prepared.assets.find((a) => a.name === name);
        const r = before ? await start(before) : null;
        if (r && !r.ok) return { name: asset.name, key: asset.key, ok: false, message: `Not made: it needs the ${r.name}, which failed.` };
      }
      return makeImage(step, deps, input, asset);
    })();
    results.set(asset.name, job);
    return job;
  };
  const made = await Promise.all(prepared.assets.map(start));
  const failedOne = made.find((m) => !m.ok);
  const key = (name: string) => made.find((m) => m.name === name && m.ok)?.key;

  return step.do("character done", async (): Promise<CharacterJobResult> => {
    if (failedOne) {
      if (prepared.credits > 0) await refundCredits(deps.d1, { userId: input.userId, reference: ref, reason: (failedOne.message ?? "Not made").slice(0, 300), source: STUDIO_CREDIT_SOURCE }, { now: deps.now?.() });
      // What was made is kept; the character shows what failed.
      await finishCharacter(deps.d1, input.userId, input.castId, { ok: true, headshotKey: key("headshot"), fullBodyKey: key("fullbody"), voiceSampleKey: key("voice") }, deps.now?.());
      await finishCharacter(deps.d1, input.userId, input.castId, { ok: false, error: failedOne.message ?? "Something wasn't made." }, deps.now?.());
      return { ok: false, message: failedOne.message ?? "Something wasn't made." };
    }
    if (prepared.credits > 0) await settleCredits(deps.d1, { userId: input.userId, reference: ref, source: STUDIO_CREDIT_SOURCE }, { now: deps.now?.() });
    await finishCharacter(deps.d1, input.userId, input.castId, { ok: true, headshotKey: key("headshot"), fullBodyKey: key("fullbody"), voiceSampleKey: key("voice") }, deps.now?.());
    return { ok: true, credits: prepared.credits };
  });
}
