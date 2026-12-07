/**
 * The episode's media steps around the beats (R1a · A4–A5):
 * - assets: cast headshots and full-body images, voice samples, first frames
 * - narration (ElevenLabs with word timing), the music bed
 * - after the beats: captions from the clips' speech, voice conversion
 * - assembly: EDL → Remotion Lambda → R2
 *
 * Each runs in its own Workflow step(s). Audio problems never fail a clip:
 * a missing sample, caption or converted voice falls back to the clip's own
 * sound. Missing narration does stop assembly (the story needs it).
 */
import { isAudioError, wordsFromAlignment, type AudioOut, type TimedWord } from "@/lib/audio/elevenlabs";
import { estimateUsd } from "@/lib/providers/catalog";
import { seedFrom } from "@/lib/providers/adapters/shared";
import { billedAsset, type Asset, type ImageAsset } from "./assets";
import { refundCredits, settleCredits } from "@/lib/credits/ledger";
import { speechSeconds } from "./brief";
import type { Edl } from "./edl-types";
import { driveJob, iso, nowMs, timing, type EngineDeps, type FinalProgress, type StepLike } from "./episode-jobs";
import { mediaUrl } from "./media";
import type { EpisodePlan } from "./plan";
import { recordDirectJob, startedAssembly } from "./store";

export type RunInput = { episodeId: string; userId: string; runId: string };

/** The credit ledger source for Studio renders (episode.ts uses the same). */
export const STUDIO_CREDIT_SOURCE = "studio_render";

export type AssetResult = { name: string; key: string; ok: boolean; seconds?: number; message?: string };

const errText = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 300);

/** Audio we hold or a fixture URL, into R2. */
export async function storeAudio(deps: EngineDeps, out: AudioOut, key: string, contentType = "audio/mpeg"): Promise<void> {
  if ("url" in out) await deps.copy({ url: out.url, key, contentType });
  else await deps.save({ body: "bytes" in out ? out.bytes : out.response, key, contentType });
}

const renderId = (input: RunInput, name: string) => `${input.episodeId}:${input.runId}:${name}`;
const episodeDir = (input: RunInput) => `studio/${input.userId}/episodes/${input.episodeId}`;

async function runImageAsset(step: StepLike, deps: EngineDeps, input: RunInput, asset: ImageAsset): Promise<AssetResult> {
  const id = renderId(input, asset.name);
  const startedAt = await step.do(`asset ${asset.name} start`, async () => {
    await deps.d1
      .prepare("INSERT OR IGNORE INTO renders (id, user_id, episode_id, kind, status) VALUES (?, ?, ?, 'image', 'running')")
      .bind(id, input.userId, input.episodeId)
      .run();
    return nowMs(deps);
  });
  const p: FinalProgress = await driveJob(step, deps, `asset ${asset.name}`, { renderId: id, request: asset.request, estimateUsd: estimateUsd(asset.request), outputKey: asset.key }, input.userId, startedAt);
  return step.do(`asset ${asset.name} done`, async () => {
    const ok = p.state === "succeeded";
    const message = ok ? undefined : p.state === "refused" ? `Refused by the image model: ${p.message}` : p.message;
    // A still's hold (R2a · A5): charged when the picture exists, given back when it doesn't. Both are no-ops when nothing was held.
    if (billedAsset(asset)) {
      if (ok) await settleCredits(deps.d1, { userId: input.userId, reference: id, source: STUDIO_CREDIT_SOURCE }, { now: deps.now?.() });
      else await refundCredits(deps.d1, { userId: input.userId, reference: id, reason: (message ?? "The picture was not made").slice(0, 300), source: STUDIO_CREDIT_SOURCE }, { now: deps.now?.() });
    }
    await deps.d1
      .prepare("UPDATE renders SET status = ?, r2_key = ?, error = ?, credits_charged = CASE WHEN ? THEN credits_reserved ELSE 0 END, updated_at = ?, finished_at = ? WHERE id = ? AND user_id = ? AND status NOT IN ('succeeded', 'failed')")
      .bind(ok ? "succeeded" : "failed", ok ? asset.key : null, message ?? null, ok ? 1 : 0, iso(deps), iso(deps), id, input.userId)
      .run();
    return { name: asset.name, key: asset.key, ok, ...(message ? { message } : {}) };
  });
}

