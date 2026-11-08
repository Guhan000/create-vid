import { readFile } from "node:fs/promises";

const profiles = {
  social: new Set([
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SOCIAL_TOKEN_ENCRYPTION_KEY",
    "YOUTUBE_CLIENT_ID",
    "YOUTUBE_CLIENT_SECRET",
    "TIKTOK_CLIENT_KEY",
    "TIKTOK_CLIENT_SECRET",
    "X_CLIENT_ID",
    "X_CLIENT_SECRET",
  ]),
  video: new Set(["VIDEO_WORKFLOW_TRIGGER_SECRET"]),
};

// The executor Worker runs the same lib/ code as the Next app, so its secrets
// are a filtered copy of .env.prod instead of a second hand-kept env file.
const EXECUTOR_KEY =
  /^(SUPABASE_URL|NEXT_PUBLIC_SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY|OPENAI_\w+|ELEVENLABS_\w+|REPLICATE_API_TOKEN|PEXELS_API_KEY|PIXABAY_API_KEY|R2_\w+|REMOTION_\w+|AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|AWS_REGION|AUDIO_MASTERING_\w+|VIDEO_\w+|NEXT_PUBLIC_POSTHOG_KEY|NEXT_PUBLIC_POSTHOG_HOST)$/;
// Orchestration settings belong to the app and workflow Workers, not here.
const EXECUTOR_EXCLUDED = new Set(["VIDEO_ORCHESTRATOR", "VIDEO_ORCHESTRATOR_FALLBACK", "VIDEO_WORKFLOW_URL", "VIDEO_WORKFLOW_EXECUTOR_URL"]);
const EXECUTOR_REQUIRED = [
  "VIDEO_WORKFLOW_TRIGGER_SECRET",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "OPENAI_API_KEY",
  "ELEVENLABS_API_KEY",
  "REPLICATE_API_TOKEN",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_NAME",
  "R2_PUBLIC_BASE_URL",
  "REMOTION_FUNCTION_NAME",
  "REMOTION_SERVE_URL",
  "AWS_ACCESS_KEY_ID",
];

const profile = process.argv[2];
const path = process.argv[3];
const required = profile === "executor" ? new Set(EXECUTOR_REQUIRED) : profiles[profile];

if (!required || !path) {
  throw new Error(
    "Usage: node scripts/validate-worker-secrets.mjs <social|video|executor> <env-file>",
  );
}

const text = await readFile(path, "utf8");

if (profile === "executor") {
  // Same parsing as `node --env-file`: later duplicates win, quotes stripped.
  const env = new Map();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator < 1) throw new Error(`Invalid line in ${path}`);
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
    if (EXECUTOR_KEY.test(key) && !EXECUTOR_EXCLUDED.has(key) && value) env.set(key, value);
  }
  const missing = EXECUTOR_REQUIRED.filter((key) => !env.has(key));
  if (!env.has("REMOTION_AWS_REGION") && !env.has("AWS_REGION")) missing.push("REMOTION_AWS_REGION or AWS_REGION");
  if (!env.has("AWS_SECRET_ACCESS_KEY") && !env.has("REMOTION_AWS_SECRET_ACCESS_KEY")) {
    missing.push("AWS_SECRET_ACCESS_KEY or REMOTION_AWS_SECRET_ACCESS_KEY");
  }
  if (missing.length) throw new Error(`Missing executor secrets in ${path}: ${missing.join(", ")}`);
  // stdout is piped into `wrangler secret bulk`; keep the summary on stderr.
  console.error(`Validated ${env.size} executor Worker secrets from ${path}`);
  process.stdout.write(JSON.stringify(Object.fromEntries(env)));
  process.exit(0);
}
const values = new Map();

for (const rawLine of text.split(/\r?\n/)) {
  const line = rawLine.trim();
  if (!line || line.startsWith("#")) continue;
  const separator = line.indexOf("=");
  if (separator < 1) throw new Error(`Invalid line in ${path}`);
  const key = line.slice(0, separator).trim();
  const value = line.slice(separator + 1).trim();
  if (!required.has(key)) {
    throw new Error(`Unexpected ${profile} Worker secret: ${key}`);
  }
  if (!value) throw new Error(`Missing value for ${key} in ${path}`);
  if (values.has(key)) throw new Error(`Duplicate variable in ${path}: ${key}`);
  values.set(key, value);
}

for (const key of required) {
  if (!values.has(key)) throw new Error(`Missing ${key} in ${path}`);
}

if (profile === "social") {
  const url = new URL(values.get("SUPABASE_URL"));
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("SUPABASE_URL must be a public HTTPS project URL");
  }
}

console.log(`Validated ${required.size} ${profile} Worker secrets in ${path}`);
