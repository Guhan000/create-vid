import assert from "node:assert/strict";
import { burst, simulateQueue, steady } from "../../scripts/simulate-video-queue.mjs";

// Capacity queue phase 7: load through the real ledger on a virtual clock.
const cases = [];
const test = (name, run) => cases.push({ name, run });

function assertHealthy(report, label) {
  assert.equal(report.violations.length, 0, `${label}: a gate went over its limit`);
  assert.equal(report.unfinished, 0, `${label}: a video never finished`);
  assert.equal(report.leftoverLeases, 0, `${label}: a slot was never returned`);
  assert.equal(report.leftoverWaiters, 0, `${label}: someone was left in line`);
  assert.ok(report.peaks.voice <= report.limits.voice);
  assert.ok(report.peaks.render <= report.limits.render);
}

test("50 videos at once: everyone finishes within minutes, nobody times out", () => {
  const report = simulateQueue({ arrivals: burst(50) });
  assertHealthy(report, "50 burst");
  assert.equal(report.all.timedOut, 0);
  assert.ok(report.all.waitMaxMin < 10, `max wait ${report.all.waitMaxMin} min`);
});

test("200 videos at once on ElevenLabs Creator: no timeouts, higher plans wait less", () => {
  const report = simulateQueue({ arrivals: burst(200) });
  assertHealthy(report, "200 burst");
  assert.equal(report.all.timedOut, 0);
  assert.ok(report.all.waitMaxMin < 45, `max wait ${report.all.waitMaxMin} min stays well inside the 60-min limit`);
  assert.equal(report.peaks.voice, 10, "the voice pool is used fully, never more");
  const { starter, creator, pro, ultra_pro: ultra } = report.byPlan;
  assert.ok(ultra.waitP50Min <= pro.waitP50Min);
  assert.ok(pro.waitP50Min < creator.waitP50Min);
  assert.ok(creator.waitP50Min < starter.waitP50Min);
});

test("a Pro ElevenLabs pool roughly halves the 200-video wait", () => {
  const creator = simulateQueue({ arrivals: burst(200) });
  const proPool = simulateQueue({ arrivals: burst(200), limits: { voice: 20, transcription: 15, render: 800, media: 300 } });
  assertHealthy(proPool, "pro pool");
  assert.ok(proPool.all.waitMaxMin < creator.all.waitMaxMin * 0.75);
});

test("steady 5 videos/min: practically no waiting", () => {
  const report = simulateQueue({ arrivals: steady(5, 60) });
  assertHealthy(report, "steady");
  assert.ok(report.all.waitP90Min < 1);
});

test("same user submitting many videos: per-user caps never block the pool for others", () => {
  const report = simulateQueue({ arrivals: burst(60), videosPerUser: 10, planMix: { starter: 1 } });
  assertHealthy(report, "multi-video users");
  assert.equal(report.all.timedOut, 0);
});

test("sustained overload far past capacity: the limit, not a hang, is what users hit", () => {
  const report = simulateQueue({ arrivals: steady(20, 30), typeMix: { faceless: 1 } });
  assertHealthy(report, "overload");
  assert.ok(report.all.timedOut > 0, "past capacity some videos time out (refunded)");
  assert.ok(report.byPlan.starter.timedOut >= (report.byPlan.ultra_pro?.timedOut ?? 0), "lower plans time out first");
});

let failed = 0;
for (const { name, run } of cases) {
  try { await run(); console.log("PASS", name); }
  catch (error) { failed++; console.error("FAIL", name, error); }
}
console.log("Video queue load simulation scenarios:", cases.length, "Failures:", failed);
process.exitCode = failed ? 1 : 0;
