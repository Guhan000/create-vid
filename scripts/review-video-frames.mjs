import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { loadScriptModule } from "./load-script-module.mjs";

// Evaluation-only native tooling: never bundled into the Cloudflare runtime.
const execute = promisify(execFile);
const executable = (kind) => process.env[`VIDEO_QA_${kind.toUpperCase()}_PATH`] || kind;
export async function verifyVideoQaTools() {
  for (const kind of ["ffmpeg", "ffprobe"]) await execute(executable(kind), ["-version"], { timeout: 10_000, maxBuffer: 1_000_000 });
}
export async function sampleVideoFrames(filename) {
  const file = resolve(filename);
  if (!(await stat(file)).isFile()) throw new Error("Video QA needs a local video file.");
  const { stdout } = await execute(executable("ffprobe"), ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=duration,width,height", "-of", "json", file], { timeout: 30_000, maxBuffer: 1_000_000 });
  const stream = JSON.parse(stdout).streams?.[0], seconds = Number(stream?.duration);
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 180) throw new Error("Invalid QA video duration.");
  const frames = [];
  for (let i = 0; i < 8; i++) {
    const time = Math.max(0, (seconds - 0.1) * i / 7);
    const { stdout: frame } = await execute(executable("ffmpeg"), ["-v", "error", "-ss", String(time), "-i", file,
      "-frames:v", "1", "-vf", "scale=768:768:force_original_aspect_ratio=decrease", "-f", "image2pipe", "-vcodec", "mjpeg", "pipe:1"],
    { encoding: "buffer", timeout: 30_000, maxBuffer: 8_000_000 });
    if (!frame.length) throw new Error("Could not decode a sampled video frame.");
    frames.push(`data:image/jpeg;base64,${frame.toString("base64")}`);
  }
  return { frames, durationSeconds: seconds, width: stream.width, height: stream.height };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve("scripts/review-video-frames.mjs")) {
  const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (!process.argv.includes("--live")) {
    console.log("No paid calls. Use --live --file=/path/to/video.mp4 --brief=... [--reference=https://...] with ffmpeg/ffprobe installed and OPENAI_API_KEY set.");
  } else {
    if (!option("file") || !option("brief") || !process.env.OPENAI_API_KEY) throw new Error("Missing video QA file, brief or OPENAI_API_KEY.");
    const sample = await sampleVideoFrames(option("file"));
    const { reviewVisualFrames } = await loadScriptModule("lib/video-quality/visual-review.ts");
    const review = await reviewVisualFrames({ frames: sample.frames, brief: option("brief"), referenceUrl: option("reference") });
    console.log(JSON.stringify({ ...sample, frames: undefined, review, humanReview: "pending",
      note: "Sampled-frame QA does not prove every frame is artifact-free or that the narration/music is good." }));
    if (review.status !== "approved") process.exitCode = 1;
  }
}
