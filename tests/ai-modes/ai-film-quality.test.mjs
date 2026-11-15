import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import * as audit from "../../scripts/ai-film-audit.mjs";

// AI Film quality v2. A0 covers the opt-in stamp, the kill switch and the
// audit's pure scoring. Later phases add their cases here. No network, no ffmpeg.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const quality = await loadScriptModule("lib/ai-film/quality.ts");

const PLAN = { version: 1, title: "T", synopsis: "S", voiceCards: {}, recurringSubject: null, sheet: null, shots: [], source: "model" };

// ---------- opt-in stamp + kill switch ----------
test("kill switch: on by default, off only for the exact string false", () => {
  assert.equal(quality.aiFilmQualityV2Enabled({}), true);
  assert.equal(quality.aiFilmQualityV2Enabled({ AI_FILM_QUALITY_V2: "true" }), true);
  assert.equal(quality.aiFilmQualityV2Enabled({ AI_FILM_QUALITY_V2: "" }), true);
  assert.equal(quality.aiFilmQualityV2Enabled({ AI_FILM_QUALITY_V2: "false" }), false);
});

test("stamp: a new plan gets quality v2 when on and is untouched when off", () => {
  const on = quality.stampQualityVersion(PLAN, true);
  assert.equal(on.quality, "v2");
  assert.equal(PLAN.quality, undefined, "the input plan is not mutated");
  const off = quality.stampQualityVersion(PLAN, false);
  assert.equal(off, PLAN);
  assert.equal("quality" in off, false);
});

test("older plans (no stamp) and unknown values stay on the original path", () => {
  assert.equal(quality.isQualityV2Plan(PLAN), false);
  assert.equal(quality.isQualityV2Plan(null), false);
  assert.equal(quality.isQualityV2Plan(undefined), false);
  assert.equal(quality.isQualityV2Plan({ ...PLAN, quality: "v3" }), false);
  assert.equal(quality.isQualityV2Plan({ ...PLAN, quality: "v2" }), true);
});

// ---------- audit scoring (pure) ----------
test("audit: silences parse, including one still open at the end", () => {
  const log = "[silencedetect] silence_start: 0.2\n[silencedetect] silence_end: 2.1 | silence_duration: 1.9\n[silencedetect] silence_start: 55\n";
  assert.deepEqual(audit.parseSilences(log, 60), [[0.2, 2.1], [55, 60]]);
});

test("audit: cuts → shot lengths, and a 5s grid is flagged as uniform", () => {
  const cuts = audit.parseCuts("pts_time:5 x pts_time:10 y pts_time:15 pts_time:0.04");
  assert.deepEqual(cuts, [5, 10, 15]);
  assert.deepEqual(audit.shotLengths(cuts, 20), [5, 5, 5, 5]);
  assert.equal(audit.uniformGridPercent([5, 5, 5, 5]), 100);
  assert.equal(audit.uniformGridPercent([6.2, 4.1, 8, 5.5, 7.3]), 20);
  assert.equal(audit.uniformGridPercent([5, 5]), 0, "too few shots to call a grid");
});

test("audit: the churned-film shape fails; a tight film passes", () => {
  // 12 × 5s, every shot opens on ~2s of silence, a long silent tail and a black ending.
  const cuts = Array.from({ length: 11 }, (_, i) => (i + 1) * 5);
  const silences = Array.from({ length: 12 }, (_, i) => [i * 5, i * 5 + 2.2]);
  silences.push([54.5, 60]);
  const bad = audit.scoreFilm({ duration: 60, silences, cuts, loudness: { integrated: -17, range: 18.6 }, blackTail: 6 });
  assert.equal(bad.passed, false);
  const failed = bad.checks.filter((check) => !check.ok).map((check) => check.key).sort();
  assert.deepEqual(failed, ["blackTailSeconds", "deadAirPercent", "loudnessRangeLu", "longestSilenceSeconds", "silentShotOpeningsPercent", "uniformGridPercent"].sort());

  const good = audit.scoreFilm({
    duration: 54, silences: [[20, 20.8], [41, 41.6]], cuts: [6.5, 14, 20, 28.5, 34, 42, 48],
    loudness: { integrated: -14, range: 8 }, blackTail: 1.2,
  });
  assert.equal(good.passed, true, JSON.stringify(good.checks.filter((check) => !check.ok)));
  assert.ok(good.metrics.deadAirPercent < 5);
});

test("audit: a missing loudness value is reported as n/a, never a fake pass/fail", () => {
  const result = audit.scoreFilm({ duration: 30, silences: [], cuts: [10, 20], loudness: { integrated: null, range: null }, blackTail: 0 });
  assert.equal(result.checks.find((check) => check.key === "loudnessRangeLu").value, null);
  assert.equal(result.checks.find((check) => check.key === "loudnessRangeLu").ok, true);
});

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}
if (failed) {
  console.error(`${failed} AI Film quality test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} AI Film quality tests passed.`);
