#!/usr/bin/env node
/**
 * Owner-run AI Film dialogue test (Phase 0). NOT part of the app; costs real money.
 *
 * Question it answers: can the video model itself speak a planned line with
 * tight lip sync, and does the character's voice stay the same from one shot
 * to the next? AI Film uses only the clip's own audio (no ElevenLabs, no
 * music), so this decides whether native dialogue is good enough to build on.
 *
 * Same character, same two lines, same fixed "voice card", run through both
 * AI Film engines:
 *   A1/A2  p-video-2-pro            keyframe as the first frame (no references)
 *   B1/B2  p-video-2-pro-reference  keyframe + reference image (user references)
 *   C      p-video-2-pro            a sound-only shot (must contain no voices)
 *   U1     p-video-2-pro, line 1 with prompt_upsampler "off" (--upsampler-off)
 *
 *   node --env-file=.env.local scripts/test-ai-film-shots.mjs [options]
 *
 * Options (all optional):
 *   --image https://...  your reference image (else a FLUX 2 Max sheet is generated)
 *   --character "..."    who the character is
 *   --setting "..."      where the shots happen
 *   --line1 "..." --line2 "..."   the two spoken lines (~8-12 words each)
 *   --voice "..."        the fixed voice card repeated in every dialogue shot
 *   --seconds 7          clip length for every shot (5-15)
 *   --aspect 9:16|16:9|1:1   (default 9:16)
 *   --upsampler turbo|max|off   prompt upsampler for the main shots (default turbo)
 *   --upsampler-off      also run line 1 on p-video-2-pro with the upsampler off (~$0.18)
 *   --out dir            output folder (default tmp/ai-film-test/<time>)
 *
 * Needs REPLICATE_API_TOKEN. With ELEVENLABS_API_KEY set, every clip is also
 * transcribed (Scribe v2) and scored against its planned line. ffprobe is used
 * for clip lengths when installed (optional).
 *
 * Approximate cost: $0.95 with the defaults (+$0.07 without --image, +$0.18
 * with --upsampler-off). Output: clips, keyframes, summary.json and index.html
 * (open it in a browser) with the clips side by side and a scoring checklist.
 */
import dns from "node:dns";
import net from "node:net";
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";

// Local networks without IPv6 time out on Node's 250ms per-address attempts.
net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const run = promisify(execFile);
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith("--") ? args[index + 1] : fallback;
};

const token = process.env.REPLICATE_API_TOKEN?.trim();
if (!token) {
  console.error("Set REPLICATE_API_TOKEN (e.g. node --env-file=.env.local scripts/test-ai-film-shots.mjs).");
  process.exit(1);
}
const elevenKey = process.env.ELEVENLABS_API_KEY?.trim() || null;
if (!elevenKey) console.warn("ELEVENLABS_API_KEY not set: clips won't be transcribed or scored (judge by ear).");
const ffprobe = process.env.VIDEO_QA_FFPROBE_PATH || "ffprobe";

const character = option("character",
  "a lanky cartoon skeleton named Bones with a cracked left cheekbone, a red bandana and a brass pocket watch, stylized 3D animated film character");
const setting = option("setting", "a dusty candle-lit library at night, towering shelves, floating dust in warm light");
const line1 = option("line1", "Nobody believed me. But I kept every single map.");
const line2 = option("line2", "Tonight, the last door finally opens. Stay close to me.");
const voiceCard = option("voice",
  "a deep, slightly raspy adult male voice, mid-40s, American accent, calm and mysterious, unhurried pace");
const seconds = Math.round(Number(option("seconds", "7")));
const aspect = option("aspect", "9:16");
const upsampler = option("upsampler", "turbo");
const userImage = option("image", null);
const outDir = resolve(option("out", join("tmp", "ai-film-test", new Date().toISOString().replace(/[:.]/g, "-"))));
const style = "Stylized 3D animated film look, soft global illumination, rich color, expressive face, consistent character design.";

