/**
 * ElevenLabs for the Studio engine (R1a · A4): narration with word timing,
 * character voice samples, voice conversion, speech-to-text for captions,
 * the music bed and sound effects. Plain fetch, so it runs in the engine
 * Worker (the SDK is ~6 MB and once pushed a Worker past its startup limit).
 *
 * API facts (checked 2026-12-06 against the API reference and SDK 2.43 types):
 * - TTS with timestamps: POST /v1/text-to-speech/{voice}/with-timestamps,
 *   JSON {text, model_id, voice_settings{speed…}, seed, language_code}; reply
 *   JSON {audio_base64, alignment{characters, character_start_times_seconds,
 *   character_end_times_seconds}}. language_code is not taken by multilingual_v2.
 * - Speech-to-speech: POST /v1/speech-to-speech/{voice}, multipart: audio
 *   (file), model_id, remove_background_noise, seed; reply = audio bytes.
 *   Whether a video file is accepted as `audio` is NOT documented: the lab
 *   checks it, and a failure keeps the clip's own voice.
 * - Speech-to-text: POST /v1/speech-to-text, multipart: model_id, file or
 *   cloud_storage_url (audio and video), timestamps_granularity; reply words[]
 *   {text, start, end, type}.
 * - Music: POST /v1/music, JSON {prompt, music_length_ms 3000–600000,
 *   model_id, force_instrumental}; reply = audio bytes.
 * - Sound effects: POST /v1/sound-generation, JSON {text, duration_seconds
 *   0.5–30, prompt_influence}; reply = audio bytes.
 */
import type { FetchLike } from "@/lib/providers/types";

export const ELEVEN_BASE_URL = "https://api.elevenlabs.io";
/** Narration and voice samples: the endpoint's default model, with timestamps on every voice. */
export const NARRATION_MODEL = "eleven_multilingual_v2";
export const STS_MODEL = "eleven_multilingual_sts_v2";
export const STT_MODEL = "scribe_v2";
export const MUSIC_MODEL = "music_v1";
/** Most a clip may weigh before voice conversion is skipped (the file is held in memory to upload). */
export const MAX_CONVERT_BYTES = 40 * 1024 * 1024;

/**
 * Rough USD per call for the lab's cost log and the daily cap. ElevenLabs
 * bills against the plan's quota, so these are estimates from plan rates,
 * replaced once the lab has real numbers.
 */
export const AUDIO_USD = {
  speechPer1kChars: 0.15,
  convertPerMinute: 0.3,
  transcribePerHour: 0.4,
  musicPerMinute: 0.8,
  effectsPerCall: 0.02,
} as const;

export type Alignment = { characters: string[]; starts: number[]; ends: number[] };
export type TimedWord = { text: string; start: number; end: number };

/** Audio to store: bytes in hand, a response to stream, or a URL to copy (mock fixtures). */
export type AudioOut = { bytes: Uint8Array } | { response: Response } | { url: string };

export type SpeechOut = { audio: AudioOut; alignment: Alignment | null; seconds: number; costUsd: number };

export interface AudioClient {
  readonly id: "elevenlabs" | "mock";
  speech(req: { voiceId: string; text: string; languageCode?: string; speed?: number; seed?: number }): Promise<SpeechOut>;
  /** Re-voices the speech in a clip (voice lock (b)). */
  convert(req: { voiceId: string; sourceUrl: string; seed?: number }): Promise<{ audio: AudioOut; costUsd: number }>;
  /** Word timing of the speech in a clip or audio file. `expect` only helps the mock. */
  transcribe(req: { sourceUrl: string; languageCode?: string; seconds: number; expect?: string }): Promise<{ words: TimedWord[]; costUsd: number }>;
  music(req: { prompt: string; seconds: number }): Promise<{ audio: AudioOut; costUsd: number }>;
  effects(req: { text: string; seconds: number }): Promise<{ audio: AudioOut; costUsd: number }>;
}

export class AudioError extends Error {
  constructor(message: string, readonly kind: "config" | "http" | "empty" | "too_big", readonly status?: number) {
    super(message);
    this.name = "AudioError";
  }
}

export const isAudioError = (err: unknown): err is AudioError => err instanceof AudioError || (err as { name?: string })?.name === "AudioError";

