#!/usr/bin/env node
/**
 * Design-token guardrail (DESIGN.md §8). Flags values that bypass the system:
 * arbitrary font sizes/radii/z-index, hex literals, and Tailwind palette colors.
 *
 *   npm run lint:design                      # report only (exit 0)
 *   npm run lint:design -- --strict          # exit 1 on any finding (CI, Phase 5)
 *   npm run lint:design -- app/dashboard     # limit to paths
 *   npm run lint:design -- --summary         # per-file counts only
 *
 * Suppress a single line only when the value is genuinely content (e.g. a
 * user-chosen caption color, a third-party brand mark) with a trailing comment:
 * `// design-tokens-ignore`. An illustration palette file may opt out entirely
 * with `design-tokens-ignore-file: <reason>` in its header.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const args = process.argv.slice(2);
const strict = args.includes("--strict");
const summaryOnly = args.includes("--summary");
const targets = args.filter((a) => !a.startsWith("--"));
const roots = targets.length ? targets : ["app"];

/** Paths that legitimately hold raw values (tokens, API handlers, Remotion video styling). */
const SKIP = [/^app\/api\//, /^app\/globals\.css$/, /\.test\./];

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

const RULES = [
  {
    id: "tiny-text",
    message: "font size below 12px (DESIGN.md §3 minimum)",
    re: /\btext-\[(?:[0-9]|1[01])(?:\.\d+)?px\]/g,
  },
  {
    id: "arbitrary-text",
    message: "arbitrary font size; use text-caption/label/body/body-lg/title/section/page-title/stat",
    re: /\btext-\[(?:\d+(?:\.\d+)?(?:px|rem|em))\]/g,
    skipIf: (m) => /^text-\[(?:[0-9]|1[01])(?:\.\d+)?px\]$/.test(m),
  },
  {
    id: "arbitrary-radius",
    message: "arbitrary radius; use rounded-xs/sm/md/lg/xl/2xl/full",
    re: /\brounded(?:-(?:t|b|l|r|s|e|tl|tr|bl|br|ss|se|es|ee))?-\[[^\]]+\]/g,
  },
  {
    id: "arbitrary-z",
    message: "arbitrary z-index; use z-sticky/header/dropdown/overlay/modal/toast/tooltip",
    re: /\bz-\[\d+\]/g,
  },
  {
    id: "palette-color",
    message: "Tailwind palette color; use cv-* or semantic tokens (cv-success/danger/warning/info)",
    re: new RegExp(`\\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|decoration|divide|placeholder)-(?:${PALETTE})-\\d{2,3}\\b`, "g"),
  },
  {
    id: "hex-literal",
    message: "hex color literal in a component; add or use a token",
    re: /#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F-])/g,
  },
];

function walk(path, out) {
  let st;
  try {
    st = statSync(path);
  } catch {
    return;
  }
  if (st.isDirectory()) {
    if (/node_modules|\.next|\.open-next/.test(path)) return;
    for (const entry of readdirSync(path)) walk(join(path, entry), out);
  } else if (/\.(tsx|ts|jsx|js|css)$/.test(path)) {
    out.push(path);
  }
}

const files = [];
for (const r of roots) walk(join(ROOT, r), files);

const findings = [];
for (const file of files) {
  const rel = relative(ROOT, file).split("\\").join("/");
  if (SKIP.some((re) => re.test(rel))) continue;
  const source = readFileSync(file, "utf8");
  // Whole-file waiver for art/illustration palettes: `design-tokens-ignore-file: <reason>`
  if (source.includes("design-tokens-ignore-file")) continue;
  const lines = source.split("\n");
  lines.forEach((line, i) => {
    if (line.includes("design-tokens-ignore")) return;
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) return;
    for (const rule of RULES) {
      for (const match of line.matchAll(rule.re)) {
        if (rule.skipIf?.(match[0])) continue;
        // Hex inside an href fragment / id selector is not a color.
        if (rule.id === "hex-literal" && /href=|#[a-z]+-/.test(line.slice(Math.max(0, match.index - 8), match.index + 1))) continue;
        findings.push({ file: rel, line: i + 1, rule: rule.id, value: match[0], message: rule.message });
      }
    }
  });
}

const byRule = {};
const byFile = {};
for (const f of findings) {
  byRule[f.rule] = (byRule[f.rule] ?? 0) + 1;
  byFile[f.file] = (byFile[f.file] ?? 0) + 1;
}

if (!summaryOnly) {
  let current = "";
  for (const f of findings) {
    if (f.file !== current) {
      current = f.file;
      console.log(`\n${f.file}`);
    }
    console.log(`  ${String(f.line).padStart(5)}  ${f.rule.padEnd(16)} ${f.value}`);
  }
}

console.log("\nDesign token check");
console.log("──────────────────");
for (const rule of RULES) {
  console.log(`  ${rule.id.padEnd(16)} ${String(byRule[rule.id] ?? 0).padStart(5)}   ${rule.message}`);
}
console.log(`  ${"total".padEnd(16)} ${String(findings.length).padStart(5)}`);
if (summaryOnly) {
  console.log("\nBy file:");
  for (const [file, count] of Object.entries(byFile).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(count).padStart(5)}  ${file}`);
  }
}

if (strict && findings.length > 0) {
  console.error(`\n✖ ${findings.length} design-token violation(s). See DESIGN.md §8.`);
  process.exit(1);
}
