/**
 * Assembly (R1a · A5): the EDL becomes one MP4 through Remotion Lambda
 * (StudioEpisode composition on the dev site), then the engine copies it
 * into R2. Two implementations:
 * - mockAssembler: $0, "renders" by handing back the first clip (tests, mock mode)
 * - lambdaAssembler: Remotion Lambda; the client (~2.8 MB) is loaded on
 *   first use so it doesn't cost Worker startup time. Needs
 *   REMOTION_AWS_ACCESS_KEY_ID / REMOTION_AWS_SECRET_ACCESS_KEY in the
 *   Worker's env (nodejs_compat fills process.env from vars and secrets).
 */
import { STUDIO_COMPOSITION_ID, type Edl } from "./edl-types";

export type AssemblyHandle = { kind: "lambda"; renderId: string; bucketName: string } | { kind: "mock"; url: string | null };

export type AssemblyProgress = { state: "running"; progress: number } | { state: "done"; url: string } | { state: "failed"; message: string };

export interface Assembler {
  readonly id: "lambda" | "mock";
  start(edl: Edl, outName: string): Promise<AssemblyHandle>;
  progress(handle: AssemblyHandle): Promise<AssemblyProgress>;
}

export function mockAssembler(): Assembler {
  return {
    id: "mock",
    async start(edl) {
      return { kind: "mock", url: edl.clips.find((c) => c.src)?.src ?? null };
    },
    async progress(handle) {
      if (handle.kind !== "mock") return { state: "failed", message: "Not a mock render." };
      return handle.url ? { state: "done", url: handle.url } : { state: "failed", message: "mock: no clip to stand in for the video" };
    },
  };
}

export type LambdaConfig = { region: string; functionName: string; serveUrl: string; framesPerLambda?: number };

const RATE_LIMIT = /rate exceeded|toomanyrequests|too many requests|concurrency limit|throttl/i;

export class AssemblyBusy extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssemblyBusy";
  }
}

export function lambdaAssembler(config: LambdaConfig): Assembler {
  // Loaded on first use (startup CPU), CJS build aliased in the Worker config.
  const client = () => import("@remotion/lambda-client");
  const region = config.region as never;
  return {
    id: "lambda",
    async start(edl, outName) {
      const { renderMediaOnLambda } = await client();
      try {
        const out = await renderMediaOnLambda({
          region,
          functionName: config.functionName,
          serveUrl: config.serveUrl,
          composition: STUDIO_COMPOSITION_ID,
          inputProps: { edl } as unknown as Record<string, unknown>,
          codec: "h264",
          imageFormat: "jpeg",
          jpegQuality: 95,
          crf: 18,
          colorSpace: "bt709",
          privacy: "public",
          downloadBehavior: { type: "download", fileName: outName },
          maxRetries: 3,
          timeoutInMilliseconds: 120_000,
          framesPerLambda: config.framesPerLambda ?? 240,
        });
        return { kind: "lambda", renderId: out.renderId, bucketName: out.bucketName };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (RATE_LIMIT.test(message)) throw new AssemblyBusy(message);
        throw err;
      }
    },
    async progress(handle) {
      if (handle.kind !== "lambda") return { state: "failed", message: "Not a Lambda render." };
      const { getRenderProgress } = await client();
      let p: Awaited<ReturnType<typeof getRenderProgress>>;
      try {
        p = await getRenderProgress({ renderId: handle.renderId, bucketName: handle.bucketName, functionName: config.functionName, region });
      } catch (err) {
        // Throttled progress reads: just look again later.
        if (RATE_LIMIT.test(err instanceof Error ? err.message : String(err))) return { state: "running", progress: 0 };
        throw err;
      }
      if (p.fatalErrorEncountered) return { state: "failed", message: `Assembly failed: ${p.errors?.[0]?.message ?? "no details"}` };
      if (p.done && p.outputFile) return { state: "done", url: p.outputFile };
      return { state: "running", progress: p.overallProgress ?? 0 };
    },
  };
}
