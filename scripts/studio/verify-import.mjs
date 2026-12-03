#!/usr/bin/env node
/**
 * M3d replay check: loads an import into an in-memory D1 and proves it
 * matches the Supabase export 1:1. Offline (no Supabase or Cloudflare calls).
 *
 *   node scripts/studio/verify-import.mjs tmp/studio-export/<dir>
 *
 * Checks, per credit account (as of the export's snapshot time):
 *  1. balance, plan balance, plan, interval and current period equal Supabase;
 *  2. the D1 ledger adds up (sum of transactions = balance);
 *  3. billing access and top-up state, computed by the D1 code, equal what
 *     Supabase's own get_billing_access / get_topup_state returned;
 *  4. replay: refreshing the account at the snapshot time changes nothing
 *     (the D1 ledger reaches the same state Supabase holds). An account whose
 *     period had already ended is "due": Supabase would refresh it on the next
 *     read too, so it is reported, not failed.
 * Plus row counts per table and the scheduled-post status roll-up.
 * Prints user ids only (no emails). Exit code 1 on any mismatch.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadScriptModule } from "../load-script-module.mjs";
import { buildDataImport, loadD1Schema, readExport } from "./import-data.mjs";


function same(a, b) {
  if (a === b) return true;
  if (a === null || a === undefined) return b === null || b === undefined;
  if (typeof a === "string" && typeof b === "string" && /^\d{4}-\d\d-\d\d[T ]/.test(a) && /^\d{4}-\d\d-\d\d[T ]/.test(b)) {
    return Math.abs(Date.parse(a) - Date.parse(b)) < 1; // Postgres µs vs D1 ms
  }
  return false;
}

/** Compares the keys Supabase returned; D1 may add more. */
function diffObject(expected, actual) {
  return Object.keys(expected ?? {}).filter((k) => !same(expected[k], actual?.[k]))
    .map((k) => `${k}: supabase=${JSON.stringify(expected[k])} d1=${JSON.stringify(actual?.[k])}`);
}

export async function loadVerifyModules() {
  return {
    L: await loadScriptModule("lib/credits/ledger.ts"),
    F: await loadScriptModule("lib/billing/d1/functions.ts"),
    S: await loadScriptModule("lib/social/schedule-d1.ts"),
  };
}

export async function verifyImport(d1, exp, built, { L, F, S }) {
  const problems = [], notes = [];
  const one = (sql, ...a) => d1.prepare(sql).bind(...a).first();
  const at = new Date(exp.meta?.snapshotAt ?? exp.meta?.startedAt ?? Date.now());

  // Row counts
  for (const [name, e] of Object.entries(built.report.tables)) {
    const n = (await one(`SELECT count(*) AS n FROM ${name === "user" ? '"user"' : name}`)).n;
    if (n !== e.imported) problems.push(`${name}: D1 has ${n} rows, import built ${e.imported}`);
  }

  // Credit accounts
  const accounts = exp.tables.credit_accounts ?? [];
  const txSums = new Map();
  for (const t of exp.tables.credit_transactions ?? []) txSums.set(t.user_id, (txSums.get(t.user_id) ?? 0) + Number(t.amount));
  let due = 0, matched = 0;
  for (const s of accounts) {
    const u = s.user_id;
    const d = await one("SELECT * FROM credit_accounts WHERE user_id = ?", u);
    if (!d) { problems.push(`${u}: credit account missing in D1`); continue; }
    const bad = ["balance", "subscription_balance", "plan_id", "billing_interval", "credit_period_id", "current_period_started_at", "current_period_ends_at"]
      .filter((k) => !same(s[k] ?? null, d[k] ?? null)).map((k) => `${k} supabase=${s[k]} d1=${d[k]}`);
    if (bad.length) problems.push(`${u}: account differs (${bad.join("; ")})`);

    const sum = (await one("SELECT coalesce(sum(amount), 0) AS s FROM credit_transactions WHERE user_id = ?", u)).s;
    if (sum !== d.balance) {
      const source = txSums.get(u) ?? 0;
      (source === Number(s.balance) ? problems : notes).push(
        `${u}: ledger sum ${sum} ≠ balance ${d.balance}${source === Number(s.balance) ? "" : " (same in Supabase: pre-existing)"}`,
      );
    }

    if (exp.access[u]) {
      const diff = diffObject(exp.access[u], await L.getBillingAccess(d1, u, { now: at }));
      if (diff.length) problems.push(`${u}: billing access differs (${diff.join("; ")})`);
    }
    if (exp.topup[u]) {
      const diff = diffObject(exp.topup[u], await F.getTopupState(d1, u, { now: at }));
      if (diff.length) problems.push(`${u}: top-up state differs (${diff.join("; ")})`);
    }

    const dueNow = Boolean(d.credit_period_id && d.current_period_ends_at && d.current_period_ends_at <= at.toISOString()) ||
      Boolean(await one(
        `SELECT 1 AS x FROM credit_periods cp JOIN billing_paid_terms bt ON bt.id = cp.term_id
         WHERE cp.user_id = ? AND cp.granted_at IS NULL AND cp.starts_at <= ? AND cp.ends_at > ? AND bt.revoked_at IS NULL`,
        u, at.toISOString(), at.toISOString(),
      ));
    const after = await L.refreshAccount(d1, u, { now: at });
    const changed = ["balance", "subscription_balance", "credit_period_id"].filter((k) => !same(d[k] ?? null, after[k] ?? null));
    if (dueNow) {
      due++;
      notes.push(`${u}: period was due at export; D1 refresh ${changed.length ? `moved ${changed.map((k) => `${k} ${d[k]}→${after[k]}`).join(", ")}` : "changed nothing"} (Supabase does the same on next read)`);
    } else if (changed.length) {
      problems.push(`${u}: replay refresh changed ${changed.map((k) => `${k} ${d[k]}→${after[k]}`).join(", ")}`);
    } else matched++;
    const sumAfter = (await one("SELECT coalesce(sum(amount), 0) AS s FROM credit_transactions WHERE user_id = ?", u)).s;
    const balAfter = (await one("SELECT balance FROM credit_accounts WHERE user_id = ?", u)).balance;
    if (sum === d.balance && sumAfter !== balAfter) problems.push(`${u}: ledger stops adding up after refresh`);
  }

  // Scheduled posts: stored status = roll-up of their targets
  let postsChecked = 0;
  for (const p of exp.tables.scheduled_posts ?? []) {
    if (!(await one("SELECT 1 AS x FROM scheduled_posts WHERE id = ?", p.id))) continue;
    const status = await S.recomputeScheduledPostStatusD1(d1, p.id);
    postsChecked++;
    if (status !== p.status) notes.push(`post ${p.id}: stored ${p.status}, targets roll up to ${status}`);
  }

  return { problems, notes, summary: { accounts: accounts.length, matched, due, postsChecked } };
}

