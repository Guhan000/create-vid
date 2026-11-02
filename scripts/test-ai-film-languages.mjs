#!/usr/bin/env node
/**
 * Owner-run AI Film language test. NOT part of the app; costs real money.
 *
 * Question it answers: when an AI Film line is in another language, does
 * p-video-2-pro speak it correctly (pronunciation, right language, not
 * English) with good lip sync? There is no published language list for its
 * native dialogue, so check each language before promoting it.
 *
 * One keyframe of the same character, then one 7s dialogue shot per language
 * with the exact prompt shape AI Film uses ("says in Tamil, …: "<line>"").
 * Each clip is transcribed in its language (Scribe v2) and scored like the
 * pipeline's speech check (≥ 60% = the pipeline keeps the take without a
 * re-roll).
 *
 *   node --env-file=.env.local scripts/test-ai-film-languages.mjs [options]
 *
 * Options (all optional):
 *   --langs hi,ta,es      languages to test (default: all non-English AI Film languages)
 *   --image https://...   your character image (else a keyframe is generated without one)
 *   --upsampler turbo|off prompt upsampler (default turbo = AI Film "Natural")
 *   --aspect 9:16|16:9|1:1 (default 9:16)
 *   --out dir             output folder (default tmp/ai-film-languages/<time>)
 *
 * Needs REPLICATE_API_TOKEN; ELEVENLABS_API_KEY for the scores.
 * Approximate cost: $0.03 keyframe + $0.18 per language (all 12 ≈ $2.20).
 * Output: clips, summary.json and index.html (open it in a browser).
 */
import dns from "node:dns";
import net from "node:net";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] && !args[index + 1].startsWith("--") ? args[index + 1] : fallback;
};

/** One short line per language (~6 units: fits a 7s shot's budget). Meaning: "Nobody believed me, but I kept every map." */
const LINES = {
  hi: { name: "Hindi", line: "किसी ने यकीन नहीं किया, पर मैंने हर नक्शा रखा।" },
  ta: { name: "Tamil", line: "யாரும் நம்பவில்லை, ஆனால் எல்லா வரைபடங்களையும் வைத்தேன்." },
  te: { name: "Telugu", line: "ఎవరూ నమ్మలేదు, కానీ నేను ప్రతి పటం దాచాను." },
  es: { name: "Spanish", line: "Nadie me creyó, pero guardé cada mapa." },
  fr: { name: "French", line: "Personne ne m'a cru, mais j'ai gardé chaque carte." },
  de: { name: "German", line: "Niemand glaubte mir, aber ich behielt jede Karte." },
  it: { name: "Italian", line: "Nessuno mi ha creduto, ma ho tenuto ogni mappa." },
  pt: { name: "Portuguese", line: "Ninguém acreditou em mim, mas guardei cada mapa." },
  ja: { name: "Japanese", line: "誰も信じなかったけど、地図は全部取ってある。" },
  ko: { name: "Korean", line: "아무도 안 믿었지만, 지도는 다 간직했어." },
  zh: { name: "Chinese", line: "没人相信我，但我留下了每一张地图。" },
  ar: { name: "Arabic", line: "لم يصدقني أحد، لكنني احتفظت بكل خريطة." },
};
const UNSPACED = new Set(["zh", "ja"]);

const token = process.env.REPLICATE_API_TOKEN?.trim();
if (!token) {
  console.error("Set REPLICATE_API_TOKEN (e.g. node --env-file=.env.local scripts/test-ai-film-languages.mjs).");
  process.exit(1);
}
const elevenKey = process.env.ELEVENLABS_API_KEY?.trim() || null;
if (!elevenKey) console.warn("ELEVENLABS_API_KEY not set: clips won't be transcribed or scored (judge by ear).");