if (!Number.isFinite(seconds) || seconds < 5 || seconds > 15) {
  console.error("--seconds must be 5-15 (Pruna Pro clip limits).");
  process.exit(1);
}
if (!["9:16", "16:9", "1:1"].includes(aspect)) {
  console.error("--aspect must be 9:16, 16:9 or 1:1.");
  process.exit(1);
}
if (!["turbo", "max", "off"].includes(upsampler)) {
  console.error("--upsampler must be turbo, max or off.");
  process.exit(1);
}
if (userImage && !userImage.startsWith("https://")) {
  console.error("--image must be an https:// URL Replicate can read.");
  process.exit(1);
}
// The planner's budget: at most 2.3 words per second, minus 1.5s of lead-in/out.
const wordBudget = Math.floor(2.3 * (seconds - 1.5));
for (const [name, line] of [["line1", line1], ["line2", line2]]) {
  const count = words(line).length;
  if (count > wordBudget) console.warn(`⚠ --${name} has ${count} words; AI Film would cap a ${seconds}s shot at ${wordBudget}.`);
}

await mkdir(outDir, { recursive: true });
const auth = { Authorization: `Bearer ${token}` };
const results = [];

/** One Replicate model run → output URL. Prints the provider's error body on failure. */
async function predict(model, input, label) {
  const startedAt = Date.now();
  console.log(`\n▶ ${label} (${model})`);
  const response = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json", Prefer: "wait=30" },
    body: JSON.stringify({ input }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${label}: HTTP ${response.status} ${body.slice(0, 800)}`);
  }
  let prediction = await response.json();
  while (["starting", "processing"].includes(prediction.status)) {
    await new Promise((done) => setTimeout(done, 3000));
    prediction = await fetch(prediction.urls.get, { headers: auth }).then((r) => r.json());
    process.stdout.write(".");
  }
  if (prediction.status !== "succeeded") throw new Error(`${label}: ${prediction.status} ${prediction.error ?? ""}`);
  const output = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  console.log(` done in ${Math.round((Date.now() - startedAt) / 1000)}s (${prediction.id})`);
  return { url: output, predictionId: prediction.id, seconds: Math.round((Date.now() - startedAt) / 1000) };
}

async function download(url, filename) {
  const path = join(outDir, filename);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download ${filename}: HTTP ${response.status}`);
  await writeFile(path, Buffer.from(await response.arrayBuffer()));
  return path;
}

async function mediaSeconds(path) {
  try {
    const { stdout } = await run(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]);
    return Math.round(Number(stdout.trim()) * 100) / 100;
  } catch {
    return null;
  }
}

function words(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Share of the planned words heard in order (longest common subsequence). */
function lineMatch(planned, heard) {
  const a = words(planned);
  const b = words(heard);
  if (!a.length) return null;
  const row = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = 0;
    for (let j = 1; j <= b.length; j += 1) {
      const above = row[j];
      row[j] = a[i - 1] === b[j - 1] ? diagonal + 1 : Math.max(row[j], row[j - 1]);
      diagonal = above;
    }
  }
  return Math.round((row[b.length] / a.length) * 100);
}

/** ElevenLabs Scribe v2 on the downloaded clip (the same STT the pipeline uses). */
async function transcribe(path) {
  if (!elevenKey) return null;
  const form = new FormData();
  form.append("model_id", "scribe_v2");
  form.append("timestamps_granularity", "word");
  form.append("diarize", "true");
  form.append("tag_audio_events", "false");
  form.append("file", new Blob([await readFile(path)], { type: "video/mp4" }), "clip.mp4");
  const response = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST",
    headers: { "xi-api-key": elevenKey },
    body: form,
  });
  if (!response.ok) return { error: `STT HTTP ${response.status} ${(await response.text()).slice(0, 300)}` };
  const body = await response.json();
  const spoken = (body.words ?? []).filter((word) => word.type === "word");
  return {
    text: body.text ?? "",
    wordCount: spoken.length,
    speakers: [...new Set(spoken.map((word) => word.speaker_id).filter(Boolean))].length,
    speechStart: spoken.length ? Math.round(spoken[0].start * 100) / 100 : null,
    speechEnd: spoken.length ? Math.round(spoken[spoken.length - 1].end * 100) / 100 : null,
  };
}

