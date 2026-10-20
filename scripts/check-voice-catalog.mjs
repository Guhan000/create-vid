import { loadScriptModule } from "./load-script-module.mjs";

/**
 * Verifies every built-in voice (VOICE_OPTIONS) the way generation does:
 * validateGenerationVoice → isElevenLabsVoiceIdAvailable → voices.search. A
 * voice that ElevenLabs retired, or one the account's search does not return,
 * fails at submit ("This voice is no longer available") even though a direct
 * GET by id may still answer. Read-only; no TTS.
 *
 *   node --env-file=.env.prod scripts/check-voice-catalog.mjs [--premade]
 *
 * --premade also lists the account's searchable premade voices, as candidate
 * replacements.
 */
const key = process.env.ELEVENLABS_API_KEY?.trim();
if (!key) throw new Error("Missing ELEVENLABS_API_KEY (run with --env-file=.env.prod).");

const { VOICE_OPTIONS } = await loadScriptModule("app/dashboard/components/faceless/constants.ts");

async function search(params) {
  const response = await fetch(`https://api.elevenlabs.io/v2/voices?${new URLSearchParams(params)}`, {
    headers: { "xi-api-key": key }, signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`ElevenLabs voices search failed (${response.status}).`);
  return (await response.json()).voices ?? [];
}

let failures = 0;
for (const option of VOICE_OPTIONS) {
  const id = option.elevenLabsVoiceId;
  const shapeOk = /^[A-Za-z0-9]{20}$/.test(id);
  const found = shapeOk && (await search({ voice_ids: id, page_size: "1", include_total_count: "false" }))
    .some((voice) => voice.voice_id === id);
  if (!found) failures += 1;
  console.log(`${found ? "OK  " : "FAIL"} ${option.id.padEnd(4)} ${option.label.padEnd(30)} ${id}${shapeOk ? "" : "  (malformed id)"}`);
}

if (process.argv.includes("--premade")) {
  console.log("\nSearchable premade voices on this account:");
  for (const voice of await search({ category: "premade", page_size: "100", include_total_count: "false" })) {
    const labels = voice.labels ?? {};
    console.log(`  ${voice.voice_id}  ${voice.name}  [${[labels.gender, labels.accent, labels.age, labels.use_case].filter(Boolean).join(", ")}]`);
  }
}

if (failures) {
  console.error(`\n${failures} built-in voice(s) would be rejected at submit.`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${VOICE_OPTIONS.length} built-in voices are searchable.`);
}
