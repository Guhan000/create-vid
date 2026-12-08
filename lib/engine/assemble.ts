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

/** `functionName` (R7): the function that renders it (absent on older handles: the shared one). */
export type AssemblyHandle = { kind: "lambda"; renderId: string; bucketName: string; functionName?: string } | { kind: "mock"; url: string | null };

export type AssemblyProgress = { state: "running"; progress: number } | { state: "done"; url: string } | { state: "failed"; message: string };

export interface Assembler {
  readonly id: "lambda" | "mock";
  /** R7: why this video can't be rendered here (a long one without the long function), before anything is held. */
  refuse?(edl: Pick<Edl, "seconds" | "fps">): string | null;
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

/**
 * `longFunctionName` (R7 · L-D15): a second function with a 900 s timeout
 * for anything over 3 minutes (REMOTION_LONG_FUNCTION_NAME). Without it a
 * long render is refused with a message naming the setting.
 */
export type LambdaConfig = { region: string; functionName: string; serveUrl: string; framesPerLambda?: number; longFunctionName?: string };

/** Videos longer than this render on the long function. */
export const LONG_RENDER_SECONDS = 180;
/** One render uses at most about this many Lambdas. */
export const MAX_LAMBDAS = 150;

export class LongRenderUnavailable extends Error {
  constructor() {
    super("Videos over 3 minutes need the long render function. Set REMOTION_LONG_FUNCTION_NAME on the engine (docs/studio/r7-plan.md L-D15).");
    this.name = "LongRenderUnavailable";
  }
}

/**
 * Where and how a video renders (pure): the shared function up to 3
 * minutes, the long one past that; `framesPerLambda` grows with length so a
 * render uses at most about 150 Lambdas (never under 240, or the configured value).
 */
export function lambdaRoute(config: Pick<LambdaConfig, "functionName" | "longFunctionName" | "framesPerLambda">, edl: Pick<Edl, "seconds" | "fps">): { functionName: string; framesPerLambda: number; timeoutInMilliseconds: number; long: boolean } {
  const long = edl.seconds > LONG_RENDER_SECONDS;
  const functionName = long ? config.longFunctionName?.trim() : config.functionName;
  if (!functionName) throw new LongRenderUnavailable();
  const frames = Math.ceil(edl.seconds * (edl.fps || 30));
  return {
    functionName,
    framesPerLambda: Math.max(config.framesPerLambda ?? 240, Math.ceil(frames / MAX_LAMBDAS)),
    // Each chunk's own time limit: the long function may take most of its 900 s.
    timeoutInMilliseconds: long ? 840_000 : 120_000,
    long,
  };
}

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
    refuse(edl) {
      try {
        lambdaRoute(config, edl);
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
    },
    async start(edl, outName) {
      const route = lambdaRoute(config, edl);
      const { renderMediaOnLambda } = await client();
      try {
        const out = await renderMediaOnLambda({
          region,
          functionName: route.functionName,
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
          timeoutInMilliseconds: route.timeoutInMilliseconds,
          framesPerLambda: route.framesPerLambda,
        });
        return { kind: "lambda", renderId: out.renderId, bucketName: out.bucketName, functionName: route.functionName };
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
        p = await getRenderProgress({ renderId: handle.renderId, bucketName: handle.bucketName, functionName: handle.functionName ?? config.functionName, region });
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