/** Run one shot; a failure is recorded (with the provider's reason) and the test goes on. */
async function shot(id, title, notes, plannedLine, estimateUsd, runIt) {
  try {
    const { url, predictionId, seconds: generationSeconds } = await runIt();
    const file = await download(url, `${id}.mp4`);
    const transcript = await transcribe(file);
    results.push({
      id, title, notes, plannedLine, estimateUsd, predictionId, generationSeconds,
      clipSeconds: await mediaSeconds(file), file: `${id}.mp4`, transcript,
      lineMatchPercent: plannedLine && transcript && !transcript.error ? lineMatch(plannedLine, transcript.text) : null,
    });
  } catch (error) {
    console.error(`\n✘ ${title}: ${error.message}`);
    results.push({ id, title, notes, plannedLine, estimateUsd, error: error.message });
  }
}

/** The AI Film dialogue prompt format (Phase 4 uses the same shape). */
function dialoguePrompt(motion, line) {
  return [
    motion,
    `Bones (voice: ${voiceCard}) says: "${line}"`,
    "His jaw and mouth move in exact sync with the spoken words; only Bones speaks. Natural room sound, no music.",
    style,
  ].join(" ");
}

// 1. Reference image: the user's own, or a generated character sheet.
let referenceUrl = userImage;
if (!referenceUrl) {
  const sheet = await predict("black-forest-labs/flux-2-max", {
    prompt: `Character reference sheet of ${character}. Full body front view and three-quarter view side by side, neutral pose, plain light grey background, even studio lighting. ${style} No text.`,
    aspect_ratio: "16:9", output_format: "png",
  }, "Reference sheet (FLUX 2 Max)");
  referenceUrl = sheet.url;
  await download(referenceUrl, "reference.png");
}

// 2. Two keyframes from different angles (FLUX 2 Pro with the reference), as AI Film plans them.
async function keyframe(framing, filename, label) {
  const result = await predict("black-forest-labs/flux-2-pro", {
    prompt: `${framing} The character is ${character}. Setting: ${setting}. ${style} Keep the character identical to the reference image. No text, no logos.`,
    input_images: [referenceUrl], aspect_ratio: aspect, output_format: "png",
  }, label);
  await download(result.url, filename);
  return result.url;
}
const frame1 = await keyframe(
  "Medium close-up: the character faces the camera between two bookshelves, jaw slightly open as if about to speak, holding a rolled map.",
  "keyframe-1.png", "Keyframe 1 (FLUX 2 Pro + reference)");
const frame2 = await keyframe(
  "Over-the-shoulder low angle: the character turns toward the viewer beside a tall carved wooden door glowing at the edges, jaw slightly open as if about to speak.",
  "keyframe-2.png", "Keyframe 2 (FLUX 2 Pro + reference)");

const motion1 = "Slow dolly-in on the character as he unrolls the map and looks up at the camera; candle flames flicker, dust drifts.";
const motion2 = "The camera arcs slowly around the character as he glances at the glowing door and back to the viewer; shadows shift on the shelves.";
const proBase = { duration: seconds, resolution: "768p", mode: "cost", aspect_ratio: aspect, enable_safety_filter: true };
const proClipUsd = Math.round(seconds * 0.025 * 100) / 100;
const refClipUsd = Math.round((seconds * 0.025 + 2 * 0.005) * 100) / 100;

// A. p-video-2-pro (AI Film without references): keyframe is the only image.
await shot("A1-pro", "A1 · P-Video 2 Pro, line 1",
  "AI Film engine when the user gives no references. Keyframe as first frame; the model speaks the line itself.",
  line1, proClipUsd,
  () => predict("prunaai/p-video-2-pro", {
    ...proBase, prompt: dialoguePrompt(motion1, line1), image: frame1, prompt_upsampler: upsampler, seed: 1101,
  }, "A1 · Pro line 1"));