/** Cast images, voice samples and first frames; each waits for the assets it is made from. */
export async function runAssets(step: StepLike, deps: EngineDeps, input: RunInput, assets: Asset[]): Promise<Record<string, AssetResult>> {
  const running = new Map<string, Promise<AssetResult>>();
  const start = (asset: Asset): Promise<AssetResult> => {
    const existing = running.get(asset.name);
    if (existing) return existing;
    const job = (async (): Promise<AssetResult> => {
      if (asset.kind === "voice_sample") {
        return step.do(`asset ${asset.name}`, async () => {
          const id = renderId(input, asset.name);
          const request = { voiceId: asset.voiceId, text: asset.text };
          if (!deps.audio) return { name: asset.name, key: asset.key, ok: false, message: "ELEVENLABS_API_KEY is not set." };
          try {
            const out = await deps.audio.speech({ voiceId: asset.voiceId, text: asset.text, seed: seedFrom(asset.key) });
            // Seedance takes 2–30 s of reference audio.
            if (out.seconds && out.seconds < 2) throw new Error(`The voice sample is only ${out.seconds.toFixed(1)} s (2 s or more needed).`);
            await storeAudio(deps, out.audio, asset.key);
            await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "voice-sample", status: "succeeded", costUsd: out.costUsd, request, r2Key: asset.key, now: deps.now });
            return { name: asset.name, key: asset.key, ok: true, seconds: Math.round(out.seconds * 10) / 10 || undefined };
          } catch (err) {
            if (!isAudioError(err) && !(err instanceof Error)) throw err;
            await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "voice-sample", status: "failed", costUsd: 0, request, error: errText(err), now: deps.now });
            return { name: asset.name, key: asset.key, ok: false, message: errText(err) };
          }
        });
      }
      const before = await Promise.all(asset.after.map((n) => assets.find((a) => a.name === n)).filter((a): a is Asset => Boolean(a)).map(start));
      const missing = before.find((b) => !b.ok);
      if (missing) return { name: asset.name, key: asset.key, ok: false, message: `Not made: it needs ${missing.name}, which failed.` };
      return runImageAsset(step, deps, input, asset);
    })();
    running.set(asset.name, job);
    return job;
  };
  const results = await Promise.all(assets.map(start));
  return Object.fromEntries(results.map((r) => [r.name, r]));
}

// ------------------------------------------------------------------ narration
export type NarrationResult = { beatId: string; ok: boolean; key?: string; src?: string; seconds?: number; words?: TimedWord[]; message?: string };

export function narrationBeats(plan: EpisodePlan): { beatId: string; text: string; seconds: number }[] {
  if (plan.narration?.voice !== "narrator") return [];
  return plan.beats.filter((b) => b.narration?.trim()).map((b) => ({ beatId: b.id, text: b.narration!.trim(), seconds: b.seconds }));
}

export async function runNarration(step: StepLike, deps: EngineDeps, input: RunInput, plan: EpisodePlan): Promise<NarrationResult[]> {
  const voiceId = plan.narration?.voiceId;
  return Promise.all(
    narrationBeats(plan).map((n) =>
      step.do(`narration ${n.beatId}`, async (): Promise<NarrationResult> => {
        const fail = (message: string): NarrationResult => ({ beatId: n.beatId, ok: false, message });
        if (!deps.audio) return fail("ELEVENLABS_API_KEY is not set, so the narration can't be made.");
        if (!voiceId) return fail("No narrator voice: the ElevenLabs voice list is empty or can't be read.");
        const key = `${episodeDir(input)}/${n.beatId}/narration-${input.runId}.mp3`;
        const id = renderId(input, `narration-${n.beatId}`);
        // Faster only when the words don't fit the beat (never past 1.15×; ElevenLabs allows 1.2).
        const need = speechSeconds(n.text, "narration");
        const speed = need > n.seconds ? Math.min(1.15, Math.round((need / n.seconds) * 100) / 100) : 1;
        const request = { voiceId, text: n.text, speed };
        try {
          const out = await deps.audio.speech({ voiceId, text: n.text, speed, languageCode: plan.language, seed: seedFrom(`${input.episodeId}:${n.beatId}`) });
          await storeAudio(deps, out.audio, key);
          await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "narration", status: "succeeded", costUsd: out.costUsd, request, r2Key: key, now: deps.now });
          return { beatId: n.beatId, ok: true, key, src: mediaUrl(deps.mediaBaseUrl, key), seconds: Math.round(out.seconds * 1000) / 1000 || need, words: out.alignment ? wordsFromAlignment(out.alignment) : [] };
        } catch (err) {
          await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "narration", status: "failed", costUsd: 0, request, error: errText(err), now: deps.now });
          return fail(`Narration failed: ${errText(err)}`);
        }
      }),
    ),
  );
}

// ---------------------------------------------------------------------- music
export type MusicResult = { ok: boolean; src?: string; key?: string; message?: string; off?: boolean };

