import { createServer, type IncomingMessage } from "node:http";
import { execFile } from "node:child_process";
import { createHash, timingSafeEqual } from "node:crypto";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { getR2S3Client } from "../../lib/r2/client";
import { uploadPublicVideo } from "../../lib/r2/upload-public-video";
import { publicObjectUrl } from "../../lib/r2/public-url";
import { validateMasteringReport } from "../../lib/audio-mastering/contract";
import { masterFile } from "./process";
import { inspectMedia } from "./inspect";

export function authorize(header: string | undefined, token: string): boolean {
  const actual = Buffer.from(header ?? ""),
    expected = Buffer.from(`Bearer ${token}`);
  return (
    token.length >= 32 &&
    actual.length === expected.length &&
    timingSafeEqual(actual, expected)
  );
}
export function approvedSource(source: unknown, hosts: string[]): URL {
  if (typeof source !== "string" || source.length > 4096)
    throw new Error("Invalid source URL.");
  const url = new URL(source);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443") ||
    !hosts.includes(url.hostname) ||
    /^([\d.]+|\[.*\]|localhost)$/i.test(url.hostname)
  )
    throw new Error("Source host is not approved.");
  return url;
}
async function body(
  request: AsyncIterable<Uint8Array>,
  maxBytes: number,
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw new Error("Request exceeds media size limit.");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
async function masterVideo(request: IncomingMessage, directory: string) {
  const { sourceUrl } = JSON.parse(
    (await body(request, 8192)).toString("utf8"),
  );
  const url = approvedSource(
    sourceUrl,
    (process.env.AUDIO_MASTERING_SOURCE_HOSTS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const key = `audio-mastering/${createHash("sha256").update(`v1:${url.href}`).digest("hex")}/master.mp4`;
  const bucket = process.env.R2_BUCKET_NAME;
  const base = process.env.R2_PUBLIC_BASE_URL;
  if (!bucket || !base)
    throw new Error("Missing output storage configuration.");
  try {
    const previous = await getR2S3Client().send(
      new HeadObjectCommand({ Bucket: bucket, Key: key }),
    );
    if (previous.Metadata?.mastering && previous.ContentLength)
      return {
        outputUrl: publicObjectUrl(base, key),
        outKey: key,
        bucketName: bucket,
        outputSizeInBytes: previous.ContentLength,
        mastering: validateMasteringReport(
          JSON.parse(previous.Metadata.mastering),
          "video",
        ),
      };
  } catch (error) {
    if (
      (error as { $metadata?: { httpStatusCode?: number } }).$metadata
        ?.httpStatusCode !== 404
    )
      throw error;
  }
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok || !response.body)
    throw new Error("Could not fetch source render.");
  const input = join(directory, "source.mp4"),
    output = join(directory, "master.mp4");
  // Bounded to 256 MiB; run one job per >=1 GiB service instance.
  const source = await body(
    response.body as unknown as AsyncIterable<Uint8Array>,
    256 * 1024 * 1024,
  );
  await writeFile(input, source);
  const mastering = await masterFile(input, output, "video");
  const buffer = await readFile(output);
  const outputUrl = await uploadPublicVideo({
    objectKey: key,
    body: buffer,
    contentType: "video/mp4",
    metadata: { mastering: JSON.stringify(mastering) },
  });
  return {
    outputUrl,
    outKey: key,
    bucketName: bucket,
    outputSizeInBytes: buffer.length,
    mastering,
  };
}

export function startMasteringServer() {
  const token = process.env.AUDIO_MASTERING_TOKEN?.trim() ?? "";
  if (token.length < 32)
    throw new Error("AUDIO_MASTERING_TOKEN must be at least 32 characters.");
  let busy = false;
  const ready = new Promise<boolean>((resolve) =>
    execFile(
      process.env.AUDIO_MASTERING_FFMPEG || "ffmpeg",
      ["-hide_banner", "-filters"],
      { timeout: 5000 },
      (error, stdout) => resolve(!error && stdout.includes("loudnorm")),
    ),
  );
  const server = createServer(async (request, response) => {
    if (request.method === "GET" && request.url === "/health") {
      response.writeHead(200).end("ok");
      return;
    }
    if (!authorize(request.headers.authorization, token)) {
      response.writeHead(401).end();
      return;
    }
    if (request.method === "GET" && request.url === "/ready") {
      response.writeHead((await ready) && !busy ? 200 : 503).end();
      return;
    }
    if (
      request.method !== "POST" ||
      !["/audio/voice", "/audio/music", "/video", "/inspect"].includes(
        request.url ?? "",
      )
    ) {
      response.writeHead(404).end();
      return;
    }
    if (busy) {
      response.writeHead(429, { "Retry-After": "10" }).end();
      return;
    }
    busy = true;
    let directory: string | undefined;
    try {
      directory = await mkdtemp(join(tmpdir(), "creatvid-master-"));
      if (request.url === "/inspect") {
        const payload = JSON.parse(
          (await body(request, 8192)).toString("utf8"),
        );
        if (!["audio", "video", "image"].includes(payload.kind))
          throw new Error("Invalid inspection kind.");
        const url = approvedSource(
          payload.sourceUrl,
          (process.env.AUDIO_MASTERING_SOURCE_HOSTS ?? "")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        );
        const source = await fetch(url, {
          redirect: "error",
          signal: AbortSignal.timeout(60_000),
        });
        if (!source.ok || !source.body)
          throw new Error("Inspection source unavailable.");
        const path = join(
          directory,
          payload.kind === "audio" ? "source.mp3" : "source.mp4",
        );
        await writeFile(
          path,
          await body(
            source.body as unknown as AsyncIterable<Uint8Array>,
            payload.kind === "video" ? 256 * 1024 * 1024 : 32 * 1024 * 1024,
          ),
        );
        const result = await inspectMedia(path, directory, payload.kind);
        response
          .writeHead(200, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          })
          .end(JSON.stringify(result));
      } else if (request.url === "/video") {
        const result = await masterVideo(request, directory);
        response
          .writeHead(200, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          })
          .end(JSON.stringify(result));
      } else {
        const kind = request.url === "/audio/voice" ? "voice" : "music";
        const input = join(directory, "source.mp3"),
          output = join(directory, "master.mp3");
        await writeFile(input, await body(request, 32 * 1024 * 1024));
        const report = await masterFile(input, output, kind);
        response
          .writeHead(200, {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store",
            "X-Mastering-Report": JSON.stringify(report),
          })
          .end(await readFile(output));
      }
    } catch (error) {
      // Never leak signed media URLs, command output or storage credentials.
      console.warn("Audio mastering failed", {
        errorType: error instanceof Error ? error.name : "UnknownError",
        route: request.url === "/video" ? "video" : "audio",
      });
      response.writeHead(422, { "Content-Type": "application/json" }).end(
        JSON.stringify({
          error: "Mastering failed validation or processing.",
        }),
      );
    } finally {
      try {
        if (directory) await rm(directory, { recursive: true, force: true });
      } catch {
        console.warn("Audio mastering temporary-file cleanup failed");
      } finally {
        busy = false;
      }
    }
  });
  server.requestTimeout = 60_000;
  server.headersTimeout = 15_000;
  server.listen(Number(process.env.PORT || 8080), "0.0.0.0");
  return server;
}
