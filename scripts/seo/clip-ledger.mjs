#!/usr/bin/env node
/**
 * Which showcase clips have already been cut into SEO-page samples, and which
 * are still unused. Reads the slot list from app/components/landing/showcase-samples.ts
 * and every web-copy call in remotion/blog/render.sh (web_copy*, cut17, web_cut…).
 *
 *   node scripts/seo/clip-ledger.mjs          table: slot → pages that reuse it
 *   node scripts/seo/clip-ledger.mjs --unused only the slots no SEO page uses yet
 *
 * Pick unused (or least-used) clips for a new page so samples stay unique per
 * page, and frame-check a clip before cutting it (captions can carry slips).
 */
import { readFileSync } from "node:fs";

const samples = readFileSync("app/components/landing/showcase-samples.ts", "utf8");
const render = readFileSync("remotion/blog/render.sh", "utf8");

const slots = [...samples.matchAll(/clip\("([^"]+)",\s*"([^"]+)"/g)].map(([, path, label]) => ({ path, label }));
const uses = new Map(slots.map((s) => [s.path, []]));
// Plain calls (web_copy* / cut17 / web_cut <src> <dest>) and nov-16's cut16 "$(fetch16 <src>)" <dest>.
const calls = /^\s*(?:web_copy\w*|cut\d+\w*|web_cut)\s+(?:"\$\(fetch\w*\s+)?((?:landing|dashboard)\/[^\s)"]+)\)?"?\s+(\S+)/gm;
for (const [, src, dest] of render.matchAll(calls)) {
  if (!uses.has(src)) uses.set(src, []);
  uses.get(src).push(dest);
}

const onlyUnused = process.argv.includes("--unused");
const rows = [...uses.entries()].sort((a, b) => a[1].length - b[1].length);
for (const [path, dests] of rows) {
  if (onlyUnused && dests.length) continue;
  const label = slots.find((s) => s.path === path)?.label ?? "";
  console.log(`${String(dests.length).padStart(2)}×  ${path.padEnd(38)} ${label}`);
  for (const d of dests) console.log(`      → ${d}`);
}
console.log("\nKnown traps (from past batches): hero-stock has a caption slip in its first second (start ≥ 1.5 s); hero-ai-scenes' \"by sunset… six meters of ash\" caption is inaccurate (end at 3.1 s); modes-stock's EV line is shaky (avoid); showcase UGC clips script first-person experiences (never on ad pages: FTC).");
