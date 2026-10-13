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

const profile = process.argv[2];
const path = process.argv[3];
const required = profiles[profile];

if (!required || !path) {
  throw new Error(
    "Usage: node scripts/validate-worker-secrets.mjs <social|video> <env-file>",
  );
}

const text = await readFile(path, "utf8");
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
