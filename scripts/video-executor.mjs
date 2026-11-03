import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runWrangler } from "./wrangler-safe.mjs";

/**
 * Every build of the video executor Worker goes through this script.
 *
 * Wrangler bundles for browsers by default (platform "browser", conditions
 * workerd/worker/browser). That pulls in the AWS SDK's browser files, whose
 * XML parser needs DOMParser, which workerd lacks. Every R2 multipart upload
 * then fails. The OpenNext app bundles the same SDKs with platform "node" and
 * the "workerd" condition (@opennextjs/cloudflare bundle-server.js), and so
 * does this script.
 *
 *   node scripts/video-executor.mjs check    # build + verify the bundle
 *   node scripts/video-executor.mjs deploy   # check, then deploy
 *
 * check/deploy run wrangler through scripts/wrangler-safe.mjs: live output,
 * and a wrangler that finishes but never exits no longer hangs the command.
 *   node scripts/video-executor.mjs dev      # local wrangler dev
 *   node scripts/video-executor.mjs smoke    # run SDK primitives in local workerd
 */
const CONFIG = "wrangler.video-executor.jsonc";
const BUNDLE = "video-executor.js";
const MAX_BUNDLE_BYTES = 10 * 1024 * 1024;
export const EXECUTOR_BUILD_ENV = {
  WRANGLER_BUILD_PLATFORM: "node",
  WRANGLER_BUILD_CONDITIONS: "workerd",
};

function wrangler(args, options = {}) {
  const result = spawnSync("npx", ["wrangler", ...args], {
    stdio: options.capture ? "pipe" : "inherit",
    encoding: "utf8",
    env: { ...process.env, ...EXECUTOR_BUILD_ENV },
  });
  if (result.status !== 0) {
    if (options.capture) process.stderr.write(`${result.stdout ?? ""}${result.stderr ?? ""}`);
    process.exit(result.status ?? 1);
  }
  return result;
}

/** Problems that break the executor in workerd, found from the sourcemap. */
export function bundleProblems(outdir) {
  const problems = [];
  const bytes = statSync(join(outdir, BUNDLE)).size;
  if (bytes > MAX_BUNDLE_BYTES) {
    problems.push(`bundle is ${(bytes / 1024 / 1024).toFixed(1)} MB; keep it under 10 MB (isolates have 128 MB)`);
  }
  const map = JSON.parse(readFileSync(join(outdir, `${BUNDLE}.map`), "utf8"));
  const sources = map.sources ?? [];
  const contents = map.sourcesContent ?? [];
  sources.forEach((source, index) => {
    const name = source.split("node_modules/").at(-1);
    const content = contents[index] ?? "";
    if (/@aws-sdk\/xml-builder\/.*\.browser\./.test(source)) {
      problems.push(`${name}: browser XML parser (needs DOMParser)`);
    } else if (/\b(DOMParser|XMLHttpRequest)\b/.test(content)) {
      problems.push(`${name}: uses DOMParser/XMLHttpRequest, which workerd lacks`);
    }
    if (/createRequire\(import\.meta\.url\)/.test(content)) {
      problems.push(`${name}: createRequire(import.meta.url) crashes workerd at load`);
    }
    if (/node_modules\/(next|react|react-dom)\//.test(source)) {
      problems.push(`${name}: Next/React code does not belong in the executor`);
    }
  });
  return [...new Set(problems)];
}

/**
 * Build the bundle (wrangler dry run) and check it. Wrangler's output shows
 * live, and the run ends when wrangler reports the dry run finished, even if
 * the process lingers (see scripts/wrangler-safe.mjs).
 */
async function check() {
  const outdir = mkdtempSync(join(tmpdir(), "video-executor-"));
  try {
    const build = await runWrangler(["deploy", "--dry-run", "--config", CONFIG, "--outdir", outdir], { env: EXECUTOR_BUILD_ENV });
    if (!build.ok) {
      console.error("Executor bundle build failed (see wrangler output above).");
      process.exit(build.code || 1);
    }
    const problems = bundleProblems(outdir);
    const megabytes = (statSync(join(outdir, BUNDLE)).size / 1024 / 1024).toFixed(2);
    if (problems.length) {
      console.error(`Executor bundle check failed (${megabytes} MB):\n- ${problems.join("\n- ")}`);
      process.exit(1);
    }
    console.log(`Executor bundle check passed (${megabytes} MB, node resolution, no browser-only APIs).`);
  } finally {
    rmSync(outdir, { recursive: true, force: true });
  }
}

/** Upload the checked bundle. Done when wrangler prints the new version id. */
async function deploy(extra) {
  console.log("Deploying the executor Worker...");
  const result = await runWrangler(["deploy", "--config", CONFIG, ...extra], { env: EXECUTOR_BUILD_ENV });
  if (!result.ok) {
    console.error("Executor deploy failed (see wrangler output above).");
    process.exit(result.code || 1);
  }
  console.log("Executor Worker deployed.");
  process.exit(0);
}

async function smoke() {
  const port = "8797";
  const child = spawn("npx", ["wrangler", "dev", "scripts/executor-smoke-worker.ts", "--config", CONFIG,
    "--port", port, "--log-level", "warn"], { env: { ...process.env, ...EXECUTOR_BUILD_ENV }, stdio: ["ignore", "inherit", "inherit"] });
  const base = `http://127.0.0.1:${port}`;
  try {
    let ready = false;
    for (let attempt = 0; attempt < 90 && !ready; attempt += 1) {
      if (child.exitCode !== null) throw new Error("wrangler dev exited before the smoke test ran.");
      await new Promise((resolve) => setTimeout(resolve, 1000));
      ready = (await fetch(`${base}/`, { signal: AbortSignal.timeout(2000) }).catch(() => null))?.ok ?? false;
    }
    if (!ready) throw new Error("Smoke worker did not start within 90 seconds.");
    const response = await fetch(`${base}/run`, { signal: AbortSignal.timeout(240_000) });
    const report = await response.json();
    for (const row of report.results) {
      console.log(`${row.status.padEnd(5)} ${row.name.padEnd(34)} ${row.detail}`);
    }
    if (!report.ok) process.exitCode = 1;
  } finally {
    child.kill("SIGTERM");
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const command = process.argv[2];
  const extra = process.argv.slice(3);
  if (command === "check") await check();
  else if (command === "deploy") { await check(); await deploy(extra); }
  else if (command === "dev") wrangler(["dev", "--config", CONFIG, ...extra]);
  else if (command === "smoke") await smoke();
  else {
    console.error("Usage: node scripts/video-executor.mjs <check|deploy|dev|smoke>");
    process.exit(1);
  }
}