await shot("A2-pro", "A2 · P-Video 2 Pro, line 2",
  "Second shot, same voice card: is it the same voice as A1?",
  line2, proClipUsd,
  () => predict("prunaai/p-video-2-pro", {
    ...proBase, prompt: dialoguePrompt(motion2, line2), image: frame2, prompt_upsampler: upsampler, seed: 1102,
  }, "A2 · Pro line 2"));

// B. p-video-2-pro-reference (AI Film with references).
await shot("B1-reference", "B1 · P-Video 2 Pro Reference, line 1",
  "AI Film engine when the user uploads references. Keyframe as first frame plus the reference image.",
  line1, refClipUsd,
  () => predict("prunaai/p-video-2-pro-reference", {
    ...proBase, prompt: dialoguePrompt(motion1, line1), image: [referenceUrl], first_frame_image: frame1,
    prompt_upsampler: upsampler, seed: 2101,
  }, "B1 · Reference line 1"));
await shot("B2-reference", "B2 · P-Video 2 Pro Reference, line 2",
  "Second shot, same voice card: is it the same voice as B1?",
  line2, refClipUsd,
  () => predict("prunaai/p-video-2-pro-reference", {
    ...proBase, prompt: dialoguePrompt(motion2, line2), image: [referenceUrl], first_frame_image: frame2,
    prompt_upsampler: upsampler, seed: 2102,
  }, "B2 · Reference line 2"));

// C. Sound-only shot: AI Film's non-dialogue shots must stay free of voices.
await shot("C-sound-only", "C · Sound-only shot (P-Video 2 Pro)",
  "A shot with no line. Should carry only room sound and effects: any voice heard here is a failure.",
  null, proClipUsd,
  () => predict("prunaai/p-video-2-pro", {
    ...proBase,
    prompt: `The character walks to the glowing door and presses his bony hand against it; the camera follows from behind. Sound: creaking floorboards, crackling candles, a deep wooden groan from the door. Nobody speaks: no voices, no dialogue, no singing, no music. ${style}`,
    image: frame2, prompt_upsampler: upsampler, seed: 3101,
  }, "C · Sound only"));

// U (optional). Does the prompt upsampler change the spoken words?
if (flag("upsampler-off") && upsampler !== "off") {
  await shot("U1-pro-upsampler-off", "U1 · P-Video 2 Pro, line 1, upsampler off",
    "Same as A1 with prompt_upsampler off. If its line match is clearly better, AI Film turns the upsampler off on dialogue shots.",
    line1, proClipUsd,
    () => predict("prunaai/p-video-2-pro", {
      ...proBase, prompt: dialoguePrompt(motion1, line1), image: frame1, prompt_upsampler: "off", seed: 1101,
    }, "U1 · Pro line 1, upsampler off"));
}

// Summary + side-by-side page.
const totalUsd = Math.round(results.reduce((sum, r) => sum + (r.error ? 0 : r.estimateUsd ?? 0), 0) * 100) / 100;
const summary = {
  createdAt: new Date().toISOString(), character, setting, line1, line2, voiceCard, seconds, aspect, upsampler,
  referenceUrl, clipsUsdApprox: totalUsd, results,
};
await writeFile(join(outDir, "summary.json"), JSON.stringify(summary, null, 2));