export async function totals(d1) {
  return d1.prepare(
    `SELECT (SELECT count(*) FROM "user") AS users, (SELECT count(*) FROM credit_accounts) AS accounts,
       (SELECT coalesce(sum(balance), 0) FROM credit_accounts) AS balance, (SELECT count(*) FROM credit_transactions) AS transactions,
       (SELECT count(*) FROM billing_subscriptions) AS subscriptions, (SELECT count(*) FROM scheduled_posts) AS posts,
       (SELECT count(*) FROM legacy_videos) AS legacy_videos`,
  ).first();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("usage: node scripts/studio/verify-import.mjs tmp/studio-export/<dir>");
    process.exit(1);
  }
  process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = "false";
  process.env.WRANGLER_SEND_METRICS = "false";
  const { readdirSync } = await import("node:fs");
  const { getPlatformProxy } = await import("wrangler");
  const exp = readExport(dir);
  const built = buildDataImport(exp, await loadD1Schema());
  if (existsSync(`${dir}/import.sql`) && readFileSync(`${dir}/import.sql`, "utf8").split("\n").slice(2).join("\n") !== built.sql.split("\n").slice(2).join("\n")) {
    console.error("import.sql differs from a fresh build of this export: re-run import-data.mjs first.");
    process.exit(1);
  }
  const proxy = await getPlatformProxy({ configPath: "wrangler.studio-dev.jsonc", persist: false, envFiles: [] });
  try {
    const d1 = proxy.env.DB;
    for (const file of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
      for (const stmt of readFileSync(`db/migrations/${file}`, "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await d1.prepare(stmt).run();
    }
    for (const s of built.statements) await d1.prepare(s).run();
    const expected = await totals(d1);
    const result = await verifyImport(d1, exp, built, await loadVerifyModules());
    console.log(`Accounts: ${result.summary.accounts} (matched on replay: ${result.summary.matched}, due at export: ${result.summary.due}); posts checked: ${result.summary.postsChecked}`);
    if (result.notes.length) { console.log("\nNotes:"); for (const n of result.notes) console.log(`  - ${n}`); }
    if (result.problems.length) {
      console.log("\nMISMATCHES:");
      for (const p of result.problems) console.log(`  - ${p}`);
      process.exitCode = 1;
    } else {
      console.log("\nAll checks passed: D1 matches the Supabase export 1:1.");
      console.log(`Expected totals after loading into dev D1: ${JSON.stringify(expected)}`);
    }
  } finally {
    await proxy.dispose();
  }
}
