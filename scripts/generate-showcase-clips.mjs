#!/usr/bin/env node
/**
 * Owner-run: the landing + dashboard showcase clips (see scripts/showcase/slots.mjs).
 *
 * Builds each clip from CreatVid's own building blocks, at the length the
 * slot needs (5–10 s) instead of a 30 s render:
 *   FLUX 2 Max stills · p-video-2-pro (1080p) · p-video-2-pro-avatar (1080p,
 *   lip-synced) · Kling 4.0 (1080p) · Pexels stock · ElevenLabs v3 voice +
 *   scribe word timings · the real caption styles, transitions, image motion
 *   and music, rendered by the real composition (remotion/MainVideo, v2).
 *
 *   node scripts/generate-showcase-clips.mjs list                          # slots, cost, status
 *   node --env-file=.env.prod scripts/generate-showcase-clips.mjs make hero-ugc
 *   node --env-file=.env.prod scripts/generate-showcase-clips.mjs make --group hero
 *   node --env-file=.env.prod scripts/generate-showcase-clips.mjs make --all
 *   ... --variant b        the slot's second creative direction
 *   ... --reuse-stills     keep this slot's current stills, redo voice/motion/render
 *   ... --dry-run          print prompts and cost, no paid calls
 *   ... --mock             free end-to-end test with stand-in media (nothing uploaded)
 *   node scripts/generate-showcase-clips.mjs upload [ids… | --group G | --all]   # → assets/showcase/…
 *   node scripts/generate-showcase-clips.mjs panel                        # compress the dashboard preview videos (free)
 *
 * Keys used (never printed): REPLICATE_API_TOKEN, ELEVENLABS_API_KEY, PEXELS_API_KEY (stock only).
 * Files: tmp/showcase/work/<slot>/ (stills, voice, clips, render) and
 * tmp/showcase/final/ (what gets uploaded). Every make moves the previous take
 * to tmp/showcase/backup/ first.
 */
import dns from "node:dns";
import net from "node:net";
import http from "node:http";
import { spawnSync } from "node:child_process";
import { createReadStream, existsSync, readdirSync, statSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, extname, join, resolve } from "node:path";
import { loadScriptModule } from "./load-script-module.mjs";
import { ASSET_BASE, isLive, putR2Object } from "./r2-upload.mjs";
import { GROUP_PATHS, PRESENTER, SLOTS } from "./showcase/slots.mjs";

net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

// Mock runs live apart so a stand-in clip can never be uploaded by mistake.
const OUT = resolve(process.argv.includes("--mock") ? "tmp/showcase-mock" : "tmp/showcase");
const WORK = join(OUT, "work");
const FINAL = join(OUT, "final");
const BACKUP = join(OUT, "backup");
const FPS = 30;
const RENDER_SCALE = 2 / 3; // 1080-wide compositions → 720p files

/** Faceless voice catalog (app/dashboard/components/faceless/constants.ts VOICE_OPTIONS). */
const VOICES = {
  v1: "hpp4J3VqNfWAUOO0d1Us", v2: "pNInz6obpgDQGcFmaJgB", v3: "TX3LPaxmHKxFdv7VOQHJ", v4: "EXAVITQu4vr4xnSDxMaL",
  v5: "nPczCjzI2devNBz1zQrb", v6: "FGY2WhTYpPnrIDTdsKH5", v7: "cjVigY5qzO86Huf0OWal", v8: "IKne3meq5aSn9XLyUdCD",
  v9: "JBFqnCBsd6RMkjVDRZzb", v10: "Xb7hH8MSUJpSbSDYk0k2", v11: "XrExE9yKIg1WjnnlVkGX", v12: "bIHbv24MWmeRgasZH58o",
  v13: "cgSgspJ2msm6clMCkdW9", v14: "pFZP5JQG7iQjIQuC4Bku", v15: "N2lVS1w4EtoT3dr4eOWO", v16: "SAz9YHcvj6GT2YYXdXww",
};

/** Provider prices (lib/billing/provider-prices.ts), for the estimate only. */
const PRICE = { flux: 0.07, pvideo1080: 0.045, avatar1080: 0.06, kling1080: 0.235, seedance1080: 0.45, voice: 0.02 };

const IMAGE_QUALITY =
  "Ultra-detailed and razor sharp, bright and well exposed, rich vivid color, high-end cinematic quality, one clear subject. No text, no letters, no logos, no watermark, no border.";

/* ── CLI ──────────────────────────────────────────────────────────── */

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(name);
const option = (name) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : undefined;
};
const positional = rest.filter((arg, i) => !arg.startsWith("--") && !rest[i - 1]?.match(/^--(group|variant)$/));
const DRY = flag("--dry-run");
const MOCK = flag("--mock");

function usage(message) {
  if (message) console.error(message);
  console.error(
    "Usage: scripts/generate-showcase-clips.mjs <list | make <ids…|--group G|--all> [--variant b] [--reuse-stills] [--dry-run] [--mock] | upload <ids…|--group G|--all> | panel>",
  );
  process.exit(1);
}