const langs = option("langs", Object.keys(LINES).join(",")).split(",").map((code) => code.trim()).filter(Boolean);
const unknown = langs.filter((code) => !LINES[code]);
if (unknown.length) {
  console.error(`Unknown language(s): ${unknown.join(", ")}. Choose from ${Object.keys(LINES).join(", ")}.`);
  process.exit(1);
}
const aspect = option("aspect", "9:16");
const upsampler = option("upsampler", "turbo");
const userImage = option("image", null);
if (!["9:16", "16:9", "1:1"].includes(aspect)) { console.error("--aspect must be 9:16, 16:9 or 1:1."); process.exit(1); }
if (!["turbo", "off"].includes(upsampler)) { console.error("--upsampler must be turbo or off."); process.exit(1); }
if (userImage && !userImage.startsWith("https://")) { console.error("--image must be an https:// URL."); process.exit(1); }

const outDir = resolve(option("out", join("tmp", "ai-film-languages", new Date().toISOString().replace(/[:.]/g, "-"))));
await mkdir(outDir, { recursive: true });
const auth = { Authorization: `Bearer ${token}` };
const style = "Stylized 3D animated film look, soft global illumination, rich color, expressive face.";
const character = "a friendly cartoon explorer in a red scarf and a brass pocket watch";
const voice = "a warm adult male voice, mid-30s, calm, unhurried pace";

async function predict(model, input, label) {
  const startedAt = Date.now();
  console.log(`\n▶ ${label}`);
  const response = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json", Prefer: "wait=30" },
    body: JSON.stringify({ input }),
  });
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status} ${(await response.text()).slice(0, 600)}`);
  let prediction = await response.json();
  while (["starting", "processing"].includes(prediction.status)) {
    await new Promise((done) => setTimeout(done, 3000));
    prediction = await fetch(prediction.urls.get, { headers: auth }).then((r) => r.json());
    process.stdout.write(".");
  }
  if (prediction.status !== "succeeded") throw new Error(`${label}: ${prediction.status} ${prediction.error ?? ""}`);
  console.log(` done in ${Math.round((Date.now() - startedAt) / 1000)}s`);
  return Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
}

async function download(url, filename) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download ${filename}: HTTP ${response.status}`);
  await writeFile(join(outDir, filename), Buffer.from(await response.arrayBuffer()));
  return join(outDir, filename);
}

/** Same comparison as lib/ai-film/language.ts spokenUnits (non-English). */
function units(text, code) {
  const normalized = String(text ?? "").normalize("NFC").toLocaleLowerCase(code);
  if (UNSPACED.has(code)) return [...normalized].filter((char) => /[\p{L}\p{N}]/u.test(char));
  return [...new Intl.Segmenter(code, { granularity: "word" }).segment(normalized)]
    .filter((part) => part.isWordLike).map((part) => part.segment);
}

function lineMatch(planned, heard, code) {
  const a = units(planned, code);
  const b = units(heard, code);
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

async function transcribe(path, code) {
  if (!elevenKey) return null;
  const form = new FormData();
  form.append("model_id", "scribe_v2");
  form.append("language_code", code);
  form.append("timestamps_granularity", "word");
  form.append("tag_audio_events", "false");
  form.append("file", new Blob([await readFile(path)], { type: "video/mp4" }), "clip.mp4");
  const response = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
    method: "POST", headers: { "xi-api-key": elevenKey }, body: form,
  });
  if (!response.ok) return { error: `STT HTTP ${response.status} ${(await response.text()).slice(0, 300)}` };
  const body = await response.json();
  return { text: body.text ?? "", detected: body.language_code ?? null };
}

// 1. One keyframe: the speaker faces the camera, mouth closed, about to speak (as AI Film plans it).
const keyframe = await predict("black-forest-labs/flux-2-pro", {
  prompt: `Medium close-up of ${character} facing the camera in a cozy candle-lit study, mouth closed and about to speak. ${style} No text, no logos.`,
  ...(userImage ? { input_images: [userImage] } : {}),
  aspect_ratio: aspect, output_format: "png",
}, "Keyframe (FLUX 2 Pro)");
await download(keyframe, "keyframe.png");

