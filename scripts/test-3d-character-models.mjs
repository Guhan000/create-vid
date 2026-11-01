#!/usr/bin/env node
/**
 * Owner-run 3D Character model test. NOT part of the app; costs real money.
 *
 * Question it answers: which model should render the "speaking shots" of the
 * new 3D Story format (character in a real scene, camera moving, lips synced)?
 * The same character, scene and line go through every option so the clips can
 * be compared side by side, plus one "action shot" (no speech) for motion and
 * consistency.
 *
 *   node --env-file=.env.local scripts/test-3d-character-models.mjs [options]
 *
 * Options (all optional):
 *   --character "..."   who the character is (default: a 3D cartoon fox explorer)
 *   --setting "..."     where the shot happens (default: a jungle temple at sunset)
 *   --line "..."        what the character says (~5-7s spoken)
 *   --voice "..."       CreatVid (Pruna) voice, e.g. "Kore (Female)", "Algenib (Male)"
 *   --image https://... use your own character image instead of generating a sheet
 *   --aspect 9:16|16:9|1:1   (default 9:16)
 *   --veo               also try Google Veo 3.1 Fast with native dialogue (~$1-1.5 extra)
 *   --out dir           output folder (default tmp/3d-model-test/<time>)
 *
 * Needs REPLICATE_API_TOKEN and ffmpeg. Approximate cost without --veo: $0.80.
 *
 * Output: every clip + keyframes in the out folder, summary.json, and
 * index.html (open in a browser) with the clips side by side and a checklist.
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
  console.error("Set REPLICATE_API_TOKEN (e.g. node --env-file=.env.local scripts/test-3d-character-models.mjs).");
  process.exit(1);
}
const ffmpeg = process.env.VIDEO_QA_FFMPEG_PATH || "ffmpeg";
const ffprobe = process.env.VIDEO_QA_FFPROBE_PATH || "ffprobe";
try {
  await run(ffmpeg, ["-version"]);
} catch {
  console.error("ffmpeg is required (sudo apt install ffmpeg).");
  process.exit(1);
}

const character = option("character",
  "a small friendly fox explorer with bright orange fur, big green eyes, a teal scarf and a leather satchel, stylized 3D animated film character");
const setting = option("setting", "the mossy steps of an ancient jungle temple at golden sunset, light rays through the trees");
const line = option("line", "I've searched this jungle for three years. And tonight, I finally found the door.");
const voice = option("voice", "Zephyr (Female)");
const aspect = option("aspect", "9:16");
const userImage = option("image", null);
const outDir = resolve(option("out", join("tmp", "3d-model-test", new Date().toISOString().replace(/[:.]/g, "-"))));
const style = "Stylized 3D animated film look, soft global illumination, rich color, expressive face, consistent character design.";
await mkdir(outDir, { recursive: true });

const results = [];
const auth = { Authorization: `Bearer ${token}` };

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
    const error = new Error(`${label}: HTTP ${response.status} ${body.slice(0, 800)}`);
    error.status = response.status;
    error.body = body;
    throw error;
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

/** Replicate Files API: a private URL Replicate models can read (for our audio clip). */
async function uploadToReplicate(path, contentType, filename) {
  const form = new FormData();
  form.append("content", new Blob([await readFile(path)], { type: contentType }), filename);
  const response = await fetch("https://api.replicate.com/v1/files", { method: "POST", headers: auth, body: form });
  if (!response.ok) throw new Error(`file upload: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
  const file = await response.json();
  return file.urls.get;
}

/** Run one option; a failure is recorded (with the provider's reason) and the test goes on. */
async function option_(id, title, notes, estimateUsd, runIt) {
  try {
    const { url, predictionId, seconds, extra } = await runIt();
    const file = await download(url, `${id}.mp4`);
    results.push({ id, title, notes, estimateUsd, predictionId, generationSeconds: seconds,
      clipSeconds: await mediaSeconds(file), file: `${id}.mp4`, ...extra });
  } catch (error) {
    console.error(`\n✘ ${title}: ${error.message}`);
    results.push({ id, title, notes, estimateUsd, error: error.message });
  }
}

// 1. Character sheet (or the user's own image).
let sheetUrl = userImage;
if (!sheetUrl) {
  const sheet = await predict("black-forest-labs/flux-2-max", {
    prompt: `Character reference sheet of ${character}. Full body front view and three-quarter view side by side, neutral pose, plain light grey background, even studio lighting. ${style} No text.`,
    aspect_ratio: "16:9", output_format: "png",
  }, "Character sheet (FLUX 2 Max)");
  sheetUrl = sheet.url;
  await download(sheetUrl, "character-sheet.png");
}

// 2. Scene keyframes with the character (FLUX 2 Pro, sheet as input_images).
const keyframe = async (shot, filename, label) => {
  const result = await predict("black-forest-labs/flux-2-pro", {
    prompt: `${shot} The character is ${character}. Setting: ${setting}. ${style} Keep the character identical to the reference image. No text, no logos.`,
    input_images: [sheetUrl], aspect_ratio: aspect, output_format: "png",
  }, label);
  await download(result.url, filename);
  return result.url;
};
const speakingFrame = await keyframe(
  "Medium close-up of the character facing the camera, mouth slightly open as if about to speak, expressive eyes, shallow depth of field.",
  "keyframe-speaking.png", "Speaking keyframe (FLUX 2 Pro + reference)");
const actionFrame = await keyframe(
  "Wide shot: the character climbs the temple steps toward a glowing carved stone door, seen from behind and slightly low.",
  "keyframe-action.png", "Action keyframe (FLUX 2 Pro + reference)");

// A. Pro-avatar on the scene keyframe, CreatVid voice speaks the line.
const cameraPrompt = "The character speaks the line to camera with natural expressions and hand gestures. Slow cinematic dolly-in, leaves drift in the warm light, the background stays alive with gentle motion.";
let lineAudioPath = null;
await option_("A-pro-avatar", "A · Pro Avatar on scene keyframe (CreatVid voice)",
  "Today's 3D model, but on a scene keyframe instead of a plain portrait, with a camera prompt. Cheapest; lip sync expected to be best.",
  0.3, async () => {
    const take = await predict("prunaai/p-video-2-pro-avatar", {
      image: speakingFrame, voice_script: line, voice, voice_language: "English (US)",
      voice_prompt: "Speak with wonder and quiet excitement, natural pauses.",
      prompt: cameraPrompt, prompt_upsampling: true, resolution: "768p",
    }, "A · Pro Avatar");
    // Its audio becomes the shared line for B and C, so every option says the same words in the same voice.
    const mp4 = await download(take.url, "A-pro-avatar.mp4");
    lineAudioPath = join(outDir, "line.mp3");
    await run(ffmpeg, ["-y", "-loglevel", "error", "-i", mp4, "-vn", "-ac", "1", "-b:a", "128k", lineAudioPath]);
    return take;
  });

// B. Pro-reference with keep_audio: camera motion + (maybe) lip sync in one call.
if (lineAudioPath) {
  const lineSeconds = (await mediaSeconds(lineAudioPath)) ?? 6;
  const duration = Math.min(15, Math.max(5, Math.round(lineSeconds)));
  const audioUrl = await uploadToReplicate(lineAudioPath, "audio/mpeg", "line.mp3");
  await option_("B-pro-reference-audio", "B · Pro Reference + keep_audio (our voice clip)",
    "Character sheet + keyframe + our line as the soundtrack. Pruna's docs don't say whether it lip-syncs; this is what the test checks. Best option if it does.",
    0.2, async () => {
      const base = {
        prompt: `${cameraPrompt} The character says: "${line}"`,
        image: [sheetUrl], first_frame_image: speakingFrame, keep_audio: true,
        duration, resolution: "768p", mode: "cost", aspect_ratio: aspect, prompt_upsampler: "turbo",
      };
      try {
        return await predict("prunaai/p-video-2-pro-reference", { ...base, audio: [audioUrl] }, "B · Pro Reference + audio");
      } catch (error) {
        // The schema may take one audio file as a string rather than a list.
        if (error.status !== 422 || !/audio/i.test(error.body ?? "")) throw error;
        return predict("prunaai/p-video-2-pro-reference", { ...base, audio: audioUrl }, "B · Pro Reference + audio (string)");
      }
    });
} else {
  results.push({ id: "B-pro-reference-audio", title: "B · Pro Reference + keep_audio", error: "Skipped: option A failed, so there was no line audio." });
}

// C. Action shot (no speech): camera motion and character consistency.
await option_("C-action-shot", "C · Action shot (Pro Reference, no speech)",
  "The ~60% of a story that isn't talking: character moving through the world, camera motion, ambient sound.",
  0.17, () => predict("prunaai/p-video-2-pro-reference", {
    prompt: "The character climbs the last temple steps and reaches toward the glowing stone door; the camera cranes up and pushes in past them toward the door. Natural ambient jungle sounds, no speech, no music.",
    image: [sheetUrl], first_frame_image: actionFrame, duration: 6,
    resolution: "768p", mode: "cost", aspect_ratio: aspect, prompt_upsampler: "turbo",
  }, "C · Action shot"));

// D (optional). Veo 3.1 Fast with native dialogue.
if (flag("veo")) {
  await option_("D-veo-fast", "D · Veo 3.1 Fast, native dialogue",
    "Google's model writes the voice itself from the quoted line. Expect strong motion, but a different voice from shot to shot, at about 3-5x the cost.",
    1.2, () => predict("google/veo-3.1-fast", {
      prompt: `${cameraPrompt} The character says in a warm, wondering voice: "${line}"`,
      image: speakingFrame, duration: 8, resolution: "720p", generate_audio: true, aspect_ratio: aspect,
    }, "D · Veo 3.1 Fast"));
}

// Summary + side-by-side page.
const summary = { createdAt: new Date().toISOString(), character, setting, line, voice, aspect, sheetUrl, results };
await writeFile(join(outDir, "summary.json"), JSON.stringify(summary, null, 2));
const escape = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cards = results.map((r) => `
  <section>
    <h2>${escape(r.title)}</h2>
    ${r.error ? `<p class="error">Failed: ${escape(r.error)}</p>` : `<video src="${escape(r.file)}" controls playsinline></video>`}
    <p>${escape(r.notes)}</p>
    <p class="meta">≈ $${r.estimateUsd ?? "?"} · ${r.clipSeconds ?? "?"}s clip · generated in ${r.generationSeconds ?? "?"}s${r.predictionId ? ` · ${escape(r.predictionId)}` : ""}</p>
  </section>`).join("");
await writeFile(join(outDir, "index.html"), `<!doctype html><meta charset="utf-8"><title>3D Character model test</title>
<style>
  body{font:15px/1.5 system-ui,sans-serif;margin:24px;background:#111;color:#eee}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}
  section{background:#1c1c1c;border-radius:10px;padding:14px}
  video,img{width:100%;border-radius:6px;background:#000}
  h2{font-size:16px;margin:0 0 8px}.meta{color:#999;font-size:13px}.error{color:#f88}
  ol{line-height:1.9}
</style>
<h1>3D Character model test</h1>
<p><b>Line:</b> “${escape(line)}” · <b>Voice:</b> ${escape(voice)} · <b>Aspect:</b> ${escape(aspect)}</p>
<div class="grid">
  <section><h2>Character sheet</h2><img src="${userImage ? escape(userImage) : "character-sheet.png"}"></section>
  <section><h2>Speaking keyframe</h2><img src="keyframe-speaking.png"></section>
  <section><h2>Action keyframe</h2><img src="keyframe-action.png"></section>
</div>
<h2 style="margin-top:28px">Clips</h2>
<div class="grid">${cards}</div>
<h2 style="margin-top:28px">Score each clip from 1 to 5</h2>
<ol>
  <li><b>Lip sync:</b> do the mouth shapes match the words?</li>
  <li><b>Camera motion:</b> does the camera really move, or is it a still shot with a moving face?</li>
  <li><b>Scene life:</b> does the background move (leaves, light, depth)?</li>
  <li><b>Character match:</b> does it look like the same character as the sheet?</li>
  <li><b>Body acting:</b> gestures and expressions, beyond the mouth.</li>
  <li><b>Glitches:</b> warped hands or faces, flicker, sudden jumps.</li>
</ol>
<p>Send the scores (and summary.json) back; they decide the speaking-shot model for the 3D Story format.</p>`);

console.log(`\n\nDone. Open: ${join(outDir, "index.html")}`);
const failed = results.filter((r) => r.error);
if (failed.length) console.log(`${failed.length} option(s) failed; their reasons are in summary.json and on the page.`);
