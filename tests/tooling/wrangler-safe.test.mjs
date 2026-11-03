import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// scripts/wrangler-safe.mjs against fake "wrangler" programs: no real wrangler,
// no Cloudflare calls.
const { runWrangler, doneMarkerFor, DONE_MARKERS } = await import("../../scripts/wrangler-safe.mjs");
const dir = await mkdtemp(join(tmpdir(), "wrangler-safe-"));
const fake = async (name, body) => { const file = join(dir, `${name}.mjs`); await writeFile(file, body); return file; };
const run = async (file, args, options) => {
  process.env.WRANGLER_SAFE_BIN = file;
  try { return await runWrangler(args, { echo: false, ...options }); } finally { delete process.env.WRANGLER_SAFE_BIN; }
};
// "[g]rand..." keeps pgrep from matching its own shell command line.
const alive = (tag) => { try { return execSync(`pgrep -f "[${tag[0]}]${tag.slice(1)}"`, { encoding: "utf8" }).trim().length > 0; } catch { return false; } };

const cases = [];
const test = (name, fn) => cases.push({ name, fn });

test("markers: deploy waits for the version id, a dry run for its exit line, others for exit", () => {
  assert.equal(doneMarkerFor(["deploy", "--config", "x"]), DONE_MARKERS.deploy);
  assert.equal(doneMarkerFor(["deploy", "--dry-run", "--outdir", "o"]), DONE_MARKERS.dryRun);
  assert.equal(doneMarkerFor(["secret", "bulk"]), null);
  assert.ok(DONE_MARKERS.deploy.test("Current Version ID: 1234-abcd"));
  assert.ok(DONE_MARKERS.dryRun.test("--dry-run: exiting now."));
});

test("deploy that finishes but never exits: stopped after the grace period, reported as success, no leftover process", async () => {
  // Also spawns a grandchild that hangs, like npx -> sh -> node.
  const file = await fake("hang-after-done", `
    import { spawn } from "node:child_process";
    spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)", "grandchild-tag-wsafe"], { stdio: "ignore" });
    console.log("Uploaded creatvid-video-executor"); console.log("Current Version ID: v-123");
    setInterval(() => {}, 1000);`);
  const started = Date.now();
  const result = await run(file, ["deploy", "--config", "c"], { graceMs: 300, timeoutMs: 10_000 });
  assert.equal(result.ok, true);
  assert.equal(result.stoppedAfterDone, true);
  assert.ok(Date.now() - started < 5_000, "does not wait for the timeout");
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(alive("grandchild-tag-wsafe"), false, "the whole process tree is stopped");
});

test("dry run that exits by itself: success without being stopped", async () => {
  const file = await fake("clean", `console.log("Total Upload: 6 MiB"); console.log("--dry-run: exiting now.");`);
  const result = await run(file, ["deploy", "--dry-run", "--outdir", "o"], { graceMs: 5_000 });
  assert.equal(result.ok, true);
  assert.equal(result.stoppedAfterDone, false);
  assert.equal(result.code, 0);
});

test("a real failure is still a failure", async () => {
  const file = await fake("fail", `console.error("✘ [ERROR] Authentication error"); process.exit(1);`);
  const result = await run(file, ["deploy", "--config", "c"]);
  assert.equal(result.ok, false);
  assert.equal(result.code, 1);
});

test("never reaching the success line times out as a failure", async () => {
  const file = await fake("stuck", `console.log("Uploading..."); setInterval(() => {}, 1000);`);
  const result = await run(file, ["deploy", "--config", "c"], { graceMs: 200, timeoutMs: 600 });
  assert.equal(result.ok, false);
  assert.equal(result.timedOut, true);
});

test("metrics off, IPv4 first and stdin closed are passed to wrangler", async () => {
  const file = await fake("env", `
    console.log(JSON.stringify({ m: process.env.WRANGLER_SEND_METRICS, n: process.env.NODE_OPTIONS, tty: process.stdin.isTTY ?? false }));`);
  const result = await run(file, ["whoami"]);
  const seen = JSON.parse(result.output.trim());
  assert.equal(seen.m, "false");
  assert.match(seen.n, /--dns-result-order=ipv4first/);
  assert.equal(seen.tty, false);
});

let failed = 0;
for (const { name, fn } of cases) {
  try { await fn(); console.log("PASS", name); }
  catch (error) { failed++; console.error("FAIL", name, error); }
}
await rm(dir, { recursive: true, force: true });
console.log("wrangler-safe scenarios:", cases.length, "Failures:", failed);
process.exitCode = failed ? 1 : 0;
