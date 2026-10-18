import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";
import { readFile } from "node:fs/promises";
import { measureFile } from "./process";
const exec = promisify(execFile);
export async function inspectMedia(
  path: string,
  directory: string,
  kind: "audio" | "video" | "image",
) {
  const signal = AbortSignal.timeout(150_000);
  const formats =
    kind === "image" ? "jpeg_pipe,png_pipe,webp_pipe,image2" : "mp3,mov,wav";
  const { stdout } = await exec(
    process.env.AUDIO_MASTERING_FFPROBE || "ffprobe",
    [
      "-v",
      "error",
      "-max_alloc",
      "67108864",
      "-protocol_whitelist",
      "file,pipe",
      "-format_whitelist",
      formats,
      "-show_streams",
      "-show_format",
      "-of",
      "json",
      path,
    ],
    { timeout: 20_000, maxBuffer: 1024 * 1024, signal },
  );
  const metadata = JSON.parse(stdout);
  const duration = kind === "image" ? 1 : Number(metadata.format?.duration);
  if (!Number.isFinite(duration) || duration <= 0 || duration > 600)
    throw new Error("Invalid inspection duration.");
  const streams = metadata.streams as {
    codec_type: string;
    width?: number;
    height?: number;
  }[];
  const video = streams.find((s) => s.codec_type === "video");
  const hasAudio = streams.some((s) => s.codec_type === "audio");
  const frames: string[] = [];
  const ffmpeg = process.env.AUDIO_MASTERING_FFMPEG || "ffmpeg";
  if (kind !== "audio") {
    if (!video?.width || !video.height)
      throw new Error("Missing video stream.");
    for (let i = 0; i < (kind === "video" ? 8 : 1); i++) {
      const output = join(directory, `sample-${i}.jpg`);
      await exec(
        ffmpeg,
        [
          "-v",
          "error",
          "-nostdin",
          "-max_alloc",
          "67108864",
          "-threads",
          "2",
          "-protocol_whitelist",
          "file,pipe",
          "-format_whitelist",
          formats,
          ...(kind === "video"
            ? ["-ss", String((Math.max(0, duration - 0.1) * i) / 7)]
            : []),
          "-i",
          path,
          "-frames:v",
          "1",
          "-vf",
          "scale=640:640:force_original_aspect_ratio=decrease",
          "-y",
          output,
        ],
        { timeout: 15_000, maxBuffer: 1024 * 1024, signal },
      );
      frames.push(
        `data:image/jpeg;base64,${(await readFile(output)).toString("base64")}`,
      );
    }
  }
  let audio: {
    integratedLufs: number;
    truePeakDbtp: number;
    longestSilenceSeconds: number;
  } | null = null;
  if (hasAudio && kind === "audio") {
    const measured = await measureFile(path, -16, signal);
    const { stderr } = await exec(
      ffmpeg,
      [
        "-hide_banner",
        "-nostdin",
        "-threads",
        "2",
        "-protocol_whitelist",
        "file,pipe",
        "-format_whitelist",
        "mp3,mov,wav",
        "-i",
        path,
        "-vn",
        "-af",
        "silencedetect=noise=-45dB:d=0.5",
        "-f",
        "null",
        "-",
      ],
      { timeout: 30_000, maxBuffer: 1024 * 1024, signal },
    );
    const silences = [...stderr.matchAll(/silence_duration: ([\d.]+)/g)].map(
      (m) => Number(m[1]),
    );
    audio = {
      integratedLufs: measured.integratedLufs,
      truePeakDbtp: measured.truePeakDbtp,
      longestSilenceSeconds: Math.max(0, ...silences),
    };
  }
  return {
    version: 1,
    duration,
    width: video?.width ?? null,
    height: video?.height ?? null,
    hasAudio,
    frames,
    audio,
  };
}
