import { readFile } from "node:fs/promises";

const path = process.argv[2] ?? ".env.credits-workflow.prod";
const required = new Set(["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]);
const text = await readFile(path, "utf8");
const values = new Map();

for (const rawLine of text.split(/\r?\n/)) {
  const line = rawLine.trim();
  if (!line || line.startsWith("#")) continue;
  const separator = line.indexOf("=");
  if (separator < 1) throw new Error(`Invalid line in ${path}`);
  const key = line.slice(0, separator).trim();
  const value = line.slice(separator + 1).trim();
  if (!required.has(key)) throw new Error(`Unexpected credit scheduler variable: ${key}`);
  if (!value) throw new Error(`Missing value for ${key} in ${path}`);
  if (values.has(key)) throw new Error(`Duplicate variable in ${path}: ${key}`);
  values.set(key, value);
}

for (const key of required) {
  if (!values.has(key)) throw new Error(`Missing ${key} in ${path}`);
}

const url = new URL(values.get("SUPABASE_URL"));
if (url.protocol !== "https:" || url.username || url.password) {
  throw new Error("SUPABASE_URL must be a public HTTPS project URL");
}

console.log(`Validated ${required.size} credit scheduler secrets in ${path}`);