const round = (n: number) => Math.round(n * 10_000) / 10_000;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Words with their times from a TTS character alignment, shifted by `offset` seconds. */
export function wordsFromAlignment(al: Alignment, offset = 0): TimedWord[] {
  const words: TimedWord[] = [];
  let cur: TimedWord | null = null;
  al.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (cur) words.push(cur);
      cur = null;
      return;
    }
    const start = (al.starts[i] ?? 0) + offset;
    const end = (al.ends[i] ?? al.starts[i] ?? 0) + offset;
    if (!cur) cur = { text: ch, start, end };
    else {
      cur.text += ch;
      cur.end = end;
    }
  });
  if (cur) words.push(cur);
  return words.map((w) => ({ text: w.text, start: round(w.start), end: round(w.end) }));
}

/** An even, made-up alignment for the mock (2.5 words a second). */
export function evenAlignment(text: string, wordsPerSecond = 2.5): Alignment {
  const characters: string[] = [];
  const starts: number[] = [];
  const ends: number[] = [];
  let t = 0;
  const words = text.trim().split(/\s+/).filter(Boolean);
  words.forEach((w, wi) => {
    const len = 1 / wordsPerSecond;
    for (let i = 0; i < w.length; i++) {
      characters.push(w[i]);
      starts.push(round(t + (len * i) / w.length));
      ends.push(round(t + (len * (i + 1)) / w.length));
    }
    t += len;
    if (wi < words.length - 1) {
      characters.push(" ");
      starts.push(round(t));
      ends.push(round(t));
    }
  });
  return { characters, starts, ends };
}

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function failure(res: Response, what: string): Promise<AudioError> {
  const detail = (await res.text().catch(() => "")).slice(0, 300);
  const kind = res.status === 401 || res.status === 403 ? "config" : "http";
  return new AudioError(`ElevenLabs ${what} failed (HTTP ${res.status})${detail ? `: ${detail}` : "."}`, kind, res.status);
}

