import { readFile } from "node:fs/promises";
import { fixtures } from "../tests/video-script/fixtures.mjs";
import { loadScriptModule } from "./load-script-module.mjs";

const { evaluateBenchmark, QUALITY_DIMENSIONS } = await loadScriptModule("lib/video-quality/benchmark.ts");
const report = process.argv.find((arg) => arg.startsWith("--report="))?.slice(9);
if (!report) {
  console.log(JSON.stringify({ mode: "offline-inventory", requiredCases: fixtures.map((f) => f.id),
    variants: ["control", "candidate"], minimumRepetitionsPerCaseAndVariant: 3, scores: QUALITY_DIMENSIONS,
    note: "Supply --report=/path/to/runs.json (array of BenchmarkRun records). Include billed cost of failed attempts, QA and rendering. Missing evidence never passes. No API calls." }, null, 2));
} else {
  const runs = JSON.parse(await readFile(report, "utf8"));
  if (!Array.isArray(runs)) throw new Error("Benchmark report must be an array.");
  const result = evaluateBenchmark(runs, fixtures.map((f) => f.id));
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== "passed") process.exitCode = 1;
}
