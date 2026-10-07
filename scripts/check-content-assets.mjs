#!/usr/bin/env node
/**
 * Content-asset check (docs/seo/PSEO_PLAYBOOK.md §6). Finds every R2 file the
 * blog, tools and generator pages reference and confirms each one is live, so
 * a page never ships pointing at a file that hasn't been uploaded yet.
 *
 *   npm run check:assets           # report, exit 1 if anything is missing
 *
 * Picks up contentAssetUrl("...") / contentOgImage("...") calls and
 * `ogImage: "..."` fields in lib/content/** and app/**; ogImage files live in
 * tools-assets/og/. Mode pages (app/components/seo/content) use the site-wide
 * OG images in public/, so they're skipped.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const BASE = `${(process.env.NEXT_PUBLIC_DASHBOARD_ASSET_BASE_URL ?? "https://media.creatvid.com/assets").replace(/\/+$/, "")}/tools-assets`;
const DIRS = ["lib/content", "app"];
const SKIP = [/^app\/components\/seo\/content\//, /^app\/api\//, /^lib\/content\/assets\.ts$/];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(tsx?|mdx)$/.test(name) ? [path] : [];
  });
}

/** path under tools-assets/ → files that reference it */
const refs = new Map();
const add = (asset, file) => refs.set(asset, [...(refs.get(asset) ?? []), file]);

for (const file of DIRS.flatMap(walk)) {
  const rel = relative(ROOT, file);
  if (SKIP.some((re) => re.test(rel))) continue;
  const src = readFileSync(file, "utf8");
  for (const [, p] of src.matchAll(/contentAssetUrl\(\s*["'`]([^"'`$]+)["'`]/g)) add(p.replace(/^\/+/, ""), rel);
  for (const [, p] of src.matchAll(/contentOgImage\(\s*["'`]([^"'`$]+)["'`]/g)) add(`og/${p}`, rel);
  for (const [, p] of src.matchAll(/ogImage:\s*["'`]([^"'`$]+)["'`]/g)) add(`og/${p}`, rel);
}

/** HEAD with a retry: a dropped connection isn't a missing file. */
async function check(asset) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${BASE}/${asset}`, { method: "HEAD" });
      return { asset, status: res.status, type: res.headers.get("content-type") ?? "" };
    } catch (err) {
      if (attempt >= 3) return { asset, status: 0, type: String(err.cause?.code ?? err) };
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
}

// a few at a time, so the CDN doesn't drop connections
const results = [];
const queue = [...refs.keys()].sort();
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) results.push(await check(queue.shift()));
  }),
);
results.sort((a, b) => a.asset.localeCompare(b.asset));

const missing = results.filter((r) => r.status !== 200);
console.log(`\nContent assets (${BASE})\n${"─".repeat(40)}`);
for (const r of results) console.log(`  ${r.status === 200 ? "ok " : "MISSING"}  ${r.asset}`);
if (missing.length) {
  console.log(`\n${missing.length} file(s) not on R2. Upload them under assets/tools-assets/ (same paths), then re-run:`);
  for (const r of missing) console.log(`  ${r.asset}  (${r.status || r.type})  ← ${refs.get(r.asset).join(", ")}`);
  process.exit(1);
}
console.log(`\nAll ${results.length} files are live.`);