export function elevenLabs(config: { apiKey: string; fetch?: FetchLike; baseUrl?: string }): AudioClient {
  if (!config.apiKey.trim()) throw new AudioError("ELEVENLABS_API_KEY is not set.", "config");
  const fetchImpl: FetchLike = config.fetch ?? ((input, init) => fetch(input, init));
  const base = (config.baseUrl ?? ELEVEN_BASE_URL).replace(/\/$/, "");
  const key = { "xi-api-key": config.apiKey.trim() };
  const json = { ...key, "Content-Type": "application/json" };

  async function audioPost(path: string, body: unknown, what: string): Promise<Response> {
    const res = await fetchImpl(`${base}${path}`, { method: "POST", headers: json, body: JSON.stringify(body) });
    if (!res.ok || !res.body) throw await failure(res, what);
    return res;
  }

  return {
    id: "elevenlabs",

    async speech({ voiceId, text, languageCode, speed, seed }) {
      const res = await fetchImpl(`${base}/v1/text-to-speech/${encodeURIComponent(voiceId)}/with-timestamps?output_format=mp3_44100_128`, {
        method: "POST",
        headers: json,
        body: JSON.stringify({
          text,
          model_id: NARRATION_MODEL,
          ...(speed && speed !== 1 ? { voice_settings: { speed: clamp(speed, 0.7, 1.2) } } : {}),
          ...(seed !== undefined ? { seed } : {}),
          // multilingual_v2 detects the language itself and refuses language_code.
          ...(languageCode && !NARRATION_MODEL.includes("multilingual_v2") ? { language_code: languageCode } : {}),
        }),
      });
      if (!res.ok) throw await failure(res, "speech");
      const data = (await res.json()) as { audio_base64?: string; alignment?: Record<string, unknown> | null };
      if (!data.audio_base64) throw new AudioError("ElevenLabs returned no audio.", "empty");
      const a = data.alignment;
      const alignment: Alignment | null =
        a && Array.isArray(a.characters)
          ? { characters: a.characters as string[], starts: (a.character_start_times_seconds as number[]) ?? [], ends: (a.character_end_times_seconds as number[]) ?? [] }
          : null;
      const seconds = alignment?.ends.length ? alignment.ends[alignment.ends.length - 1] : 0;
      return { audio: { bytes: decodeBase64(data.audio_base64) }, alignment, seconds, costUsd: round((text.length / 1000) * AUDIO_USD.speechPer1kChars) };
    },

    async convert({ voiceId, sourceUrl, seed }) {
      const src = await fetchImpl(sourceUrl);
      if (!src.ok) throw new AudioError(`Could not read the clip for voice conversion (HTTP ${src.status}).`, "http", src.status);
      const size = Number(src.headers.get("content-length"));
      if (Number.isFinite(size) && size > MAX_CONVERT_BYTES) throw new AudioError("The clip is too large to convert its voice.", "too_big");
      const blob = await src.blob();
      if (blob.size > MAX_CONVERT_BYTES) throw new AudioError("The clip is too large to convert its voice.", "too_big");
      const form = new FormData();
      form.append("audio", blob, /\.mp3(\?|$)/i.test(sourceUrl) ? "speech.mp3" : "clip.mp4");
      form.append("model_id", STS_MODEL);
      form.append("remove_background_noise", "true");
      if (seed !== undefined) form.append("seed", String(seed));
      const res = await fetchImpl(`${base}/v1/speech-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, { method: "POST", headers: key, body: form });
      if (!res.ok || !res.body) throw await failure(res, "voice conversion");
      // About 128 kbit/s in, so the clip's length is roughly its size; the lab logs the real minutes.
      return { audio: { response: res }, costUsd: round(((blob.size * 8) / 128_000 / 60) * AUDIO_USD.convertPerMinute) };
    },

    async transcribe({ sourceUrl, languageCode, seconds }) {
      const form = new FormData();
      form.append("model_id", STT_MODEL);
      form.append("cloud_storage_url", sourceUrl);
      form.append("timestamps_granularity", "word");
      form.append("tag_audio_events", "false");
      form.append("diarize", "false");
      if (languageCode) form.append("language_code", languageCode.split("-")[0]);
      const res = await fetchImpl(`${base}/v1/speech-to-text`, { method: "POST", headers: key, body: form });
      if (!res.ok) throw await failure(res, "speech-to-text");
      const data = (await res.json()) as { words?: { text?: string; start?: number; end?: number; type?: string }[] };
      const words = (data.words ?? [])
        .filter((w) => w.type === "word" && typeof w.text === "string" && typeof w.start === "number")
        .map((w) => ({ text: w.text!.trim(), start: round(w.start!), end: round(typeof w.end === "number" ? w.end : w.start!) }))
        .filter((w) => w.text);
      return { words, costUsd: round((seconds / 3600) * AUDIO_USD.transcribePerHour) };
    },

    async music({ prompt, seconds }) {
      const ms = clamp(Math.round(seconds * 1000), 3000, 600_000);
      const res = await audioPost(`/v1/music?output_format=mp3_44100_128`, { prompt, music_length_ms: ms, model_id: MUSIC_MODEL, force_instrumental: true }, "music");
      return { audio: { response: res }, costUsd: round((ms / 60_000) * AUDIO_USD.musicPerMinute) };
    },

    async effects({ text, seconds }) {
      const res = await audioPost(`/v1/sound-generation?output_format=mp3_44100_128`, { text, duration_seconds: clamp(seconds, 0.5, 30), prompt_influence: 0.5 }, "sound effects");
      return { audio: { response: res }, costUsd: AUDIO_USD.effectsPerCall };
    },
  };
}

/**
 * $0 audio for tests and PROVIDER_MODE=mock. Outputs point at fixture files
 * (voice.mp3, music.mp3, sfx.mp3); timing is made up at 2.5 words a second.
 * A text containing [mock:audio-fail] fails.
 */
export function mockAudio(config: { fixtureBaseUrl: string }): AudioClient {
  const base = config.fixtureBaseUrl.replace(/\/$/, "");
  const fail = (text: string) => {
    if (text.includes("[mock:audio-fail]")) throw new AudioError("mock: audio failed", "http", 500);
  };
  return {
    id: "mock",
    async speech({ text }) {
      fail(text);
      const alignment = evenAlignment(text);
      return { audio: { url: `${base}/voice.mp3` }, alignment, seconds: alignment.ends.at(-1) ?? 0, costUsd: 0 };
    },
    async convert({ sourceUrl }) {
      fail(sourceUrl);
      return { audio: { url: `${base}/voice.mp3` }, costUsd: 0 };
    },
    async transcribe({ expect = "", sourceUrl }) {
      fail(sourceUrl);
      return { words: wordsFromAlignment(evenAlignment(expect, 2.2), 0.3), costUsd: 0 };
    },
    async music({ prompt }) {
      fail(prompt);
      return { audio: { url: `${base}/music.mp3` }, costUsd: 0 };
    },
    async effects({ text }) {
      fail(text);
      return { audio: { url: `${base}/sfx.mp3` }, costUsd: 0 };
    },
  };
}
