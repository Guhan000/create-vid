import { spawn } from "node:child_process";

/**
 * Errored video workflow runs, grouped by video type and error. Read-only.
 *
 *   npm run video:error-report -- [--hours 24]
 *
 * Raw step errors come from Cloudflare Workflows (`wrangler workflows
 * instances list/describe`; wrangler has no JSON output, so its tables are
 * parsed best-effort). Each run id is `video-<generationId>`, joined to
 * video_generations for type, language and duration (the database only stores
 * the friendly message).
 */
const WORKFLOW = "creatvid-video-generation-workflow";
const hoursIndex = process.argv.indexOf("--hours");
const hours = hoursIndex > 0 ? Number(process.argv[hoursIndex + 1]) : 24;
if (!Number.isFinite(hours) || hours <= 0) throw new Error("--hours must be a positive number.");
const since = Date.now() - hours * 3600_000;

function wrangler(args) {
  return new Promise((resolve, reject) => {
    const child = spawn("npx", ["wrangler", ...args], { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (chunk) => { out += chunk; });
    child.stderr.on("data", (chunk) => { out += chunk; });
    child.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(`wrangler ${args.slice(0, 3).join(" ")} failed:\n${out.slice(-600)}`))));
  });
}

/** Wrangler prints local times like "20/10/2026, 9:53:12 am". */
function parseLocalTime(text) {
  const match = /(\d{1,2})\/(\d{1,2})\/(\d{4}), (\d{1,2}):(\d{2}):(\d{2}) ?(am|pm)/i.exec(text);
  if (!match) return null;
  const [, day, month, year, hour, minute, second, meridiem] = match;
  const hour24 = (Number(hour) % 12) + (meridiem.toLowerCase() === "pm" ? 12 : 0);
  return new Date(Number(year), Number(month) - 1, Number(day), hour24, Number(minute), Number(second));
}

function signature(message) {
  return message
    .replace(/^Error:\s*/, "")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/\(([A-Za-z0-9]{8,})\)/g, "(<id>)")
    .replace(/\d+(\.\d+)?/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

function parseDescribe(text) {
  const lines = text.split("\n");
  const errorStart = lines.findIndex((line) => line.startsWith("Error:"));
  const stepsStart = lines.findIndex((line) => line.startsWith("Steps:"));
  const error = errorStart < 0 ? null : lines
    .slice(errorStart, stepsStart > errorStart ? stepsStart : errorStart + 1)
    .map((line) => line.replace(/^Error:\s*/, "").trim())
    .filter(Boolean)
    .join(" ");
  const failedSteps = new Map();
  let step = null;
  for (const line of lines) {
    const name = /^\s+Name:\s+(\S+)/.exec(line);
    if (name) step = name[1];
    else if (step && /❌ Error/.test(line)) failedSteps.set(step, (failedSteps.get(step) ?? 0) + 1);
  }
  return { error, failedSteps };
}

async function generationRows(ids) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !ids.length) return new Map();
  const query = new URLSearchParams({
    select: "id,generator_family,video_type,narration_locale,duration_seconds",
    id: `in.(${ids.join(",")})`,
  });
  const response = await fetch(`${url}/rest/v1/video_generations?${query}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!response.ok) throw new Error(`Supabase ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return new Map((await response.json()).map((row) => [row.id, row]));
}

const listing = await wrangler(["workflows", "instances", "list", WORKFLOW, "--status", "errored", "--per-page", "100"]);
const runs = [];
for (const line of listing.split("\n")) {
  const id = /(video-[0-9a-f-]{36})/.exec(line)?.[1];
  const queued = id ? parseLocalTime(line) : null;
  if (id && queued && queued.getTime() >= since) runs.push({ id, queued });
}
if (!runs.length) {
  console.log(`No errored video workflow runs in the last ${hours}h.`);
  process.exit(0);
}

for (let i = 0; i < runs.length; i += 4) {
  await Promise.all(runs.slice(i, i + 4).map(async (run) => {
    try {
      Object.assign(run, parseDescribe(await wrangler(["workflows", "instances", "describe", WORKFLOW, run.id,
        "--step-output=false", "--truncate-output-limit", "200"])));
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      const reason = /workflows\.api\.error\.\S+(?: \[code: \d+\])?/.exec(text)?.[0] ?? text.split("\n")[0];
      run.error = `(Cloudflare could not describe this run: ${reason}; see video_generations.error_message)`;
      run.failedSteps = new Map();
    }
  }));
}

const rows = await generationRows(runs.map((run) => run.id.replace(/^video-/, "")));
const groups = new Map();
for (const run of runs) {
  const row = rows.get(run.id.replace(/^video-/, ""));
  const type = row ? `${row.generator_family}${row.video_type ? `/${row.video_type}` : ""}` : "unknown";
  const key = `${type} | ${signature(run.error ?? "no error recorded")}`;
  const group = groups.get(key) ?? { type, error: run.error ?? "no error recorded", runs: [] };
  group.runs.push({ ...run, locale: row?.narration_locale ?? "?", duration: row?.duration_seconds });
  groups.set(key, group);
}

console.log(`Errored video workflow runs in the last ${hours}h: ${runs.length}\n`);
for (const group of [...groups.values()].sort((a, b) => b.runs.length - a.runs.length)) {
  console.log(`[${group.runs.length}×] ${group.type}`);
  console.log(`  ${group.error.slice(0, 400)}`);
  for (const run of group.runs) {
    const steps = [...run.failedSteps].map(([name, count]) => `${name}×${count}`).join(", ") || "-";
    console.log(`  - ${run.queued.toLocaleString()}  ${run.id}  ${run.locale} ${run.duration ?? "?"}s  failed attempts: ${steps}`);
  }
  console.log("");
}
