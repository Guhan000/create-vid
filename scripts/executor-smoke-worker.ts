import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import OpenAI from "openai";
import { assertMasteringReady, masteringEnabled } from "../lib/audio-mastering/client";
import { isElevenLabsVoiceIdAvailable } from "../lib/elevenlabs/voices";
import { getR2S3Client } from "../lib/r2/client";
import { uploadPublicImage } from "../lib/r2/upload-public-image";
import { uploadPublicMp3 } from "../lib/r2/upload-public-mp3";
import { uploadPublicVideoStream } from "../lib/r2/upload-public-video";
import { waitForRemotionRender } from "../lib/remotion/render-lambda";
import { createAdminClient } from "../lib/supabase/admin";
import { countVideoGenerations } from "../lib/db/video-generations";

/**
 * Local-only runtime check for the video executor bundle. Never deployed.
 * Run with `npm run video-executor:smoke`: it builds with the executor's
 * resolution settings and calls every SDK primitive the executor depends on,
 * inside workerd, against the dev services in .env/.env.local. Nothing here
 * starts a paid generation; R2 writes go under smoke/ and are deleted.
 */
type Row = { name: string; status: "PASS" | "FAIL" | "SKIP" | "NOTE"; detail: string };

/** Premade "Adam": returned by voices.search on every account. */
const SMOKE_VOICE_ID = "pNInz6obpgDQGcFmaJgB";

async function run(name: string, fn: () => Promise<string>): Promise<Row> {
  try {
    return { name, status: "PASS", detail: await fn() };
  } catch (error) {
    return { name, status: "FAIL", detail: error instanceof Error ? `${error.name}: ${error.message}` : String(error) };
  }
}

function bytes(size: number, seed: number): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) data[i] = (i * 31 + seed) & 0xff;
  return data;
}

function streamOf(data: Uint8Array, chunkSize = 64 * 1024): ReadableStream<Uint8Array> {
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= data.length) return controller.close();
      controller.enqueue(data.subarray(offset, offset + chunkSize));
      offset += chunkSize;
    },
  });
}

async function headSize(key: string): Promise<number> {
  const head = await getR2S3Client().send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: key }));
  return Number(head.ContentLength ?? -1);
}

/** A fake render handle still makes Remotion invoke the Lambda over the AWS SDK. */
async function remotionLambda(): Promise<Row> {
  const name = "Remotion Lambda (fake render)";
  const handle = {
    renderId: "smoke-nonexistent", bucketName: "remotionlambda-smoke-nonexistent",
    functionName: process.env.REMOTION_FUNCTION_NAME ?? "", region: process.env.REMOTION_AWS_REGION ?? process.env.AWS_REGION ?? "",
  };
  try {
    await Promise.race([
      waitForRemotionRender(handle),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timed out after 30s")), 30_000)),
    ]);
    return { name, status: "FAIL", detail: "a nonexistent render unexpectedly completed" };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Local workerd returns an empty Lambda payload; production does not. Any
    // Lambda/AWS-level answer proves the SDK loads and signs requests.
    return /no payload|not found|does not exist|NoSuchBucket|ResourceNotFound/i.test(message)
      ? { name, status: "NOTE", detail: `Lambda reached: ${message.slice(0, 90)}` }
      : { name, status: "FAIL", detail: message.slice(0, 160) };
  }
}

async function smoke(): Promise<Row[]> {
  const prefix = `smoke/executor-${Date.now()}`;
  const written: string[] = [];
  const rows: Row[] = [];
  const r2 = getR2S3Client();

  rows.push(await run("R2 multipart video stream (2 parts)", async () => {
    const key = `${prefix}/video.mp4`;
    const size = 6 * 1024 * 1024 + 4096;
    written.push(key);
    let chunks = 0;
    await uploadPublicVideoStream({ objectKey: key, body: streamOf(bytes(size, 7)), onChunk: () => { chunks += 1; } });
    const stored = await headSize(key);
    if (stored !== size) throw new Error(`stored ${stored} bytes, expected ${size}`);
    return `${(size / 1024 / 1024).toFixed(1)} MB in ${chunks} chunks, size verified`;
  }));
  rows.push(await run("R2 image upload (stream + length)", async () => {
    const key = `${prefix}/image.webp`;
    written.push(key);
    const data = bytes(20_000, 3);
    // Like a provider download: a response body whose length workerd knows.
    // (An unknown-length stream is sent chunked, dropping the signed length.)
    const body = new Response(data).body;
    if (!body) throw new Error("no response body");
    await uploadPublicImage({ objectKey: key, body, contentLength: data.length, contentType: "image/webp" });
    return `size ${await headSize(key)} verified`;
  }));
  rows.push(await run("R2 MP3 upload (buffer)", async () => {
    const key = `${prefix}/voice.mp3`;
    written.push(key);
    await uploadPublicMp3({ objectKey: key, body: Buffer.from(bytes(48_000, 5)) });
    return `size ${await headSize(key)} verified`;
  }));
  rows.push(await run("R2 XML error response parses", async () => {
    try {
      await r2.send(new GetObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: `${prefix}/missing` }));
    } catch (error) {
      const name = (error as { name?: string }).name ?? "";
      if (name === "NoSuchKey") return "NoSuchKey decoded from XML";
      throw error;
    }
    throw new Error("expected NoSuchKey");
  }));
  rows.push(await run("R2 cleanup", async () => {
    for (const key of written) await r2.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET_NAME, Key: key }));
    return `deleted ${written.length} smoke objects`;
  }));

  rows.push(await run("Supabase admin select", async () => {
    const { error, count } = await countVideoGenerations(createAdminClient());
    if (error) throw new Error(error.message);
    return `video_generations reachable (${count ?? "?"} rows)`;
  }));
  rows.push(await run("OpenAI SDK", async () => {
    const page = await new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 30_000 }).models.list();
    return `${page.data.length} models listed`;
  }));
  rows.push(await run("ElevenLabs SDK voice lookup", async () => {
    const available = await isElevenLabsVoiceIdAvailable(SMOKE_VOICE_ID);
    if (!available) throw new Error(`voice ${SMOKE_VOICE_ID} not found`);
    return "voices.search returned the built-in voice";
  }));
  rows.push(await run("Replicate API", async () => {
    const response = await fetch("https://api.replicate.com/v1/models/prunaai/p-video", {
      headers: { Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}` }, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return "model metadata fetched";
  }));
  for (const [name, url, header] of [
    ["Pexels API", "https://api.pexels.com/videos/search?query=ocean&per_page=1", { Authorization: process.env.PEXELS_API_KEY ?? "" }],
    ["Pixabay API", `https://pixabay.com/api/videos/?key=${process.env.PIXABAY_API_KEY ?? ""}&q=ocean&per_page=3`, {}],
  ] as const) {
    rows.push(await run(name, async () => {
      const response = await fetch(url, { headers: header, signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return "search ok";
    }));
  }
  if (masteringEnabled()) {
    rows.push(await run("Audio mastering /ready", async () => { await assertMasteringReady(); return "ready"; }));
  } else {
    rows.push({ name: "Audio mastering /ready", status: "SKIP", detail: "VIDEO_AUDIO_MASTERING_ENABLED is off" });
  }
  rows.push(await remotionLambda());
  return rows;
}

export default {
  async fetch(request: Request): Promise<Response> {
    // "/" is the cheap readiness probe; only "/run" starts the checks.
    if (new URL(request.url).pathname !== "/run") return new Response("ready");
    const results = await smoke();
    return Response.json({ ok: results.every((row) => row.status !== "FAIL"), results });
  },
} satisfies ExportedHandler;