const escape = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const sttLine = (r) => {
  if (!r.transcript) return elevenKey ? "" : "<p class=\"meta\">Not transcribed (no ELEVENLABS_API_KEY).</p>";
  if (r.transcript.error) return `<p class="error">${escape(r.transcript.error)}</p>`;
  const verdict = r.plannedLine
    ? `<b class="${(r.lineMatchPercent ?? 0) >= 60 ? "ok" : "error"}">${r.lineMatchPercent ?? 0}% of the planned words heard</b>`
    : `<b class="${r.transcript.wordCount >= 2 ? "error" : "ok"}">${r.transcript.wordCount >= 2 ? "Voices heard (fail)" : "No speech (pass)"}</b>`;
  return `<p>${verdict} · ${r.transcript.wordCount} words · ${r.transcript.speakers || 0} speaker(s)` +
    `${r.transcript.speechStart !== null ? ` · speech ${r.transcript.speechStart}s–${r.transcript.speechEnd}s` : ""}</p>` +
    `<p class="meta">Heard: “${escape(r.transcript.text)}”</p>`;
};
const cards = results.map((r) => `
  <section>
    <h2>${escape(r.title)}</h2>
    ${r.error ? `<p class="error">Failed: ${escape(r.error)}</p>` : `<video src="${escape(r.file)}" controls playsinline></video>`}
    <p>${escape(r.notes)}</p>
    ${r.plannedLine ? `<p class="meta">Planned: “${escape(r.plannedLine)}”</p>` : ""}
    ${r.error ? "" : sttLine(r)}
    <p class="meta">≈ $${r.estimateUsd ?? "?"} · ${r.clipSeconds ?? "?"}s clip · generated in ${r.generationSeconds ?? "?"}s${r.predictionId ? ` · ${escape(r.predictionId)}` : ""}</p>
  </section>`).join("");
await writeFile(join(outDir, "index.html"), `<!doctype html><meta charset="utf-8"><title>AI Film dialogue test</title>
<style>
  body{font:15px/1.5 system-ui,sans-serif;margin:24px;background:#111;color:#eee}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}
  section{background:#1c1c1c;border-radius:10px;padding:14px}
  video,img{width:100%;border-radius:6px;background:#000}
  h2{font-size:16px;margin:0 0 8px}.meta{color:#999;font-size:13px}.error{color:#f88}.ok{color:#7e7}
  ol{line-height:1.9}
</style>
<h1>AI Film dialogue test</h1>
<p><b>Voice card:</b> ${escape(voiceCard)} · <b>Shot length:</b> ${seconds}s · <b>Aspect:</b> ${escape(aspect)} · <b>Upsampler:</b> ${escape(upsampler)} · <b>Clips ≈</b> $${totalUsd}</p>
<div class="grid">
  <section><h2>Reference</h2><img src="${userImage ? escape(userImage) : "reference.png"}"></section>
  <section><h2>Keyframe 1</h2><img src="keyframe-1.png"></section>
  <section><h2>Keyframe 2</h2><img src="keyframe-2.png"></section>
</div>
<h2 style="margin-top:28px">Clips</h2>
<div class="grid">${cards}</div>
<h2 style="margin-top:28px">Score each dialogue clip from 1 to 5</h2>
<ol>
  <li><b>Lip sync:</b> do the jaw and mouth shapes land on the words, start to end?</li>
  <li><b>Line accuracy:</b> are the exact words spoken (see the % above), nothing added or dropped?</li>
  <li><b>Voice match:</b> does A2 sound like the same person as A1? B2 like B1? Does it fit the voice card?</li>
  <li><b>Extra voices:</b> any second voice, mumbling or singing? (C must have none.)</li>
  <li><b>Character match:</b> same character as the reference (B should beat A here).</li>
  <li><b>Camera and life:</b> real camera motion, a living background.</li>
  <li><b>Glitches:</b> warped hands or faces, flicker, sudden jumps.</li>
</ol>
<p>Send the scores and summary.json back: they decide the AI Film dialogue settings before Phase 4.</p>`);

console.log(`\n\nDone. Open: ${join(outDir, "index.html")}`);
console.log(`Approx. clip spend: $${totalUsd} (plus keyframes ≈ $0.09${userImage ? "" : " and the reference sheet ≈ $0.07"}).`);
const failed = results.filter((r) => r.error);
if (failed.length) console.log(`${failed.length} shot(s) failed; their reasons are in summary.json and on the page.`);
