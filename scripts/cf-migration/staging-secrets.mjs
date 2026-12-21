// Staging (docs/cf-migration/staging-runbook.md): writes the Worker secrets for the three staging
// Workers that run videos and payments, from your dev env file, as files for `wrangler secret bulk`.
// Values are never printed. Files are mode 600 under tmp/ (git-ignored); delete them after use.
//
//   node scripts/cf-migration/staging-secrets.mjs --from .env.local \
//     --app-url https://creatvid-d1-dev.<sub>.workers.dev \
//     --workflow-url https://creatvid-video-workflow-d1-dev.<sub>.workers.dev
//
// It asks for the staging Dodo webhook signing secret (or reads STAGING_DODO_WEBHOOK_KEY).
//
// app.json      → creatvid-d1-dev: its own URLs, Cloudflare workflow (never Inngest), Dodo TEST mode
//                 only, the staging webhook secret, a fresh Better Auth secret, the bridge window.
//                 Everything else the app needs comes from .env.local, which the OpenNext build
//                 bundles into the app as fallback settings.
// executor.json → creatvid-video-executor-d1-dev: the same filtered list production uses
//                 (scripts/validate-worker-secrets.mjs executor).
// workflow.json → creatvid-video-workflow-d1-dev: the trigger secret shared with app + executor.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BRIDGE_DAYS = 30;

/** The same parsing as `node --env-file` / validate-worker-secrets.mjs: later duplicates win, quotes stripped. */
export function parseEnvFile(text) {
  const env = new Map();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator < 1) continue;
    const value = line.slice(separator + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
    if (value) env.set(line.slice(0, separator).trim().replace(/^export\s+/, ""), value);
  }
  return env;
}

function workersDevUrl(value, flag, workerName) {
  let url;
  try {
    url = new URL(value ?? "");
  } catch {
    throw new Error(`${flag} must be the full https:// address of ${workerName}`);
  }
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search) {
    throw new Error(`${flag} must be a plain https:// address (no path)`);
  }
  if (!url.hostname.startsWith(`${workerName}.`) || !url.hostname.endsWith(".workers.dev")) {
    throw new Error(`${flag} must be ${workerName}'s workers.dev address, never a production one`);
  }
  return url.origin;
}

/** Builds the three secret sets. Pure apart from the executor filter (the production validator). */
export function stagingSecrets({ fromPath, appUrl, workflowUrl, dodoWebhookKey, now = new Date() }) {
  const app = workersDevUrl(appUrl, "--app-url", "creatvid-d1-dev");
  const workflow = workersDevUrl(workflowUrl, "--workflow-url", "creatvid-video-workflow-d1-dev");
  const env = parseEnvFile(readFileSync(fromPath, "utf8"));
  const need = (key, why) => {
    const value = env.get(key);
    if (!value) throw new Error(`${key} is missing from ${fromPath} (${why})`);
    return value;
  };

  if ((env.get("DODO_PAYMENTS_ENVIRONMENT") ?? "test_mode") !== "test_mode") {
    throw new Error(`${fromPath} has live Dodo settings: staging must use Dodo test-mode keys only`);
  }
  need("DODO_PAYMENTS_API_KEY", "Dodo test-mode API key");
  if (!dodoWebhookKey?.trim()) throw new Error("the staging Dodo webhook signing secret is required");
  const triggerSecret = need("VIDEO_WORKFLOW_TRIGGER_SECRET", "shared by app, workflow and executor");

  const appSecrets = {
    APP_URL: app,
    BETTER_AUTH_URL: app,
    BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
    SUPABASE_BRIDGE_UNTIL: new Date(now.getTime() + BRIDGE_DAYS * 86_400_000).toISOString(),
    VIDEO_ORCHESTRATOR: "cloudflare",
    VIDEO_ORCHESTRATOR_FALLBACK: "off",
    VIDEO_WORKFLOW_URL: workflow,
    VIDEO_WORKFLOW_TRIGGER_SECRET: triggerSecret,
    DODO_PAYMENTS_ENVIRONMENT: "test_mode",
    DODO_PAYMENTS_WEBHOOK_KEY: dodoWebhookKey.trim(),
  };
  for (const key of ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]) {
    if (env.get(key)) appSecrets[key] = env.get(key);
  }

  const filter = spawnSync(process.execPath, [path.join(ROOT, "scripts/validate-worker-secrets.mjs"), "executor", fromPath], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (filter.status !== 0) {
    const reason = (filter.stderr ?? "").split("\n").find((line) => line.startsWith("Error: "));
    throw new Error(reason ? reason.slice("Error: ".length) : "executor secrets check failed");
  }
  const executorSecrets = JSON.parse(filter.stdout);

  return {
    app: appSecrets,
    executor: executorSecrets,
    workflow: { VIDEO_WORKFLOW_TRIGGER_SECRET: triggerSecret },
    googleMissing: !appSecrets.GOOGLE_CLIENT_ID || !appSecrets.GOOGLE_CLIENT_SECRET,
  };
}

export function writeSecretFiles(sets, outDir) {
  const dir = path.resolve(ROOT, outDir);
  if (!dir.startsWith(path.join(ROOT, "tmp") + path.sep)) throw new Error("--out-dir must be inside tmp/ (git-ignored)");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const files = {};
  for (const name of ["app", "executor", "workflow"]) {
    const file = path.join(dir, `${name}.json`);
    writeFileSync(file, JSON.stringify(sets[name], null, 2), { mode: 0o600 });
    chmodSync(file, 0o600);
    files[name] = path.relative(ROOT, file);
  }
  return files;
}

function arg(name) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const fromPath = arg("--from");
  if (!fromPath) throw new Error("--from <your dev env file, e.g. .env.local> is required");
  let dodoWebhookKey = process.env.STAGING_DODO_WEBHOOK_KEY;
  if (!dodoWebhookKey) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    dodoWebhookKey = await rl.question("Staging Dodo webhook signing secret (Dodo test mode → Webhooks → the staging endpoint): ");
    rl.close();
  }
  const sets = stagingSecrets({ fromPath, appUrl: arg("--app-url"), workflowUrl: arg("--workflow-url"), dodoWebhookKey });
  const files = writeSecretFiles(sets, arg("--out-dir") ?? "tmp/cf-migration/staging");
  console.log(`Wrote ${Object.keys(sets.app).length} app, ${Object.keys(sets.executor).length} executor and 1 workflow secrets (values not shown).`);
  if (sets.googleMissing) console.log("Note: no GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET in the file, so Google sign-in won't work on staging.");
  console.log("\nNow run:");
  console.log(`  npx wrangler secret bulk ${files.executor} --config wrangler.video-executor.jsonc --env d1-dev`);
  console.log(`  npx wrangler secret bulk ${files.workflow} --config wrangler.video-workflow.jsonc --env d1-dev`);
  console.log(`  npx wrangler secret bulk ${files.app} --env d1-dev`);
  console.log(`Then delete them: rm -r ${path.dirname(files.app)}`);
}
