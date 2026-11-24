#!/usr/bin/env node
/**
 * SEO page lint (docs/seo/PSEO_PLAYBOOK.md §4c, §5, §5b, §6). Catches the
 * rule breaks a reviewer kept repeating by hand: AI filler, UK spellings, dim
 * text on compare pages, media served from public/, stale product claims,
 * title/meta lengths.
 *
 *   node scripts/seo/check-page.mjs <files...>   check whole files (exit 1 on errors)
 *   node scripts/seo/check-page.mjs --hook       Claude Code PostToolUse hook: reads the
 *                                                hook JSON on stdin, checks only the text
 *                                                just written (Edit new_string / Write
 *                                                content), exit 2 + stderr so Claude fixes it
 *
 * Only SEO paths are checked (see SEO_PATHS). No dependencies, runs in ~50 ms.
 */
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();

const SEO_PATHS = [
  /^content\/blog\/.+\.mdx$/,
  /^lib\/content\/.+\.ts$/,
  /^app\/(tools|videos|for|compare|alternatives|blog)\/.+\.tsx?$/,
  /^app\/components\/(seo|blog|tools)\/.+\.tsx?$/,
  /^remotion\/blog\/.+\.tsx$/,
];
const COMPARE_PATHS = [/^app\/(compare|alternatives)\//, /^lib\/content\/(compare|best-lists)/, /CompareBlocks\.tsx$/, /^content\/blog\/best-/];
const SKIP = [/^lib\/content\/assets\.ts$/];

/** [regex, message] — errors block (they break a written rule). */
const ERRORS = [
  [/in today'?s (fast[- ]paced|digital)|fast[- ]paced digital world/i, "AI filler (§4c): \"in today's fast-paced…\""],
  [/\belevat(e|es|ing)\b/i, "AI filler (§4c): \"elevate\""],
  [/\bgame[- ]chang(er|ing)\b/i, "AI filler (§4c): \"game-changer\""],
  [/\bdive (in|into|deep)\b|\bdeep dive\b|\bdelv(e|es|ing)\b/i, "AI filler (§4c): \"dive in / delve\""],
  [/\b(supercharge|revolutioni[sz]e|skyrocket)\w*\b/i, "AI filler: hype verb"],
  [/\bharness the power\b|\blook no further\b|\bto the next level\b|\bever[- ]evolving\b|\bembark on\b/i, "AI filler: stock phrase"],
  [/\b(cutting[- ]edge|best[- ]in[- ]class|world[- ]class|state[- ]of[- ]the[- ]art)\b/i, "AI filler: empty superlative"],
  [/\bseamless(ly)?\b/i, "AI filler: \"seamless\""],
  [/\b(colour|favourite|behaviour|centre|programme|organis(e|ed|ing|ation)|realis(e|ed|ing)|analys(e|ed|ing)|optimis(e|ed|ing|ation)|customis(e|ed|ing)|personalis(e|ed)|recognis(e|ed)|travell(ed|ing|er))s?\b/i, "UK spelling (§5b: US English first)"],
  [/\bGuhan\b/i, "Owner's name in page text: the byline is \"Author\" (§5)"],
  [/["'`]\/(?!\/)[^"'`\s]*\.(mp4|webm|webp|jpe?g|png|gif)["'`]/, "Media path from public/: SEO media lives on R2 via contentAssetUrl() (§7)"],
];
const COMPARE_ERRORS = [
  [/text-cv-text-tertiary/, "Dim text on a compare page: use text-cv-text-primary / -secondary (compare-pages rule)"],
];
/** Warnings: usually wrong, sometimes fine. Claude must check, not blindly rewrite. */
const WARNINGS = [
  [/\bunlock(s|ing)?\b/i, "AI filler (§4c) unless literal (\"unlocks monetization\" is fine): \"unlock\""],
  [/\bYouTube[- ]only\b/i, "Stale? Auto-post covers YouTube, TikTok, Instagram, Facebook and Threads (CREATVID.publishTo)"],
  [/\b(post|posts|posting|publish(es|ing)?|schedul\w*) (it |videos? |them )?(to|on) X\b/, "X posting is switched off: don't promise it for CreatVid", { notCompare: true }],
  [/\bedit (any|every|each) line\b|\bedit the script before\b/i, "Faceless has no script editing before render: verify before promising it"],
  [/\bupload (your )?(own )?(footage|media|clips)\b/i, "Faceless has no media upload: verify the mode before promising it"],
  [/\bthe only (tool|app|platform|generator)\b/i, "\"The only…\" claim: true and verified? (compare rule: never claim a format competitors also list)"],
  [/\b(\d{1,3}(,\d{3})+|\d+k\+?) (users|creators|customers|videos made)\b/i, "Usage number: only real figures the owner gave (§9)"],
  [/\bwe tested\b|\bin our tests?\b|\bhands-on test/i, "Test claim: say only what was actually tested (best-X rule)"],
  [/\$\d+(\.\d\d)?\s*(\/|a |per )\s*(mo|month)\b/i, "CreatVid price typed by hand: render it from the billing constants (§5a consistency); new pages carry no per-video price (owner, 2026-11-21)", { line: /CreatVid|\b(Starter|Creator|Pro) plan\b/ }],
];

function isSeo(rel) {
  return SEO_PATHS.some((re) => re.test(rel)) && !SKIP.some((re) => re.test(rel));
}

/** Strings worth checking: drop import lines, className values and URLs so code identifiers don't trip the prose rules. */
function prose(text) {
  return text
    .split("\n")
    .map((line, i) => ({ line, n: i + 1 }))
    .filter(({ line }) => !/^\s*(import|export \* from)\b/.test(line));
}

function lengthChecks(text) {
  const out = [];
  // meta: { title: "...", description: "..." } in registries, or a page's TITLE / DESCRIPTION constants.
  for (const m of text.matchAll(/(?:\btitle|\bTITLE\s*=)\s*:?\s*["'`]([^"'`$]{12,})["'`]/g)) {
    const t = m[1].replace(/\s*\|\s*CreatVid$/, "");
    if (t.length > 60 && /meta\s*:|TITLE\s*=/.test(text.slice(Math.max(0, m.index - 120), m.index + 10)))
      out.push(`Title tag ${t.length} chars before "| CreatVid" (§5: ≤ 60): "${t.slice(0, 70)}…"`);
  }
  for (const m of text.matchAll(/(?:\bdescription|\bDESCRIPTION\s*=)\s*:?\s*\n?\s*["'`]([^"'`$]{60,})["'`]/g)) {
    const d = m[1];
    const ctx = text.slice(Math.max(0, m.index - 200), m.index);
    if ((/meta\s*:\s*\{[^}]*$/.test(ctx) || /DESCRIPTION\s*=/.test(m[0])) && (d.length < 140 || d.length > 155))
      out.push(`Meta description ${d.length} chars (§5: 140–155): "${d.slice(0, 60)}…"`);
  }
  return out;
}

function check(rel, text) {
  const errors = [];
  const warnings = [];
  const compare = COMPARE_PATHS.some((re) => re.test(rel));
  const rules = compare ? [...ERRORS, ...COMPARE_ERRORS] : ERRORS;
  for (const { line, n } of prose(text)) {
    for (const [re, msg] of rules) {
      const m = line.match(re);
      if (m) errors.push(`${rel}:${n}  ${msg}  → "${m[0]}"`);
    }
    for (const [re, msg, opts = {}] of WARNINGS) {
      if (opts.notCompare && compare) continue;
      if (opts.line && !opts.line.test(line)) continue;
      const m = line.match(re);
      if (m) warnings.push(`${rel}:${n}  ${msg}  → "${m[0]}"`);
    }
  }
  for (const msg of lengthChecks(text)) warnings.push(`${rel}  ${msg}`);
  return { errors, warnings };
}

async function readStdin() {
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

if (process.argv.includes("--hook")) {
  let input;
  try {
    input = JSON.parse(await readStdin());
  } catch {
    process.exit(0);
  }
  const ti = input.tool_input ?? {};
  const file = ti.file_path ?? input.tool_response?.filePath;
  if (!file) process.exit(0);
  const rel = relative(ROOT, resolve(ROOT, file)).split("\\").join("/");
  if (!isSeo(rel)) process.exit(0);
  const written = ti.new_string ?? ti.content ?? (Array.isArray(ti.edits) ? ti.edits.map((e) => e.new_string).join("\n") : "");
  if (!written) process.exit(0);
  const { errors, warnings } = check(rel, written);
  if (!errors.length && !warnings.length) process.exit(0);
  const lines = ["SEO page lint (scripts/seo/check-page.mjs) on the text you just wrote. Line numbers are within that text."];
  if (errors.length) lines.push("Fix these (playbook rules):", ...errors.map((e) => "  ✗ " + e));
  if (warnings.length) lines.push("Check these (fix if wrong, keep if verified):", ...warnings.map((w) => "  ? " + w));
  process.stderr.write(lines.join("\n") + "\n");
  process.exit(2);
}

const files = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!files.length) {
  console.error("Usage: node scripts/seo/check-page.mjs <files...>  (or --hook)");
  process.exit(1);
}
let errorCount = 0;
for (const f of files) {
  const rel = relative(ROOT, resolve(f)).split("\\").join("/");
  if (!isSeo(rel)) {
    console.log(`skip  ${rel} (not an SEO path)`);
    continue;
  }
  const { errors, warnings } = check(rel, readFileSync(f, "utf8"));
  errorCount += errors.length;
  for (const e of errors) console.log("✗ " + e);
  for (const w of warnings) console.log("? " + w);
  if (!errors.length && !warnings.length) console.log(`ok    ${rel}`);
}
process.exit(errorCount ? 1 : 0);