export function musicPrompt(plan: Pick<EpisodePlan, "musicMood" | "look" | "format">): string | null {
  const mood = plan.musicMood?.trim();
  if (!mood || /^(none|off|no music)$/i.test(mood)) return null;
  return `Instrumental ${mood.toLowerCase()} background score for a ${plan.look} ${plan.format} video. Sits under dialogue and narration: no vocals, no lyrics, steady energy, a clean ending.`;
}

export async function runMusic(step: StepLike, deps: EngineDeps, input: RunInput, plan: EpisodePlan, seconds: number): Promise<MusicResult> {
  const prompt = musicPrompt(plan);
  if (!prompt) return { ok: false, off: true };
  return step.do("music", async () => {
    if (!deps.audio) return { ok: false, message: "ELEVENLABS_API_KEY is not set; no music." };
    const key = `${episodeDir(input)}/music-${input.runId}.mp3`;
    const id = renderId(input, "music");
    try {
      const out = await deps.audio.music({ prompt, seconds });
      await storeAudio(deps, out.audio, key);
      await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "music", status: "succeeded", costUsd: out.costUsd, request: { prompt, seconds }, r2Key: key, now: deps.now });
      return { ok: true, key, src: mediaUrl(deps.mediaBaseUrl, key) };
    } catch (err) {
      await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "music", status: "failed", costUsd: 0, request: { prompt, seconds }, error: errText(err), now: deps.now });
      return { ok: false, message: `No music: ${errText(err)}` };
    }
  });
}

// ------------------------------------------------- captions, voice conversion
export async function runCaptions(step: StepLike, deps: EngineDeps, input: RunInput, plan: EpisodePlan, clips: Record<string, string>): Promise<{ words: Record<string, TimedWord[]>; warnings: string[] }> {
  const beats = plan.beats.filter((b) => b.source === "ai_video" && b.dialogue.length && clips[b.id]);
  const results = await Promise.all(
    beats.map((b) =>
      step.do(`captions ${b.id}`, async () => {
        if (!deps.audio) return { beatId: b.id, words: [] as TimedWord[], warning: "No captions for the dialogue: ELEVENLABS_API_KEY is not set." };
        const id = renderId(input, `captions-${b.id}`);
        try {
          const out = await deps.audio.transcribe({ sourceUrl: clips[b.id], languageCode: plan.language, seconds: b.seconds, expect: b.dialogue.map((l) => l.text).join(" ") });
          await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "speech-to-text", status: "succeeded", costUsd: out.costUsd, request: { beatId: b.id }, now: deps.now });
          return { beatId: b.id, words: out.words, warning: null };
        } catch (err) {
          await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "speech-to-text", status: "failed", costUsd: 0, request: { beatId: b.id }, error: errText(err), now: deps.now });
          return { beatId: b.id, words: [] as TimedWord[], warning: `No captions for beat ${b.id}: ${errText(err)}` };
        }
      }),
    ),
  );
  return { words: Object.fromEntries(results.map((r) => [r.beatId, r.words])), warnings: results.flatMap((r) => (r.warning ? [r.warning] : [])) };
}

/** Beats whose speech is re-voiced (voice lock (b)): one speaker with a chosen voice. */
export function convertBeats(plan: EpisodePlan): { beatId: string; voiceId: string; sound?: string; seconds: number }[] {
  if (plan.voiceLock !== "convert") return [];
  return plan.beats.flatMap((b) => {
    if (b.source !== "ai_video" || !b.dialogue.length) return [];
    const speakers = [...new Set(b.dialogue.map((l) => l.speaker))];
    const voiceId = speakers.length === 1 ? plan.cast.find((c) => c.id === speakers[0])?.voiceId : undefined;
    return voiceId ? [{ beatId: b.id, voiceId, seconds: b.seconds, ...(b.sound ? { sound: b.sound } : {}) }] : [];
  });
}

