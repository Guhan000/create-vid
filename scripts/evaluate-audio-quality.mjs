import { readFile } from "node:fs/promises";
import { loadScriptModule } from "./load-script-module.mjs";
const { assessAudioBenchmarks, AUDIO_LAUNCH_LOCALES } = await loadScriptModule(
  "lib/audio-mastering/release-gate.ts",
);
const report = process.argv.find((a) => a.startsWith("--report="))?.slice(9);
const locales =
  process.argv
    .find((a) => a.startsWith("--locales="))
    ?.slice(10)
    .split(",") ?? AUDIO_LAUNCH_LOCALES;
if (!report) {
  console.log(
    JSON.stringify(
      {
        status: "evidence-required",
        locales,
        cases:
          "At least three paired control/candidate cases per locale and narration/timed/music kind. All reports describe complete rendered videos.",
        contract: "lib/audio-mastering/release-gate.ts",
        paidCalls: false,
      },
      null,
      2,
    ),
  );
} else {
  const records = JSON.parse(await readFile(report, "utf8"));
  if (!Array.isArray(records))
    throw new Error("Report must be an array of actual benchmark runs.");
  const result = assessAudioBenchmarks(records, locales);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ready) process.exitCode = 2;
}
