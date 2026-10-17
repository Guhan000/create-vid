import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  MASTERING_TARGETS,
  validateMasteringReport,
  type MasteringKind,
  type LoudnessMeasurement,
} from "../../lib/audio-mastering/contract";

const exec = promisify(execFile);
type Analysis = LoudnessMeasurement & { threshold: number; offset: number };
export function parseLoudness(stderr: string): Analysis {
  const json = stderr.match(/\{\s*"input_i"[\s\S]*?\}/g)?.at(-1);
  if (!json) throw new Error("FFmpeg did not report loudness.");
  const raw = JSON.parse(json);
  const result = {
    integratedLufs: Number(raw.input_i),
    truePeakDbtp: Number(raw.input_tp),
    loudnessRangeLu: Number(raw.input_lra),
    threshold: Number(raw.input_thresh),
    offset: Number(raw.target_offset),
  };
  if (!Object.values(result).every(Number.isFinite))
    throw new Error("Audio is silent or has invalid loudness measurements.");
  return result;
}
async function ffmpeg(args: string[], signal?: AbortSignal) {
  return exec(
    process.env.AUDIO_MASTERING_FFMPEG || "ffmpeg",
    [
      "-hide_banner",
      "-nostdin",
      "-threads",
      "2",
      "-max_alloc",
      "67108864",
      "-format_whitelist",
      "mp3,mov,wav",
      ...args,
    ],
    { timeout: 120_000, maxBuffer: 2 * 1024 * 1024, signal },
  );
}
export async function measureFile(
  path: string,
  target: number,
  signal?: AbortSignal,
): Promise<Analysis> {
  const { stderr } = await ffmpeg(
    [
      "-protocol_whitelist",
      "file,pipe",
      "-i",
      path,
      "-map",
      "0:a:0",
      "-vn",
      "-af",
      `loudnorm=I=${target}:TP=-1.5:LRA=11:print_format=json`,
      "-f",
      "null",
      "-",
    ],
    signal,
  );
  return parseLoudness(stderr);
}
/** Two-pass EBU R128, then remeasure the encoded output (including codec overshoot). */
export async function masterFile(
  input: string,
  output: string,
  kind: MasteringKind,
) {
  const target = MASTERING_TARGETS[kind];
  const signal = AbortSignal.timeout(180_000);
  const before = await measureFile(input, target, signal);
  for (let attempt = 0; attempt < 2; attempt++) {
    const ceiling = attempt === 0 ? -1.5 : -2.5;
    const filter = `loudnorm=I=${target}:TP=${ceiling}:LRA=11:measured_I=${before.integratedLufs}:measured_TP=${before.truePeakDbtp}:measured_LRA=${before.loudnessRangeLu}:measured_thresh=${before.threshold}:offset=${before.offset}:linear=true`;
    await ffmpeg(
      [
        "-y",
        "-protocol_whitelist",
        "file,pipe",
        "-i",
        input,
        "-map",
        "0:a:0",
        ...(kind === "video"
          ? ["-map", "0:v:0", "-c:v", "copy", "-movflags", "+faststart"]
          : []),
        "-af",
        filter,
        "-ar",
        "48000",
        "-c:a",
        kind === "video" ? "aac" : "libmp3lame",
        "-b:a",
        kind === "video" ? "192k" : "128k",
        output,
      ],
      signal,
    );
    const after = await measureFile(output, target, signal);
    const report = {
      version: 1 as const,
      kind,
      targetLufs: target,
      ceilingDbtp: -1,
      before,
      after,
    };
    if (after.truePeakDbtp <= -1) return validateMasteringReport(report, kind);
  }
  throw new Error(
    "Encoded output exceeds true-peak ceiling after bounded retry.",
  );
}
