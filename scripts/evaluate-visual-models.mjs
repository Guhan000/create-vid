import { loadScriptModule } from "./load-script-module.mjs";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sampleVideoFrames, verifyVideoQaTools } from "./review-video-frames.mjs";

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const candidates = {
  "flux-schnell": "black-forest-labs/flux-schnell",
  "flux-2-pro": "black-forest-labs/flux-2-pro",
  "flux-2-max": "black-forest-labs/flux-2-max",
  "flux-3-image": "black-forest-labs/flux-3-image",
  "p-video": "prunaai/p-video",
  "p-video-2": "prunaai/p-video-2",
};
if (!process.argv.includes("--live")) {
  console.log(JSON.stringify({ mode: "offline-inventory", candidates,
    review: ["identity", "wardrobe/product consistency", "action relevance", "crop safety", "hands/anatomy", "text/watermark artifacts", "motion", "usable seconds", "latency", "cost"],
    note: "No provider calls. --live requires --model, --prompt and REPLICATE_API_TOKEN. Video requires --image. Flux 3 optionally accepts --reference. Output URLs expire; save evaluation artifacts securely." }, null, 2));
} else {
  const key = option("model"), modelId = candidates[key], prompt = option("prompt");
  if (!modelId || !prompt || !process.env.REPLICATE_API_TOKEN) throw new Error("Provide a supported --model, --prompt and REPLICATE_API_TOKEN. Live evaluations incur charges.");
  const video = modelId.startsWith("prunaai/");
  const reference = option("reference"), image = option("image"), ending = option("last-frame");
  for (const url of [reference, image, ending].filter(Boolean)) if (new URL(url).protocol !== "https:") throw new Error("Images must use HTTPS.");
  if (reference && key !== "flux-3-image") throw new Error("--reference is only supported for Flux 3 Image.");
  if (video && !image) throw new Error("Video evaluation requires --image (an approved anchor URL).");
  const duration = Number(option("duration") ?? 6);
  const aspect = option("aspect") ?? "9:16";
  if (!["9:16", "16:9", "1:1"].includes(aspect)) throw new Error("Unsupported aspect ratio.");
  const startedAt = Date.now();
  if (process.argv.includes("--qa") && !process.env.OPENAI_API_KEY) throw new Error("--qa requires OPENAI_API_KEY and incurs review charges.");
  if (process.argv.includes("--qa") && video) await verifyVideoQaTools();
  const billedCostUsd = option("billed-cost") === undefined ? null : Number(option("billed-cost"));
  if (billedCostUsd !== null && (!Number.isFinite(billedCostUsd) || billedCostUsd <= 0)) throw new Error("--billed-cost must be an actual positive total, including QA.");
  const result = video
    ? await (await loadScriptModule("lib/replicate/p-video.ts")).generatePVideoUrl({
      modelId, prompt, imageUrl: image, lastFrameImageUrl: ending, durationSeconds: duration,
      resolution: process.argv.includes("--preview") ? "720p" : "1080p", draft: process.argv.includes("--preview"),
      fps: 24, saveAudio: false, promptUpsampling: true,
    })
    : await (await loadScriptModule("lib/replicate/flux-schnell.ts")).generateFluxImageUrl({
      modelId, prompt, aspectRatio: aspect, referenceImages: reference ? [reference] : undefined,
    });
  let review = null;
  if (process.argv.includes("--qa")) {
    const { reviewVisualFrames } = await loadScriptModule("lib/video-quality/visual-review.ts");
    if (!video) review = await reviewVisualFrames({ frames: [result.imageUrl], referenceUrl: reference, brief: prompt });
    else {
      const directory = await mkdtemp(join(tmpdir(), "creatvid-visual-eval-"));
      try {
        const response = await fetch(result.videoUrl, { signal: AbortSignal.timeout(60_000) });
        if (!response.ok || !response.body) throw new Error("Could not download evaluation clip.");
        const chunks = []; let size = 0;
        for await (const chunk of response.body) {
          size += chunk.byteLength;
          if (size > 100_000_000) throw new Error("Evaluation clip exceeds 100MB safety limit.");
          chunks.push(chunk);
        }
        const file = join(directory, "clip.mp4");
        await writeFile(file, Buffer.concat(chunks));
        const sample = await sampleVideoFrames(file);
        review = await reviewVisualFrames({ frames: sample.frames, referenceUrl: image, brief: prompt });
      } finally { await rm(directory, { recursive: true, force: true }); }
    }
  }
  console.log(JSON.stringify({ modelId, predictionId: result.predictionId,
    outputUrl: video ? result.videoUrl : result.imageUrl, elapsedMs: Date.now() - startedAt,
    requestedDurationSeconds: video ? duration : null, costUsd: billedCostUsd, reviewStatus: review?.status ?? "pending", review,
    note: "Read billed cost from the provider prediction/dashboard. Successful generation is not a quality pass." }));
  if (review?.status === "rejected") process.exitCode = 1;
}
