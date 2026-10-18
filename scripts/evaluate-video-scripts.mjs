import { fixtures } from "../tests/video-script/fixtures.mjs";
import { loadScriptModule } from "./load-script-module.mjs";

if (!process.argv.includes("--live")) {
  console.log(JSON.stringify({ mode: "offline-inventory", fixtures, note: "No API calls. Use --live with --model=... and optionally --case=...; output is JSONL." }, null, 2));
} else {
  const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split("=").slice(1).join("=");
  const model = option("model");
  if (!model || !process.env.OPENAI_API_KEY) throw new Error("Live evaluation requires --model and OPENAI_API_KEY. It incurs provider charges.");
  const selected = fixtures.filter((item) => !option("case") || item.id === option("case"));
  if (!selected.length) throw new Error("Unknown evaluation case.");
  process.env.OPENAI_VIDEO_SCRIPT_MODEL = model;
  process.env.OPENAI_SHOT_PLANNER_MODEL = model;
  process.env.VIDEO_SCRIPT_PLANNING_ENABLED = process.argv.includes("--planning") ? "true" : "false";
  const { generateVideoScriptPack } = await loadScriptModule("lib/video-script/generate-script-pack.ts");
  const { estimateNarrationSeconds } = await loadScriptModule("lib/video-script/locale.ts");
  const inputRate = Number(option("input-per-million"));
  const cachedRate = Number(option("cached-per-million"));
  const outputRate = Number(option("output-per-million"));
  const hasRates = [inputRate, cachedRate, outputRate].every((rate) => Number.isFinite(rate) && rate >= 0);
  let failures = 0;
  for (const fixture of selected) {
    const observations = [];
    const started = Date.now();
    try {
      const script = await generateVideoScriptPack({ ...fixture, observe: (event) => observations.push(event) });
      const estimatedCostUsd = hasRates ? observations.reduce((sum, item) => sum +
        ((item.inputTokens - item.cachedInputTokens) * inputRate + item.cachedInputTokens * cachedRate + item.outputTokens * outputRate) / 1e6, 0) : null;
      const estimatedNarrationSeconds = estimateNarrationSeconds(script.fullVoiceoverScript, fixture.narrationLocale);
      const durationBudgetPassed = estimatedNarrationSeconds >= fixture.durationSeconds * 0.85
        && estimatedNarrationSeconds <= fixture.durationSeconds * 1.12;
      const passed = durationBudgetPassed && (!process.argv.includes("--planning") || script.planningStatus === "completed");
      if (!passed) failures++;
      console.log(JSON.stringify({ id: fixture.id, model, passed, elapsedMs: Date.now() - started,
        estimatedNarrationSeconds, durationBudgetPassed,
        observations, estimatedCostUsd, humanReview: "pending", script }));
    } catch {
      failures++;
      // Do not echo provider errors, which can contain prompt or request data.
      console.log(JSON.stringify({ id: fixture.id, model, passed: false, elapsedMs: Date.now() - started, observations, error: "Generation failed; inspect provider diagnostics securely." }));
    }
  }
  if (failures) process.exitCode = 1;
}
