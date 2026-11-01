#!/usr/bin/env node
/**
 * Owner-run, read-only: compare lib/voice/pruna-voices.ts with the live
 * p-video-2-pro-avatar schema on Replicate (voice + voice_language enums).
 * Uses REPLICATE_API_TOKEN from your shell; nothing is generated or billed.
 *
 *   REPLICATE_API_TOKEN=... node scripts/check-pruna-voices.mjs
 */
import { loadScriptModule } from "./load-script-module.mjs";

const token = process.env.REPLICATE_API_TOKEN?.trim();
if (!token) {
  console.error("Set REPLICATE_API_TOKEN in your shell first (it is never printed).");
  process.exit(1);
}
const response = await fetch("https://api.replicate.com/v1/models/prunaai/p-video-2-pro-avatar", {
  headers: { Authorization: `Bearer ${token}` },
});
if (!response.ok) {
  console.error(`Replicate model lookup failed: ${response.status}`);
  process.exit(1);
}
const model = await response.json();
const schema = model.latest_version?.openapi_schema?.components?.schemas ?? {};
const enumOf = (field) => {
  const input = schema.Input?.properties?.[field];
  const ref = input?.allOf?.[0]?.$ref ?? input?.$ref;
  const named = ref ? schema[ref.split("/").pop()] : null;
  return named?.enum ?? input?.enum ?? [];
};
const { PRUNA_VOICES, prunaVoiceId } = await loadScriptModule("lib/voice/pruna-voices.ts");
const { PRUNA_VOICE_LANGUAGES } = await loadScriptModule("lib/replicate/pruna-v2.ts");
const live = { voices: enumOf("voice"), languages: enumOf("voice_language") };
const ours = { voices: PRUNA_VOICES.map(prunaVoiceId), languages: [...PRUNA_VOICE_LANGUAGES] };
let ok = true;
for (const key of ["voices", "languages"]) {
  const missing = ours[key].filter((value) => !live[key].includes(value));
  const extra = live[key].filter((value) => !ours[key].includes(value));
  if (!live[key].length) { console.warn(`Could not read the live ${key} enum; check the API tab manually.`); ok = false; continue; }
  if (missing.length || extra.length) {
    ok = false;
    console.error(`${key}: not in live schema → ${missing.join(", ") || "none"}; live but not ours → ${extra.join(", ") || "none"}`);
  } else console.log(`${key}: ${ours[key].length} match the live schema.`);
}
process.exit(ok ? 0 : 1);