function pickSlots() {
  if (flag("--all")) return SLOTS;
  const group = option("--group");
  if (group) {
    const list = SLOTS.filter((s) => s.group === group);
    if (!list.length) usage(`Unknown group "${group}". Groups: ${[...new Set(SLOTS.map((s) => s.group))].join(", ")}`);
    return list;
  }
  if (!positional.length) usage("Name slot ids, or use --group / --all.");
  return positional.map((id) => SLOTS.find((s) => s.id === id) ?? usage(`Unknown slot "${id}". Run "list" to see them.`));
}

/** Slot fields with the chosen variant's content and overrides merged in. */
function resolveSlot(slot, variant) {
  const v = slot.variants[variant];
  if (!v) usage(`Slot ${slot.id} has no variant "${variant}".`);
  return { ...slot, ...v, variant };
}

function estimate(s) {
  const shots = s.shots?.length ?? 1;
  switch (s.kind) {
    case "scenes": return shots * (PRICE.flux + Math.max(5, Math.ceil(s.seconds / shots) + 1) * PRICE.pvideo1080) + PRICE.voice;
    case "moving": return shots * PRICE.flux * (1 + (s.also?.length ?? 0)) + PRICE.voice;
    case "stock": return PRICE.voice;
    case "avatar": return PRICE.flux + (s.seconds + 1) * PRICE.avatar1080 + PRICE.voice;
    case "film": return PRICE.flux + Math.max(5, s.seconds) * PRICE.pvideo1080 + PRICE.voice;
    case "clip": return s.model?.startsWith("bytedance/seedance")
      ? PRICE.flux + Math.max(4, s.seconds) * PRICE.seedance1080
      : PRICE.flux + Math.max(3, s.seconds) * PRICE.kling1080;
    default: return 0;
  }
}