export async function runConversions(step: StepLike, deps: EngineDeps, input: RunInput, plan: EpisodePlan, clips: Record<string, string>): Promise<{ voices: Record<string, string>; sfx: Record<string, string>; warnings: string[] }> {
  const voices: Record<string, string> = {};
  const sfx: Record<string, string> = {};
  const warnings: string[] = [];
  const results = await Promise.all(
    convertBeats(plan)
      .filter((c) => clips[c.beatId])
      .map((c) =>
        step.do(`voice ${c.beatId}`, async () => {
          if (!deps.audio) return { beatId: c.beatId, warning: "Voices not converted: ELEVENLABS_API_KEY is not set." };
          const key = `${episodeDir(input)}/${c.beatId}/voice-${input.runId}.mp3`;
          const id = renderId(input, `voice-${c.beatId}`);
          try {
            const out = await deps.audio.convert({ voiceId: c.voiceId, sourceUrl: clips[c.beatId], seed: seedFrom(`${input.episodeId}:${c.beatId}`) });
            await storeAudio(deps, out.audio, key);
            let effects: string | undefined;
            let cost = out.costUsd;
            if (c.sound) {
              // The conversion keeps only the voice: the scene's sound comes back as effects.
              const fxKey = `${episodeDir(input)}/${c.beatId}/sfx-${input.runId}.mp3`;
              try {
                const fx = await deps.audio.effects({ text: c.sound, seconds: c.seconds });
                await storeAudio(deps, fx.audio, fxKey);
                effects = mediaUrl(deps.mediaBaseUrl, fxKey);
                cost += fx.costUsd;
              } catch {
                effects = undefined;
              }
            }
            await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "voice-convert", status: "succeeded", costUsd: cost, request: { beatId: c.beatId, voiceId: c.voiceId }, r2Key: key, now: deps.now });
            return { beatId: c.beatId, voice: mediaUrl(deps.mediaBaseUrl, key), ...(effects ? { sfx: effects } : {}) };
          } catch (err) {
            await recordDirectJob(deps.d1, { renderId: id, userId: input.userId, episodeId: input.episodeId, kind: "audio", provider: deps.audio.id, model: "voice-convert", status: "failed", costUsd: 0, request: { beatId: c.beatId, voiceId: c.voiceId }, error: errText(err), now: deps.now });
            return { beatId: c.beatId, warning: `Beat ${c.beatId} keeps its own voice: ${errText(err)}` };
          }
        }),
      ),
  );
  for (const r of results) {
    if ("voice" in r && r.voice) voices[r.beatId] = r.voice;
    if ("sfx" in r && r.sfx) sfx[r.beatId] = r.sfx;
    if ("warning" in r && r.warning) warnings.push(r.warning);
  }
  return { voices, sfx, warnings };
}

// ------------------------------------------------------------------- assembly
export type AssemblyResult = { ok: true; key: string } | { ok: false; message: string };

export async function runAssembly(step: StepLike, deps: EngineDeps, input: RunInput, edl: Edl, assemblyRenderId: string): Promise<AssemblyResult> {
  const key = `${episodeDir(input)}/final-${input.runId}.mp4`;
  const outName = `${(edl.title || "creatvid").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "creatvid"}.mp4`;
  const started = await step.do("assembly start", async () => {
    const prior = await startedAssembly(deps.d1, assemblyRenderId, input.userId);
    if (prior) return { ok: true as const, handle: JSON.parse(prior.request).handle, at: nowMs(deps) };
    try {
      const handle = await deps.assembler.start(edl, outName);
      await recordDirectJob(deps.d1, {
        renderId: assemblyRenderId, userId: input.userId, episodeId: input.episodeId, kind: "episode", provider: deps.assembler.id === "lambda" ? "remotion" : "mock",
        model: "StudioEpisode", status: "running", costUsd: 0, request: { handle, seconds: edl.seconds }, externalId: handle.kind === "lambda" ? handle.renderId : `mock-${assemblyRenderId}`, now: deps.now,
      });
      return { ok: true as const, handle, at: nowMs(deps) };
    } catch (err) {
      if ((err as { name?: string })?.name === "AssemblyBusy") throw err; // the step retries
      return { ok: false as const, message: `Assembly could not start: ${errText(err)}` };
    }
  });
  if (!started.ok) return { ok: false, message: started.message };
  const t = timing(deps);
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let i = 0; i < 40; i++) {
    const r = await step.do(`assembly #${i}`, async (): Promise<{ done: true; result: AssemblyResult } | { done: false }> => {
      const sliceEnd = nowMs(deps) + t.sliceMs;
      for (;;) {
        const p = await deps.assembler.progress(started.handle);
        if (p.state === "done") {
          await deps.copy({ url: p.url, key, contentType: "video/mp4" });
          return { done: true, result: { ok: true, key } };
        }
        if (p.state === "failed") return { done: true, result: { ok: false, message: p.message } };
        if (nowMs(deps) - started.at > t.abandonAfterMs) return { done: true, result: { ok: false, message: "Assembly took over an hour." } };
        if (nowMs(deps) + t.pollMs >= sliceEnd) return { done: false };
        await wait(t.pollMs);
      }
    });
    if (r.done) return r.result;
  }
  return { ok: false, message: "Assembly took too long." };
}
