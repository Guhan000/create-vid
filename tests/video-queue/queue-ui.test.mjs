import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Capacity queue phase 6: how a waiting video looks on the dashboard.
const require = createRequire(import.meta.url);
const q = await loadScriptModule("app/dashboard/components/shared/queue-status.ts");

const cases = [];
const test = (name, run) => cases.push({ name, run });
const T0 = Date.parse("2026-11-02T12:00:00Z");
const iso = (ms) => new Date(ms).toISOString();
const state = (extra = {}) => ({ gate: "voice", position: 3, etaSeconds: 150, updatedAt: iso(T0), ...extra });

test("row parsing: valid waits map; malformed or half-set ones read as not waiting", () => {
  assert.deepEqual(q.queueInfoFromRow(state(), iso(T0)),
    { gate: "voice", position: 3, etaSeconds: 150, updatedAt: iso(T0), queuedAt: iso(T0) });
  assert.equal(q.queueInfoFromRow(state({ etaSeconds: null }), iso(T0)).etaSeconds, null);
  assert.equal(q.queueInfoFromRow(state(), null), null);
  assert.equal(q.queueInfoFromRow(null, iso(T0)), null);
  for (const bad of [state({ gate: "admission" }), state({ position: 0 }), state({ position: "x" }), [1], "voice"]) {
    assert.equal(q.queueInfoFromRow(bad, iso(T0)), null, JSON.stringify(bad));
  }
});

test("labels: badge, plain-language wait and a countdown from when the estimate was written", () => {
  const info = q.queueInfoFromRow(state(), iso(T0));
  assert.equal(q.queueBadgeLabel(info), "Queued · #3");
  assert.equal(q.queueSummary(info, T0), "#3 in line for a voice slot · starts in about 3 min");
  assert.equal(q.queueStartsIn(info, T0 + 100_000), "starts in under a minute");
  assert.equal(q.queueStartsIn(info, T0 + 140_000), "starting any moment");
  assert.equal(q.queueStartsIn(info, T0 + 10 * 60_000), "starting any moment", "never negative");
  const unknown = q.queueInfoFromRow(state({ etaSeconds: null, position: 1 }), iso(T0));
  assert.equal(q.queueStartsIn(unknown, T0), "starts shortly");
  assert.equal(q.queueStartsIn({ ...unknown, position: 4 }, T0), "starts automatically");
  for (const [gate, words] of [["voice", "a voice slot"], ["transcription", "a voice slot"], ["media", "the visuals queue"], ["render", "a render slot"]]) {
    assert.match(q.queueSummary(q.queueInfoFromRow(state({ gate }), iso(T0)), T0), new RegExp(words), gate);
  }
  assert.doesNotMatch(q.queueSummary(info, T0), /ElevenLabs|Replicate|Lambda/, "no provider names");
});

const bundled = await build({
  stdin: { contents: "export { PipelineSteps } from './app/dashboard/components/shared/PipelineSteps';",
    resolveDir: process.cwd(), loader: "ts" },
  bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic",
  external: ["react", "react-dom", "react/jsx-runtime"],
});
const ui = { exports: {} };
new Function("module", "exports", "require", bundled.outputFiles[0].text)(ui, ui.exports, require);
const { PipelineSteps } = ui.exports;

test("progress: a waiting video shows a clock (no spinner) at its step and says where it is in line", () => {
  const queue = q.queueInfoFromRow(state(), iso(T0));
  const html = renderToStaticMarkup(React.createElement(PipelineSteps, { status: "running", currentStep: "voicing", queue, now: T0 }));
  assert.match(html, /\(queued\)/);
  assert.doesNotMatch(html, /\(in progress\)/);
  assert.doesNotMatch(html, /animate-cv-render/, "no working animation while waiting");
  assert.match(html, /role="status"/);
  assert.match(html, /#3 in line for a voice slot · starts in about 3 min/);
  assert.match(html, /you can leave this page/);
});

test("progress: working, finished and failed videos render as before (no queue line)", () => {
  const working = renderToStaticMarkup(React.createElement(PipelineSteps, { status: "running", currentStep: "voicing" }));
  assert.match(working, /\(in progress\)/);
  assert.match(working, /animate-cv-render/);
  assert.doesNotMatch(working, /role="status"/);
  // A stale queue value on a finished row is ignored.
  const queue = q.queueInfoFromRow(state(), iso(T0));
  for (const status of ["completed", "failed"]) {
    const html = renderToStaticMarkup(React.createElement(PipelineSteps, { status, currentStep: "rendering", queue, now: T0 }));
    assert.doesNotMatch(html, /in line|\(queued\)/, status);
  }
});

test("wiring: history loads the queue columns, tiles say Queued, polling slows while everything waits", async () => {
  const actions = await readFile("app/dashboard/history/actions.ts", "utf8");
  assert.match(actions, /"queue_state",\s*"queued_at"/);
  assert.match(actions, /queue: row\.status === "running" \? queueInfoFromRow\(row\.queue_state, row\.queued_at\) : null/);
  const projects = await readFile("app/dashboard/history/ProjectsView.tsx", "utf8");
  assert.match(projects, /item\.queue \? queueBadgeLabel\(item\.queue\)/);
  const home = await readFile("app/dashboard/components/home/HomeProjects.tsx", "utf8");
  assert.match(home, /queue=\{item\.queue\} now=\{relativeNow\}/);
  const hook = await readFile("app/dashboard/history/useVideoHistory.ts", "utf8");
  assert.match(hook, /allQueued \? QUEUED_POLL_INTERVAL_MS : POLL_INTERVAL_MS/);
  assert.equal(q.QUEUED_POLL_INTERVAL_MS, 10_000);
});

let failed = 0;
for (const { name, run } of cases) {
  try { await run(); console.log("PASS", name); }
  catch (error) { failed++; console.error("FAIL", name, error); }
}
console.log("Video queue UI scenarios:", cases.length, "Failures:", failed);
process.exitCode = failed ? 1 : 0;