/* ── Small helpers ────────────────────────────────────────────────── */

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
  if (r.status !== 0) throw new Error(`${cmd} failed: ${r.stderr.toString().trim().split("\n").slice(-3).join(" ")}`);
  return r.stdout.toString();
}
const ffmpeg = (args) => run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]);
function duration(file) {
  return Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).trim());
}
function hasAudio(file) {
  return run("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", file]).trim().length > 0;
}
function need(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name} (node --env-file=.env.prod …). It is never printed.`);
  return value;
}
async function download(url, file, headers = {}) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`download ${response.status} for ${url.slice(0, 80)}`);
  await writeFile(file, Buffer.from(await response.arrayBuffer()));
  return file;
}
const dims = (aspect) => ({ "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080] })[aspect];

/* ── Providers ────────────────────────────────────────────────────── */

async function replicate(model, input) {
  const token = need("REPLICATE_API_TOKEN");
  let p = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=60" },
    body: JSON.stringify({ input }),
  }).then((r) => r.json());
  while (["starting", "processing"].includes(p.status)) {
    await new Promise((done) => setTimeout(done, 3000));
    p = await fetch(p.urls.get, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
  }
  if (p.status !== "succeeded") throw new Error(`${model}: ${p.error ?? p.detail ?? p.status}`);
  return Array.isArray(p.output) ? p.output[0] : p.output;
}

/** Local file → HTTPS URL a model can read (Replicate's file store). */
async function hostFile(file, type) {
  const form = new FormData();
  form.append("content", new Blob([await readFile(file)], { type }), basename(file));
  const r = await fetch("https://api.replicate.com/v1/files", {
    method: "POST", headers: { Authorization: `Bearer ${need("REPLICATE_API_TOKEN")}` }, body: form,
  }).then((x) => x.json());
  if (!r?.urls?.get) throw new Error(`file upload failed: ${r?.detail ?? "no url"}`);
  return r.urls.get;
}

const MOCK_POSTERS = ["full-ai-1", "full-ai-3", "stock-sample", "avatar", "talking-character1", "talking-character", "ai-film", "ai-clip"];
const MOCK_VIDEOS = ["full-ai-1", "full-ai-3", "avatar", "talking-character1", "stock-sample"];
let mockN = 0;

/** FLUX 2 Max still (same input shape as lib/replicate/flux-schnell.ts buildFluxInput). */
async function still(prompt, aspect, file) {
  if (MOCK) {
    const name = MOCK_POSTERS[mockN++ % MOCK_POSTERS.length];
    const src = await download(`${ASSET_BASE}/landing-sample/${name}.webp`, `${file}.src.webp`);
    const [w, h] = dims(aspect);
    ffmpeg(["-i", src, "-vf", `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`, file]);
    return { file, url: null };
  }
  const resolution = process.env.VIDEO_FLUX2_RESOLUTION?.trim();
  const input = {
    prompt, aspect_ratio: aspect, output_format: "png",
    ...(resolution ? { resolution, output_quality: 95 } : {}),
  };
  let url;
  try {
    url = await replicate("black-forest-labs/flux-2-max", input);
  } catch (error) {
    // FLUX's filter sometimes flags harmless drama (a sinking ship, a storm).
    // Like the pipeline's "safe-max" fallback, retry once with tolerance 5.
    if (!/E005|sensitive/i.test(String(error))) throw error;
    console.log("\n  image flagged by the safety filter, retrying with the pipeline's relaxed setting …");
    url = await replicate("black-forest-labs/flux-2-max", { ...input, safety_tolerance: 5 });
  }
  await download(url, file);
  return { file, url };
}

async function mockClip(aspect, seconds, file, kindHint = 0) {
  const name = MOCK_VIDEOS[(mockN++ + kindHint) % MOCK_VIDEOS.length];
  const src = `${file}.src.mp4`;
  if (!existsSync(src)) await download(`${ASSET_BASE}/landing-sample/${name}.mp4`, src);
  const [w, h] = dims(aspect);
  ffmpeg(["-stream_loop", "-1", "-i", src, "-t", String(seconds), "-vf", `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},fps=24`,
    "-c:v", "libx264", "-crf", "20", "-an", file]);
  return file;
}

async function pvideo(pruna, imageUrl, motion, seconds, aspect, file, withAudio) {
  if (MOCK) return mockClip(aspect, seconds, file);
  const input = pruna.buildPVideo2ProInput({
    prompt: motion, imageUrl, durationSeconds: Math.max(5, Math.min(15, Math.round(seconds))), aspect,
    seed: Math.floor(Math.random() * 2_000_000_000),
  });
  // Showcase quality: 1080p directly (the pipeline renders 768p and upscales Ultra).
  input.resolution = "1080p";
  if (withAudio === false) delete input.save_audio;
  return download(await replicate(pruna.P_VIDEO_2_PRO_MODEL_ID, input), file);
}

async function avatar(pruna, imageUrl, audioFile, aspect, file) {
  if (MOCK) return mockClip(aspect, duration(audioFile), file, 2);
  const audioUrl = await hostFile(audioFile, "audio/mpeg");
  const input = pruna.buildPVideo2ProAvatarInput({
    imageUrl, speech: { kind: "audio", audioUrl }, prompt: PRESENTER, resolution: "1080p",
    seed: Math.floor(Math.random() * 2_000_000_000),
  });
  return download(await replicate(pruna.P_VIDEO_2_PRO_AVATAR_MODEL_ID, input), file);
}

const DEFAULT_CLIP_MODEL = "kwaivgi/kling-v4.0";

/** AI Clip: any model from lib/ai-clip/models.ts (Kling 4.0 by default; a slot can pick Seedance 2.0), built exactly as the product builds it. */
async function aiClip(models, modelId, imageUrl, motion, seconds, aspect, file) {
  if (MOCK) return mockClip(aspect, seconds, file, 1);
  const model = models.AI_CLIP_MODELS.find((m) => m.id === modelId);
  if (!model) throw new Error(`AI Clip model "${modelId}" not found in lib/ai-clip/models.ts`);
  const input = model.buildInput({
    prompt: motion, seconds: Math.max(model.minSeconds, Math.min(model.maxSeconds, seconds)), resolution: "1080p",
    aspect, startUrl: imageUrl, endUrl: null, referenceUrls: [], seed: Math.floor(Math.random() * 2_000_000_000),
  });
  return download(await replicate(model.id, input), file);
}

/** Pexels footage, like lib/stock-video/pexels.ts: right orientation, ≥ the needed length, sharpest sensible file. */
async function stockClip(query, aspect, seconds, file) {
  if (MOCK) return mockClip(aspect, seconds, file, 4);
  const orientation = aspect === "9:16" ? "portrait" : aspect === "16:9" ? "landscape" : "square";
  const key = need("PEXELS_API_KEY");
  const res = await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=${orientation}&size=large&per_page=20`, {
    headers: { Authorization: key },
  }).then((r) => r.json());
  const target = 1080;
  let best = null;
  for (const video of res.videos ?? []) {
    if (video.duration < seconds) continue;
    for (const f of video.video_files ?? []) {
      if (f.file_type !== "video/mp4" || !f.width || !f.height) continue;
      const short = Math.min(f.width, f.height);
      const right = orientation === "portrait" ? f.height > f.width : orientation === "landscape" ? f.width > f.height : Math.abs(f.width - f.height) < 50;
      const score = (right ? 1000 : 0) - Math.abs(short - target) / 10;
      if (!best || score > best.score) best = { score, link: f.link };
    }
  }
  if (!best) throw new Error(`No Pexels ${orientation} footage for "${query}" of ${seconds}s+. Try another query.`);
  return download(best.link, file);
}

/**
 * fetch that waits and retries when the provider is busy (429) or briefly
 * down (500/502/503/504): 3 more tries after 5 s, 15 s and 30 s.
 * `makeInit` builds a fresh request each time (form bodies can't be reused).
 */