// 2. One dialogue shot per language.
const results = [];
for (const code of langs) {
  const { name, line } = LINES[code];
  const prompt = [
    "The explorer looks into the camera and speaks with quiet pride; candle flames flicker. Camera: slow dolly-in.",
    `The explorer (voice: ${voice}; speaks ${name} with a native accent) says in ${name}, calm and proud: "${line}"`,
    "The mouth moves in exact sync with the spoken words; only the explorer speaks, and says nothing else.",
    "Sound: soft room tone, crackling candles. No background music.",
    style,
  ].join(" ");
  try {
    const url = await predict("prunaai/p-video-2-pro", {
      prompt, image: keyframe, duration: 7, resolution: "768p", mode: "cost", aspect_ratio: aspect,
      enable_safety_filter: true, prompt_upsampler: upsampler, seed: 4100 + results.length,
    }, `${name} (${code})`);
    const file = await download(url, `${code}.mp4`);
    const transcript = await transcribe(file, code);
    results.push({ code, name, line, file: `${code}.mp4`, transcript,
      matchPercent: transcript && !transcript.error ? lineMatch(line, transcript.text, code) : null });
  } catch (error) {
    console.error(`\n✘ ${name}: ${error.message}`);
    results.push({ code, name, line, error: error.message });
  }
}

await writeFile(join(outDir, "summary.json"), JSON.stringify({ createdAt: new Date().toISOString(), aspect, upsampler, results }, null, 2));
const escape = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cards = results.map((r) => `
  <section>
    <h2>${escape(r.name)} <span class="meta">${escape(r.code)}</span></h2>
    ${r.error ? `<p class="error">Failed: ${escape(r.error)}</p>` : `<video src="${escape(r.file)}" controls playsinline></video>`}
    <p class="meta">Planned: <span lang="${escape(r.code)}">“${escape(r.line)}”</span></p>
    ${r.transcript?.error ? `<p class="error">${escape(r.transcript.error)}</p>` : ""}
    ${r.transcript && !r.transcript.error ? `<p><b class="${(r.matchPercent ?? 0) >= 60 ? "ok" : "error"}">${r.matchPercent ?? 0}% heard</b> · detected ${escape(r.transcript.detected ?? "?")}</p>
    <p class="meta">Heard: <span lang="${escape(r.code)}">“${escape(r.transcript.text)}”</span></p>` : ""}
  </section>`).join("");
await writeFile(join(outDir, "index.html"), `<!doctype html><meta charset="utf-8"><title>AI Film language test</title>
<style>
  body{font:15px/1.5 system-ui,sans-serif;margin:24px;background:#111;color:#eee}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}
  section{background:#1c1c1c;border-radius:10px;padding:14px}
  video,img{width:100%;border-radius:6px;background:#000}
  h2{font-size:16px;margin:0 0 8px}.meta{color:#999;font-size:13px}.error{color:#f88}.ok{color:#7e7}
</style>
<h1>AI Film language test</h1>
<p>Upsampler: ${escape(upsampler)} · each clip ≈ $0.18</p>
<div class="grid"><section><h2>Keyframe</h2><img src="keyframe.png"></section>${cards}</div>
<h2>For each language, check</h2>
<ol>
  <li><b>Right language:</b> is it actually that language (not English, not a mix)?</li>
  <li><b>Pronunciation:</b> would a native speaker understand it easily?</li>
  <li><b>Lip sync:</b> does the mouth follow the words?</li>
  <li><b>Score:</b> ≥ 60% means the pipeline keeps the first take; lower means it pays for one re-roll.</li>
</ol>
<p>Send summary.json and your notes back: languages that fail can be hidden from the AI Film picker.</p>`);

console.log(`\n\nDone. Open: ${join(outDir, "index.html")}`);
