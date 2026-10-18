import { loadScriptModule } from "./load-script-module.mjs";
const { validateQualityEnvironment } = await loadScriptModule(
  "lib/video-quality/rollout-config.ts",
);
const result = validateQualityEnvironment(process.env);
console.log(JSON.stringify(result, null, 2));
if (!result.valid) process.exitCode = 1;