async function fetchWithRetry(url, makeInit, label) {
  const waits = [5000, 15000, 30000];
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, makeInit());
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt >= waits.length) return response;
    console.log(`\n  ${label} busy (${response.status}), retrying in ${waits[attempt] / 1000}s …`);
    await new Promise((done) => setTimeout(done, waits[attempt]));
  }
}

/** ElevenLabs v3 narration with the slot's delivery style (as lib/elevenlabs/delivery-style.ts). */
async function voiceOver(delivery, line, voiceId, file) {
  if (MOCK) {
    const secs = Math.max(2, line.split(/\s+/).length * 0.36);
    ffmpeg(["-f", "lavfi", "-i", `sine=frequency=220:duration=${secs.toFixed(2)}`, "-af", "volume=0.15", "-c:a", "libmp3lame", "-q:a", "4", file]);
    return file;
  }
  const r = await fetchWithRetry(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, () => ({
    method: "POST",
    headers: { "xi-api-key": need("ELEVENLABS_API_KEY"), "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({ text: delivery.directedSpeechText(line, delivery.style), model_id: "eleven_v3" }),
  }), "ElevenLabs voice");
  if (!r.ok) throw new Error(`ElevenLabs TTS ${r.status}: ${(await r.text()).slice(0, 200)}`);
  await writeFile(file, Buffer.from(await r.arrayBuffer()));
  return file;
}

/** Word timings with ElevenLabs scribe_v2 (as lib/elevenlabs/speech-to-text.ts). */
async function wordsOf(audioFile, fallbackText) {
  if (MOCK) {
    const tokens = fallbackText.split(/\s+/).filter(Boolean);
    const step = duration(audioFile) / Math.max(1, tokens.length);
    return tokens.map((text, i) => ({ text, start: i * step, end: (i + 0.85) * step, type: "word" }));
  }
  const audio = await readFile(audioFile);
  const r = await fetchWithRetry("https://api.elevenlabs.io/v1/speech-to-text", () => {
    const form = new FormData();
    form.append("model_id", "scribe_v2");
    form.append("timestamps_granularity", "word");
    form.append("file", new Blob([audio]), basename(audioFile));
    return { method: "POST", headers: { "xi-api-key": need("ELEVENLABS_API_KEY") }, body: form };
  }, "ElevenLabs word timing");
  if (!r.ok) throw new Error(`ElevenLabs STT ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const json = await r.json();
  return (json.words ?? []).filter((w) => w.type === "word");
}

/* ── Local media server for the composition (Range requests supported) ─ */

function startServer(root) {
  const types = { ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".mp4": "video/mp4", ".mp3": "audio/mpeg" };
  const server = http.createServer((req, res) => {
    const path = resolve(root, `.${decodeURIComponent(new URL(req.url, "http://x").pathname)}`);
    if (!path.startsWith(root) || !existsSync(path)) { res.writeHead(404).end(); return; }
    const size = statSync(path).size;
    const type = types[extname(path)] ?? "application/octet-stream";
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
    if (range) {
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      res.writeHead(206, { "Content-Type": type, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes" });
      createReadStream(path, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
      createReadStream(path).pipe(res);
    }
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done({ server, base: `http://127.0.0.1:${server.address().port}` })));
}

/* ── Composition props (same caption path as lib/remotion/build-input-props.ts, v2) ─ */

function captionsFor(m, styleId, aspect, words, totalFrames, placement) {
  const style = styleId ? m.styles.getCaptionStyleById(styleId) : null;
  const off = { styleId: "off", size: "standard", render: m.types.DEFAULT_INPUT_PROPS.captions.render, chunks: [] };
  if (!style || !words.length) return off;
  const render = m.styles.applyCaptionSettingsV2(style.render, {
    ...m.styles.DEFAULT_CAPTION_SETTINGS_V2,
    ...(placement ? { placement } : {}),
  });
  const layout = m.styles.captionLayout(aspect, "standard");
  const f = (sec) => Math.max(0, Math.min(totalFrames, Math.round(sec * FPS)));
  const chunks = m.chunks.chunkTranscriptWords(words, {
    maxWordsPerChunk: style.render.maxWordsPerChunk || 3,
    maxTextUnits: Math.floor((layout.laneWidthPx * 2) / layout.fontSizePx),
  }).map((c) => ({
    text: c.text,
    startFrame: f(c.startSec),
    endFrame: f(Math.max(c.startSec + 0.1, c.endSec)),
    words: c.words.map((w) => {
      const startFrame = f(w.startSec);
      return { text: w.text, startFrame, endFrame: Math.min(totalFrames, Math.max(f(Math.max(w.startSec + 0.03, w.endSec)), startFrame + 1)) };
    }),
  }));
  return { styleId: style.id, size: "standard", render, chunks };
}

function sceneWindows(count, totalFrames) {
  const each = Math.floor(totalFrames / count);
  return Array.from({ length: count }, (_, i) => [i * each, i === count - 1 ? totalFrames : (i + 1) * each]);
}

/* ── Make one slot ────────────────────────────────────────────────── */

async function makeSlot(s, ctx) {
  const dir = join(WORK, s.id);
  const reuseStills = flag("--reuse-stills");
  if (existsSync(dir) && !reuseStills) await rename(dir, join(BACKUP, `${s.id}.${Date.now()}`)).catch(() => undefined);
  await mkdir(dir, { recursive: true });
  for (const name of readdirSync(FINAL).filter((f) => f.startsWith(`${s.id}.`) || f.startsWith(`${s.id}-portrait.`))) {
    await rename(join(FINAL, name), join(BACKUP, `${Date.now()}-${name}`));
  }
  const m = ctx.modules;
  const styleId = s.style;
  const stylePrefix = styleId ? `${m.videoStyles.resolveVideoStyle(styleId)?.replicatePrompt ?? ""}. ` : "";
  const imagePrompt = (text) => `${stylePrefix}${text}. ${IMAGE_QUALITY}`;

  async function getStill(i, text, aspect) {
    const file = join(dir, `still-${i}.png`);
    if (reuseStills && existsSync(file)) return { file, url: MOCK ? null : await hostFile(file, "image/png") };
    return still(imagePrompt(text), aspect, file);
  }

  const delivery = { style: s.delivery ?? "auto", directedSpeechText: m.delivery.directedSpeechText };
  let voiceFile = null;
  let words = [];
  if (s.line) {
    voiceFile = await voiceOver(delivery, s.line, VOICES[s.voice] ?? VOICES.v9, join(dir, "voice.mp3"));
    words = await wordsOf(voiceFile, s.line);
    await writeFile(join(dir, "words.json"), JSON.stringify(words, null, 1));
  }

  // Raw kinds: a single file that only needs finishing.
  if (s.kind === "reuse") {
    const src = join(dir, "source.mp4");
    await download(s.source, src);
    return { raw: src, start: s.start ?? 0 };
  }
  if (s.kind === "clip") {
    const st = await getStill(1, s.image, s.aspect);
    const clip = await aiClip(m.aiClip, s.model ?? DEFAULT_CLIP_MODEL, st.url, s.motion, s.seconds, s.aspect, join(dir, "clip-1.mp4"));
    return { raw: clip, start: 0 };
  }

  // Composition kinds: build the scenes, then render with the real composition.
  const scenes = [];
  const scenesByAspect = {};
  let soundFromClip = false;
  if (s.kind === "scenes") {
    const per = s.seconds / s.shots.length;
    for (const [i, shot] of s.shots.entries()) {
      const st = await getStill(i + 1, shot.image, s.aspect);
      const clip = await pvideo(m.pruna, st.url, shot.motion, per + 1, s.aspect, join(dir, `clip-${i + 1}.mp4`), true);
      scenes.push({ type: "video", file: clip, still: st.file, ambient: s.sound ? 0.22 : 0 });
    }
  } else if (s.kind === "moving") {
    for (const [i, shot] of s.shots.entries()) scenes.push({ type: "image", still: (await getStill(i + 1, shot.image, s.aspect)).file });
    // Extra shapes (wide tile + tall phone version) get their own stills, framed for that shape, not a crop.
    for (const aspect of s.also ?? []) {
      const own = [];
      for (const [i, shot] of s.shots.entries()) {
        own.push({ type: "image", still: (await getStill(`${i + 1}-${aspect.replace(":", "x")}`, shot.image, aspect)).file });
      }
      scenesByAspect[aspect] = own;
    }
  } else if (s.kind === "stock") {
    const per = Math.ceil(s.seconds / s.shots.length) + 1;
    for (const [i, shot] of s.shots.entries()) scenes.push({ type: "video", file: await stockClip(shot.query, s.aspect, per, join(dir, `clip-${i + 1}.mp4`)), ambient: 0 });
  } else if (s.kind === "avatar") {
    const st = await getStill(1, s.image, s.aspect);
    const clip = await avatar(m.pruna, st.url, voiceFile, s.aspect, join(dir, "clip-1.mp4"));
    scenes.push({ type: "video", file: clip, still: st.file, ambient: 0 });
  } else if (s.kind === "film") {
    const st = await getStill(1, s.image, s.aspect);
    const clip = await pvideo(m.pruna, st.url, s.motion, s.seconds, s.aspect, join(dir, "clip-1.mp4"), true);
    scenes.push({ type: "video", file: clip, still: st.file, ambient: 1 });
    soundFromClip = true;
    // Captions from the spoken dialogue.
    if (s.captions && hasAudio(clip)) {
      const audio = join(dir, "dialogue.mp3");
      ffmpeg(["-i", clip, "-vn", "-c:a", "libmp3lame", "-q:a", "3", audio]);
      words = await wordsOf(audio, (s.motion.match(/"([^"]+)"/g) ?? []).join(" ").replace(/"/g, ""));
    }
  } else {
    throw new Error(`Unknown kind ${s.kind}`);
  }

  const voiceEnd = words.length ? words[words.length - 1].end : 0;
  const seconds = soundFromClip ? s.seconds : Math.max(s.seconds, voiceEnd + 0.5);
  const renders = [];
  for (const aspect of [s.aspect, ...(s.also ?? [])]) {
    const out = join(dir, `render-${aspect.replace(":", "x")}.mp4`);
    await renderComposition(ctx, s, { aspect, scenes: scenesByAspect[aspect] ?? scenes, seconds, voiceFile: soundFromClip ? null : voiceFile, words, dir }, out);
    renders.push({ aspect, file: out });
  }
  return { renders, seconds };
}

async function renderComposition(ctx, s, plan, out) {
  const m = ctx.modules;
  const url = (file) => `${ctx.base}/${file.slice(OUT.length + 1).split("/").map(encodeURIComponent).join("/")}`;
  const totalFrames = Math.round(plan.seconds * FPS);
  const windows = sceneWindows(plan.scenes.length, totalFrames);
  const transition = s.transition ? m.transitions.getVisualTransitionPreset(s.transition) : null;
  const scenes = plan.scenes.map((sc, i) => {
    const [startFrame, endFrame] = windows[i];
    const base = {
      index: i, startFrame, endFrame, animation: ["zoomIn", "fadeIn", "slideUp"][i % 3],
      ...(i > 0 && transition && transition.id !== "off" ? { transitionIn: { preset: transition.id, frames: transition.durationFrames } } : {}),
    };
    if (sc.type === "image") return { ...base, sourceType: "image", imageUrl: url(sc.still), transformPreset: s.motion ?? "cinematic_drift" };
    return {
      ...base, sourceType: "video", imageUrl: sc.still ? url(sc.still) : "", videoUrl: url(sc.file),
      videoDurationSeconds: duration(sc.file), videoPlaybackRate: 1, videoMuted: !sc.ambient, transformPreset: null,
      ...(sc.ambient ? { ambientVolume: sc.ambient } : {}),
    };
  });
  const track = s.music ? m.music.getMusicTrackById(s.music) : null;
  const inputProps = {
    ...m.types.DEFAULT_INPUT_PROPS,
    aspect: plan.aspect, fps: FPS, durationInFrames: totalFrames, pipelineVersion: 2,
    voiceAudioUrl: plan.voiceFile ? url(plan.voiceFile) : "", voicePlaybackRate: 1,
    backgroundMusic: track && s.sound ? { trackId: track.id, url: m.music.musicPreviewUrl(track), volume: 0.16 } : null,
    musicFade: track && s.sound ? { inFrames: 8, outFrames: 20 } : null,
    transitionPreset: transition?.id ?? "off",
    transformPreset: plan.scenes.some((sc) => sc.type === "image") ? (s.motion ?? "cinematic_drift") : null,
    title: null, scenes,
    captions: captionsFor(m, s.captions, plan.aspect, plan.words, totalFrames, s.captionPlacement),
  };
  const composition = await ctx.renderer.selectComposition({ serveUrl: ctx.serveUrl, id: m.config.MAIN_COMPOSITION_ID, inputProps, puppeteerInstance: ctx.browser });
  await ctx.renderer.renderMedia({
    serveUrl: ctx.serveUrl, composition, inputProps, codec: "h264", outputLocation: out, scale: RENDER_SCALE,
    imageFormat: "jpeg", jpegQuality: 92, crf: 16, muted: !s.sound, puppeteerInstance: ctx.browser,
    logLevel: "error", timeoutInMilliseconds: 120_000,
  });
}

/** Final file: exact length, the tile's display shape, compact, plus a poster. */
function finish(s, src, start, name, renderAspect) {
  const shown = s.shown && renderAspect === s.aspect ? s.shown : renderAspect;
  const [rw, rh] = shown.split(":").map(Number);
  const portrait = rh > rw;
  const width = portrait || rw === rh ? 720 : 1280;
  const height = Math.round((width * rh) / rw / 2) * 2;
  const out = join(FINAL, `${name}.mp4`);
  const fadeOut = Math.max(0, s.seconds - 0.25).toFixed(2);
  const vf = `crop='min(iw,ih*${rw}/${rh})':'min(ih,iw*${rh}/${rw})',scale=${width}:${height}:flags=lanczos,fps=${FPS},fade=t=in:st=0:d=0.15,fade=t=out:st=${fadeOut}:d=0.25,format=yuv420p`;
  const keepAudio = s.sound && hasAudio(src);
  ffmpeg([
    "-ss", String(start), "-i", src, "-t", String(s.seconds), "-vf", vf,
    "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-movflags", "+faststart",
    ...(keepAudio ? ["-af", `afade=t=out:st=${fadeOut}:d=0.25`, "-c:a", "aac", "-b:a", "128k"] : ["-an"]),
    out,
  ]);
  ffmpeg(["-ss", "0.5", "-i", out, "-frames:v", "1", "-c:v", "libwebp", "-quality", "84", join(FINAL, `${name}.webp`)]);
  return out;
}

/* ── Commands ─────────────────────────────────────────────────────── */

async function loadModules() {
  const [styles, chunks, types, transitions, config, pruna, aiClip, music, delivery, videoStyles] = await Promise.all([
    "lib/captions/styles.ts", "lib/captions/chunk-words.ts", "lib/remotion/types.ts", "lib/remotion/transitions.ts",
    "lib/remotion/composition-config.ts", "lib/replicate/pruna-v2.ts", "lib/ai-clip/models.ts", "lib/music/catalog.ts",
    "lib/elevenlabs/delivery-style.ts", "lib/video-styles/catalog.ts",
  ].map((p) => loadScriptModule(p)));
  return { styles, chunks, types, transitions, config, pruna, aiClip, music, delivery, videoStyles };
}

/** Catch typos in slots.mjs before any paid call. */
function validate(slots, modules) {
  const problems = [];
  for (const slot of slots) {
    for (const [variant, v] of Object.entries(slot.variants)) {
      const s = { ...slot, ...v };
      const where = `${slot.id}/${variant}`;
      if (s.captions && !modules.styles.getCaptionStyleById(s.captions)) problems.push(`${where}: caption style "${s.captions}"`);
      if (s.voice && !VOICES[s.voice]) problems.push(`${where}: voice "${s.voice}"`);
      if (s.music && !modules.music.getMusicTrackById(s.music)) problems.push(`${where}: music "${s.music}"`);
      if (s.style && !modules.videoStyles.resolveVideoStyle(s.style)) problems.push(`${where}: style "${s.style}"`);
      if (s.transition && modules.transitions.getVisualTransitionPreset(s.transition).id !== s.transition) problems.push(`${where}: transition "${s.transition}"`);
      if (s.delivery && !modules.delivery.isVoiceDeliveryStyle(s.delivery)) problems.push(`${where}: delivery "${s.delivery}"`);
      if (s.model && !modules.aiClip.AI_CLIP_MODELS.some((model) => model.id === s.model)) problems.push(`${where}: AI Clip model "${s.model}"`);
      if (s.captionPlacement && !["top", "center", "bottom"].includes(s.captionPlacement)) problems.push(`${where}: caption placement "${s.captionPlacement}"`);
      if (["scenes", "moving", "stock", "avatar"].includes(s.kind) && !s.line) problems.push(`${where}: needs a line`);
    }
  }
  if (problems.length) usage(`Fix scripts/showcase/slots.mjs:\n  ${problems.join("\n  ")}`);
}

const finals = () => (existsSync(FINAL) ? readdirSync(FINAL) : []);

if (command === "list") {
  const done = new Set(finals());
  let total = 0;
  for (const slot of SLOTS) {
    const s = resolveSlot(slot, "a");
    const cost = estimate(s);
    total += cost;
    const shape = s.shown ? `${s.aspect}→${s.shown}` : s.also ? `${s.aspect}+${s.also.join("+")}` : s.aspect;
    console.log(`${done.has(`${s.id}.mp4`) ? "✓" : "·"} ${s.id.padEnd(18)} ${s.kind.padEnd(7)} ${shape.padEnd(10)} ${String(s.seconds).padStart(2)}s ${s.sound ? "sound" : "silent"}  ~$${cost.toFixed(2)}`);
  }
  console.log(`\n${SLOTS.length} slots · about $${total.toFixed(2)} for one take of each (variant a).`);
  process.exit(0);
}

if (command === "make") {
  const variant = option("--variant") ?? "a";
  const slots = pickSlots().map((slot) => resolveSlot(slot, variant));
  const modules = await loadModules();
  validate(SLOTS, modules);
  const total = slots.reduce((sum, s) => sum + estimate(s), 0);
  console.log(`${slots.length} slot(s), variant ${variant}${MOCK ? " · MOCK (free, stand-in media)" : ""} · about $${MOCK ? "0.00" : total.toFixed(2)}`);
  if (DRY) {
    for (const s of slots) {
      console.log(`\n[${s.id}] ${s.kind} ${s.aspect}${s.shown ? `→${s.shown}` : ""} ${s.seconds}s ~$${estimate(s).toFixed(2)}`);
      if (s.line) console.log(`  voice ${s.voice} (${s.delivery ?? "auto"}): ${s.line}`);
      for (const shot of s.shots ?? [s]) {
        if (shot.image) console.log(`  image: ${shot.image}`);
        if (shot.motion) console.log(`  motion: ${shot.motion}`);
        if (shot.query) console.log(`  stock: ${shot.query}`);
      }
      if (s.source) console.log(`  reuse: ${s.source} from ${s.start}s`);
    }
    process.exit(0);
  }
  await Promise.all([WORK, FINAL, BACKUP].map((d) => mkdir(d, { recursive: true })));
  const needsRender = slots.some((s) => !["clip", "reuse"].includes(s.kind));
  const ctx = { modules };
  let serverHandle = null;
  if (needsRender) {
    const [{ bundle }, renderer] = await Promise.all([import("@remotion/bundler"), import("@remotion/renderer")]);
    console.log("Bundling the video composition …");
    ctx.serveUrl = await bundle({ entryPoint: resolve("remotion/index.tsx") });
    ctx.renderer = renderer;
    ctx.browser = await renderer.openBrowser("chrome");
    serverHandle = await startServer(OUT);
    ctx.base = serverHandle.base;
  }
  const failed = [];
  try {
    for (const [n, s] of slots.entries()) {
      process.stdout.write(`[${n + 1}/${slots.length}] ${s.id} (${s.kind}, ${variant}) … `);
      try {
        const made = await makeSlot(s, ctx);
        if (made.raw) finish(s, made.raw, made.start, s.id, s.aspect);
        for (const r of made.renders ?? []) finish(s, r.file, 0, r.aspect === s.aspect ? s.id : `${s.id}-portrait`, r.aspect);
        console.log("done");
      } catch (error) {
        failed.push(s.id);
        console.log(`FAILED: ${error instanceof Error ? error.message : error}`);
      }
    }
  } finally {
    if (ctx.browser) await ctx.browser.close({ silent: true });
    serverHandle?.server.close();
  }
  console.log(`\nFinished files: ${FINAL}`);
  if (failed.length) console.log(`Failed: ${failed.join(", ")} (re-run "make ${failed.join(" ")}" to retry).`);
  console.log('Watch them, re-run any you don\'t like (try --variant b), then "upload".');
  process.exit(failed.length ? 1 : 0);
}

if (command === "upload") {
  if (MOCK) usage("Mock clips are never uploaded.");
  const ids = flag("--all") || option("--group") ? pickSlots().map((s) => s.id) : positional;
  if (!ids.length) usage("Name slot ids, or use --group / --all.");
  const files = [];
  for (const id of ids) {
    const slot = SLOTS.find((s) => s.id === id);
    if (!slot) usage(`Unknown slot "${id}".`);
    for (const name of finals().filter((f) => f.startsWith(`${id}.`) || f.startsWith(`${id}-portrait.`))) {
      files.push({ key: `showcase/${GROUP_PATHS[slot.group]}/${name}`, file: join(FINAL, name), type: name.endsWith(".mp4") ? "video/mp4" : "image/webp" });
    }
  }
  if (!files.length) usage("No finished files for those slots. Run make first.");
  let failed = 0;
  for (const f of files) {
    const error = await putR2Object({ key: f.key, file: f.file, contentType: f.type });
    const live = !error && (await isLive(f.key));
    if (!live) failed++;
    console.log(`${live ? "✓" : "✗"} ${ASSET_BASE}/${f.key}${error ? `  (${error})` : ""}`);
  }
  console.log(failed ? `\n${failed} failed. Re-run upload to retry.` : "\nUploaded. Tell Claude so the site points at them (and the version is bumped).");
  process.exit(failed ? 1 : 0);
}

if (command === "panel") {
  // Dashboard Faceless preview panel: keep the existing 30 s videos, just make them light (720p, ~5 MB).
  const PANEL = ["moving-image", "full-ai", "stock", "avatar", "gameplay", "talking-character", "ai-film", "ai-clip"];
  const dir = join(FINAL, "panel");
  await mkdir(dir, { recursive: true });
  for (const id of PANEL) {
    process.stdout.write(`${id} … `);
    const src = await download(`${ASSET_BASE}/sample-video/${id}.mp4`, join(dir, `${id}.src.mp4`));
    const out = join(dir, `${id}.mp4`);
    ffmpeg(["-i", src, "-vf", "scale=720:-2:flags=lanczos,fps=30,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "24",
      "-movflags", "+faststart", ...(hasAudio(src) ? ["-c:a", "aac", "-b:a", "128k"] : ["-an"]), out]);
    ffmpeg(["-ss", "1", "-i", out, "-frames:v", "1", "-c:v", "libwebp", "-quality", "84", join(dir, `${id}.webp`)]);
    console.log(`${(statSync(src).size / 1e6).toFixed(1)} MB → ${(statSync(out).size / 1e6).toFixed(1)} MB`);
  }
  if (flag("--upload")) {
    for (const id of PANEL) for (const ext of ["mp4", "webp"]) {
      const key = `showcase/dashboard/preview/${id}.${ext}`;
      const error = await putR2Object({ key, file: join(dir, `${id}.${ext}`), contentType: ext === "mp4" ? "video/mp4" : "image/webp" });
      console.log(`${error ? "✗" : "✓"} ${ASSET_BASE}/${key}${error ? `  (${error})` : ""}`);
    }
  } else console.log(`\nSaved in ${dir}. Upload with: node scripts/generate-showcase-clips.mjs panel --upload`);
  process.exit(0);
}

usage();
