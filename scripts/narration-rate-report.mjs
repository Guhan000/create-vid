/**
 * Measured narration pace per language and generator family, for calibrating
 * lib/video-script/locale.ts (unitsPerSecond) and the word budgets in
 * lib/video-script/generate-script-pack.ts. Read-only.
 *
 *   node --env-file=.env.prod scripts/narration-rate-report.mjs [--days 30]
 *
 * "units" are locale word segments (English: words), counted the same way as
 * countNarrationUnits. Rows whose transcript is script-timed (talking
 * characters, modelId script_timing_v1) reflect fitted text, not raw TTS.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Run with --env-file=.env.prod (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).");
const daysIndex = process.argv.indexOf("--days");
const days = daysIndex > 0 ? Number(process.argv[daysIndex + 1]) : 30;
const since = new Date(Date.now() - days * 864e5).toISOString();

const query = new URLSearchParams({
  select: "created_at,status,generator_family,video_type,narration_locale,duration_seconds,voice_tts_model,full_voiceover_script,transcript",
  transcript: "not.is.null",
  created_at: `gte.${since}`,
  order: "created_at.desc",
  limit: "1000",
});
const response = await fetch(`${url}/rest/v1/video_generations?${query}`, {
  headers: { apikey: key, Authorization: `Bearer ${key}` },
});
if (!response.ok) throw new Error(`Supabase ${response.status}: ${(await response.text()).slice(0, 200)}`);

const units = (text, locale) => locale.startsWith("en")
  ? text.match(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?/g)?.length ?? 0
  : [...new Intl.Segmenter(locale, { granularity: "word" }).segment(text)].filter((part) => part.isWordLike).length;
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
};

const groups = new Map();
for (const row of await response.json()) {
  const text = row.full_voiceover_script ?? row.transcript?.text ?? "";
  const seconds = row.transcript?.audioDurationSecs ?? row.transcript?.words?.at(-1)?.end;
  const count = units(text, row.narration_locale);
  if (!seconds || count < 10) continue;
  const timed = row.transcript?.modelId === "script_timing_v1" ? " (script-timed)" : "";
  const name = `${row.narration_locale.padEnd(6)} ${row.generator_family}${timed}`;
  const group = groups.get(name) ?? { rates: [], ratios: [] };
  group.rates.push(count / seconds);
  group.ratios.push(seconds / row.duration_seconds);
  groups.set(name, group);
}

console.log(`Narration pace over the last ${days} days (units/s, audio ÷ selected duration)`);
for (const [name, { rates, ratios }] of [...groups].sort()) {
  console.log(`${name.padEnd(42)} n=${String(rates.length).padStart(3)}  median ${median(rates).toFixed(2)} u/s` +
    `  range ${Math.min(...rates).toFixed(2)}–${Math.max(...rates).toFixed(2)}  median length ×${median(ratios).toFixed(2)}`);
}
