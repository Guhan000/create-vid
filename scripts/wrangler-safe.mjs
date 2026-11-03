#!/usr/bin/env node
/**
 * Run wrangler without depending on it exiting.
 *
 * On this machine wrangler can finish its work (bundle written, Worker
 * uploaded) and then never exit, likely a lingering metrics/update/IPv6
 * request. A wrapper that waits for exit then hangs forever with nothing on
 * screen. Here wrangler's output is shown live; once its success line
 * appears ("--dry-run: exiting now." / "Current Version ID:"), it gets a short
 * grace period to exit on its own and is then stopped. Success is decided by
 * that line (or a clean exit), never by the forced stop. A hard timeout ends
 * a run that never reaches it.
 *
 *   node scripts/wrangler-safe.mjs deploy --config wrangler.video-workflow.jsonc
 *   node scripts/wrangler-safe.mjs deploy --config wrangler.credit-scheduler.jsonc --env production
 *
 * Also applied: metrics off, IPv4 first, stdin closed (no hidden prompts).
 * WRANGLER_SAFE_BIN overrides the wrangler executable (tests only).
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** Lines wrangler prints when a command has done its job. */
export const DONE_MARKERS = {
  dryRun: /--dry-run: exiting now/i,
  deploy: /Current Version ID:/i,
};

/** Which marker means "done" for these wrangler arguments (null: wait for exit). */
export function doneMarkerFor(args) {
  if (args[0] !== "deploy") return null;
  return args.includes("--dry-run") ? DONE_MARKERS.dryRun : DONE_MARKERS.deploy;
}

function wranglerBin() {
  if (process.env.WRANGLER_SAFE_BIN) return { command: process.execPath, prefix: [process.env.WRANGLER_SAFE_BIN] };
  const local = join(process.cwd(), "node_modules", ".bin", "wrangler");
  return existsSync(local) ? { command: local, prefix: [] } : { command: "npx", prefix: ["wrangler"] };
}

/**
 * @returns {Promise<{ ok: boolean, code: number | null, output: string, stoppedAfterDone: boolean, timedOut: boolean }>}
 */
export function runWrangler(args, {
  env = {},
  doneWhen = doneMarkerFor(args),
  graceMs = 8_000,
  timeoutMs = 10 * 60_000,
  echo = true,
} = {}) {
  return new Promise((resolve) => {
    const { command, prefix } = wranglerBin();
    const nodeOptions = [process.env.NODE_OPTIONS, "--dns-result-order=ipv4first"].filter(Boolean).join(" ");
    const child = spawn(command, [...prefix, ...args], {
      // stdin closed: a prompt fails fast instead of waiting unseen.
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, WRANGLER_SEND_METRICS: "false", NO_UPDATE_NOTIFIER: "1", NODE_OPTIONS: nodeOptions, ...env },
      // Own process group, so the whole tree (npx -> sh -> node) can be stopped.
      detached: true,
    });
    let output = "";
    let done = false;
    let stoppedAfterDone = false;
    let timedOut = false;
    let graceTimer;
    const stop = () => {
      try { process.kill(-child.pid, "SIGTERM"); } catch { /* already gone */ }
    };
    const onData = (stream) => (chunk) => {
      const text = chunk.toString();
      output += text;
      if (echo) stream.write(text);
      if (!done && doneWhen && doneWhen.test(output)) {
        done = true;
        graceTimer = setTimeout(() => {
          stoppedAfterDone = true;
          process.stderr.write(`\n[wrangler-safe] wrangler finished but did not exit; stopped it after ${graceMs / 1000}s.\n`);
          stop();
        }, graceMs);
      }
    };
    child.stdout.on("data", onData(process.stdout));
    child.stderr.on("data", onData(process.stderr));
    const overall = setTimeout(() => {
      timedOut = true;
      process.stderr.write(`\n[wrangler-safe] no result after ${Math.round(timeoutMs / 1000)}s; stopping wrangler.\n`);
      stop();
    }, timeoutMs);
    // Ctrl+C here must also stop wrangler (it runs in its own process group).
    const onSigint = () => { stop(); process.exit(130); };
    process.once("SIGINT", onSigint);
    child.on("close", (code) => {
      clearTimeout(overall);
      clearTimeout(graceTimer);
      process.removeListener("SIGINT", onSigint);
      const ok = !timedOut && (code === 0 || stoppedAfterDone || (done && code === null));
      resolve({ ok, code, output, stoppedAfterDone, timedOut });
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.error("Usage: node scripts/wrangler-safe.mjs <wrangler args...>");
    process.exit(1);
  }
  const result = await runWrangler(args);
  if (!result.ok) {
    console.error(`[wrangler-safe] wrangler ${args[0]} failed${result.timedOut ? " (timed out)" : ` (exit ${result.code})`}.`);
    process.exit(result.code || 1);
  }
  process.exit(0);
}
