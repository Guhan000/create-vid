/**
 * Shared by the owner-run asset scripts: `wrangler r2 object put` to the
 * media bucket with a hard timeout, using the owner's own `wrangler login`.
 *
 * Wrangler on this machine can finish and then never exit, so success is
 * read from its output ("Upload complete") and the process is stopped after
 * a short grace period. Resolves to null on success, or an error message.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export const R2_BUCKET = "creat-vid1";
export const ASSET_BASE = "https://media.creatvid.com/assets";

/**
 * `key` is relative to the bucket's assets/ folder, e.g. "video-genre/mystery.webp".
 * `cacheControl` is optional; content assets pass the immutable header (PSEO_PLAYBOOK §7).
 */
export function putR2Object({ key, file, contentType, cacheControl }) {
  const bin = join(process.cwd(), "node_modules", ".bin", "wrangler");
  const command = existsSync(bin) ? bin : "npx";
  const prefix = existsSync(bin) ? [] : ["wrangler"];
  const args = [...prefix, "r2", "object", "put", `${R2_BUCKET}/assets/${key}`, "--file", file, "--content-type", contentType, "--remote"];
  if (cacheControl) args.push("--cache-control", cacheControl);
  return new Promise((done) => {
    const child = spawn(command, args, {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, WRANGLER_SEND_METRICS: "false", NODE_OPTIONS: "--dns-result-order=ipv4first" },
    });
    let output = "";
    let ok = false;
    const hard = setTimeout(() => child.kill(), 180_000);
    const onData = (chunk) => {
      output += chunk;
      if (!ok && /Upload complete/i.test(output)) {
        ok = true;
        setTimeout(() => child.kill(), 3000);
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("close", (code) => {
      clearTimeout(hard);
      done(ok || code === 0 ? null : output.trim().split("\n").slice(-3).join(" ") || `exit ${code}`);
    });
    child.on("error", (error) => {
      clearTimeout(hard);
      done(error.message);
    });
  });
}

/** True when the CDN serves the object (a query string skips any cached 404). */
export async function isLive(key) {
  try {
    const response = await fetch(`${ASSET_BASE}/${key}?check=${Date.now()}`, { method: "HEAD" });
    return response.ok;
  } catch {
    return false;
  }
}
