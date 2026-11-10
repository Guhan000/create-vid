/**
 * Uploads rendered blog / SEO-page media to R2 (owner-run, uses your own
 * `wrangler login`). Reads remotion/blog/out/tools-assets/ (written by
 * `bash remotion/blog/render.sh <target>`) and puts each file at
 * assets/tools-assets/<same path>, with the immutable cache header.
 *
 * Never overwrites: a file the CDN already serves is skipped, because
 * published files are cached as immutable (PSEO_PLAYBOOK §7). To replace one,
 * render it under a new name (cover-v2.mp4) and update the reference.
 *
 * Usage (paths are relative to tools-assets/; a folder takes everything in it):
 *   npm run upload:assets -- og/alternatives-crayo.jpg blog/reddit-story-ideas/
 *   npm run upload:assets -- --dry-run og/ blog/reddit-story-ideas/   list only, upload nothing
 *   npm run upload:assets -- --all                every rendered file not yet live
 * Paths or --all are required: the out/ folder can hold old renders nobody
 * references, and those shouldn't be uploaded by accident.
 *
 * Then run `npm run check:assets`.
 */
import { readdirSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { isLive, putR2Object } from "./r2-upload.mjs";

const OUT = join(process.cwd(), "remotion", "blog", "out", "tools-assets");
const PREFIX = "tools-assets";
const CACHE = "public, max-age=31536000, immutable";
const TYPES = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const all = args.includes("--all");
const filters = args.filter((a) => !a.startsWith("--")).map((a) => a.replace(/^\/+/, "").replace(/^tools-assets\//, ""));

if (!filters.length && !all) {
  console.error("Name the files or folders to upload (e.g. og/alternatives-crayo.jpg blog/reddit-story-ideas/), or pass --all.");
  process.exit(1);
}

let files;
try {
  files = walk(OUT);
} catch {
  console.error(`Nothing to upload: ${relative(process.cwd(), OUT)} doesn't exist. Run bash remotion/blog/render.sh <target> first.`);
  process.exit(1);
}

const items = files
  .map((file) => ({ file, path: relative(OUT, file).split(sep).join("/") }))
  .filter(({ path }) => !filters.length || filters.some((f) => path === f || path.startsWith(f.endsWith("/") ? f : `${f}/`)))
  .map((it) => ({ ...it, key: `${PREFIX}/${it.path}`, type: TYPES[extname(it.path).toLowerCase()] }));

if (!items.length) {
  console.error("No rendered files match.");
  process.exit(1);
}

let uploaded = 0;
let skipped = 0;
const failed = [];

for (const { file, key, type } of items) {
  if (!type) {
    console.log(`skip   ${key} (unknown file type)`);
    skipped++;
    continue;
  }
  if (await isLive(key)) {
    skipped++;
    continue;
  }
  if (dryRun) {
    console.log(`would  ${key} (${type})`);
    continue;
  }
  process.stdout.write(`upload ${key} ... `);
  const error = await putR2Object({ key, file, contentType: type, cacheControl: CACHE });
  if (error) {
    console.log("FAILED");
    failed.push(`${key}: ${error}`);
  } else {
    console.log("done");
    uploaded++;
  }
}

console.log(`\n${dryRun ? "Dry run. " : ""}${uploaded} uploaded, ${skipped} skipped (already live or unknown type), ${failed.length} failed.`);
if (failed.length) {
  console.log(failed.join("\n"));
  console.log("Check `npx wrangler whoami`; run `npx wrangler login` if you're signed out.");
  process.exit(1);
}
if (!dryRun && uploaded) console.log("Next: npm run check:assets");
