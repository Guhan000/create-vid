#!/usr/bin/env node
/**
 * IndexNow ping (docs/seo/PSEO_PLAYBOOK.md §6). Tells Bing, Yandex and the
 * other IndexNow engines which public URLs are new or changed, so they crawl
 * them now instead of whenever they get round to the sitemap. Google doesn't
 * use IndexNow; Search Console still covers it. Run it after a deploy:
 *
 *   npm run indexnow                      # sitemap URLs with lastmod = today
 *   npm run indexnow -- --since 2026-10-15
 *   npm run indexnow -- --all             # every sitemap URL
 *   npm run indexnow -- /blog/my-post /tools/my-tool
 *   npm run indexnow -- --dry-run         # list the URLs, don't ping
 *
 * The key is the file in public/ whose content is its own name
 * (public/<key>.txt). It must be live before pinging, so the script checks it
 * first and stops if the deploy hasn't gone out yet.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SITE = (process.env.INDEXNOW_SITE ?? "https://creatvid.com").replace(/\/+$/, "");
const ENDPOINT = "https://api.indexnow.org/indexnow";
const MAX_URLS = 10_000;

const STATUS = {
  200: "accepted",
  202: "accepted, key check pending",
  400: "bad request",
  403: "key not valid: is the key file live?",
  422: "some URLs don't belong to the host",
  429: "too many requests, try again later",
};

function findKey() {
  const dir = join(process.cwd(), "public");
  for (const name of readdirSync(dir)) {
    const m = name.match(/^([A-Za-z0-9-]{8,128})\.txt$/);
    if (m && readFileSync(join(dir, name), "utf8").trim() === m[1]) return m[1];
  }
  throw new Error("No IndexNow key file in public/ (a <key>.txt containing just <key>).");
}

function parseArgs(argv) {
  const opts = { all: false, dryRun: false, since: null, urls: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--all") opts.all = true;
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--since") opts.since = argv[++i];
    else opts.urls.push(a.startsWith("http") ? a : `${SITE}${a.startsWith("/") ? "" : "/"}${a}`);
  }
  if (opts.since && !/^\d{4}-\d{2}-\d{2}$/.test(opts.since)) throw new Error("--since takes a date: YYYY-MM-DD");
  return opts;
}

/** Local calendar date, YYYY-MM-DD: "today" for whoever runs the deploy. */
function today() {
  return new Date().toLocaleDateString("en-CA");
}

async function sitemapUrls({ all, since }) {
  const res = await fetch(`${SITE}/sitemap.xml`);
  if (!res.ok) throw new Error(`Couldn't fetch the sitemap (${res.status}).`);
  const xml = await res.text();
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, block]) => ({
    loc: block.match(/<loc>([^<]+)<\/loc>/)?.[1],
    lastmod: block.match(/<lastmod>(\d{4}-\d{2}-\d{2})/)?.[1],
  }));
  if (all) return entries.map((e) => e.loc).filter(Boolean);
  const from = since ?? today();
  return entries.filter((e) => e.loc && e.lastmod && e.lastmod >= from).map((e) => e.loc);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const key = findKey();
  const keyLocation = `${SITE}/${key}.txt`;
  const urls = [...new Set(opts.urls.length ? opts.urls : await sitemapUrls(opts))];

  console.log(`\nIndexNow (${SITE})\n${"─".repeat(40)}`);
  if (!urls.length) {
    console.log(`No URLs to ping. Nothing in the sitemap changed since ${opts.since ?? today()}; pass URLs, --since or --all.`);
    return;
  }
  for (const u of urls) console.log(`  ${u}`);
  const foreign = urls.filter((u) => new URL(u).origin !== SITE);
  if (foreign.length) throw new Error(`These aren't on ${SITE}:\n  ${foreign.join("\n  ")}`);
  if (urls.length > MAX_URLS) throw new Error(`IndexNow takes at most ${MAX_URLS} URLs per ping (got ${urls.length}).`);
  if (opts.dryRun) {
    console.log(`\nDry run: ${urls.length} URL(s), nothing sent.`);
    return;
  }

  const keyRes = await fetch(keyLocation);
  if (!keyRes.ok || (await keyRes.text()).trim() !== key) {
    throw new Error(`Key file isn't live at ${keyLocation} (${keyRes.status}). Deploy first, then ping.`);
  }

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE).host, key, keyLocation, urlList: urls }),
  });
  console.log(`\n${res.status} ${STATUS[res.status] ?? res.statusText}: ${urls.length} URL(s)`);
  if (res.status !== 200 && res.status !== 202) {
    const body = (await res.text()).trim();
    if (body) console.log(body.slice(0, 500));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`\n${err.message}`);
  process.exit(1);
});
