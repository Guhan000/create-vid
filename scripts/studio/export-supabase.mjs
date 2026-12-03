#!/usr/bin/env node
/**
 * READ-ONLY export of a Supabase project for the Studio D1 import (M3d, then
 * M4 for prod). Only GET requests plus two read-only functions
 * (get_billing_access, get_topup_state: plain SELECTs, used to compare
 * billing access after the import). Nothing is written to Supabase.
 *
 * Run by the owner (Claude never reads env files):
 *   node --env-file=.env.local scripts/studio/export-supabase.mjs --ref <project-ref>
 *
 * --ref must match the project in NEXT_PUBLIC_SUPABASE_URL, so the export
 * can't silently run against the wrong project. Output goes to
 * tmp/studio-export/<ref>-<timestamp>/ (git-ignored: it holds emails and
 * encrypted social tokens; delete it when done).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { DATA_TABLES } from "./data-tables.mjs";

const PAGE = 1000;
const args = process.argv.slice(2);
const ref = args[args.indexOf("--ref") + 1];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (run with --env-file=.env.local).");
const host = new URL(url).hostname;
if (!args.includes("--ref") || !ref || host.split(".")[0] !== ref) {
  fail(`Pass --ref <project-ref> matching the Supabase URL (this env points at "${host.split(".")[0]}").`);
}

const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" };

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function get(path) {
  const res = await fetch(`${url}${path}`, { headers, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`GET ${path.split("?")[0]} → ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function exportTable(t) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const order = t.order.split(",").map((c) => `${c}.asc`).join(",");
    const page = await get(`/rest/v1/${t.name}?select=${t.select ?? "*"}&order=${order}&limit=${PAGE}&offset=${offset}`);
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

async function exportUsers() {
  const users = [];
  for (let page = 1; ; page++) {
    const body = await get(`/auth/v1/admin/users?page=${page}&per_page=${PAGE}`);
    const list = body.users ?? [];
    users.push(...list);
    if (list.length < PAGE) break;
  }
  const profiles = await exportTable({ name: "profiles", order: "id", select: "id,full_name,avatar_url,current_plan_id,current_billing_interval" });
  const byId = new Map(profiles.map((p) => [p.id, p]));
  // Same shape as the M2 SQL-editor query (docs/studio/m2-auth.md).
  return users
    .filter((u) => u.email && !u.deleted_at)
    .map((u) => {
      const p = byId.get(u.id) ?? {};
      const meta = u.user_metadata ?? {};
      return {
        id: u.id, email: u.email, email_verified: Boolean(u.email_confirmed_at),
        name: p.full_name ?? meta.full_name ?? meta.name ?? "", image: p.avatar_url ?? meta.avatar_url ?? null,
        current_plan_id: p.current_plan_id ?? null, current_billing_interval: p.current_billing_interval ?? null,
        created_at: u.created_at, updated_at: u.updated_at,
      };
    })
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
}

/** Read-only billing functions, per user with a subscription or account. */
async function rpc(name, userId) {
  const res = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ p_user_id: userId }), signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`rpc ${name} → ${res.status}`);
  return res.json();
}

const startedAt = new Date().toISOString();
const dir = `tmp/studio-export/${ref}-${startedAt.replace(/[:.]/g, "-")}`;
mkdirSync(dir, { recursive: true });
console.log(`Exporting (read-only) from Supabase project ${ref} → ${dir}`);

const counts = {};
const users = await exportUsers();
writeFileSync(`${dir}/users.json`, JSON.stringify(users));
counts.users = users.length;
const data = {};
for (const t of DATA_TABLES) {
  data[t.name] = await exportTable(t);
  writeFileSync(`${dir}/${t.name}.json`, JSON.stringify(data[t.name]));
  counts[t.name] = data[t.name].length;
  console.log(`  ${t.name}: ${counts[t.name]}`);
}
const billed = [...new Set([...data.credit_accounts, ...data.billing_subscriptions].map((r) => r.user_id))];
const access = {}, topup = {};
const snapshotAt = new Date().toISOString();
for (const id of billed) {
  access[id] = await rpc("get_billing_access", id);
  topup[id] = await rpc("get_topup_state", id);
}
writeFileSync(`${dir}/rpc_billing_access.json`, JSON.stringify(access));
writeFileSync(`${dir}/rpc_topup_state.json`, JSON.stringify(topup));
writeFileSync(`${dir}/meta.json`, JSON.stringify({ ref, startedAt, snapshotAt, finishedAt: new Date().toISOString(), counts }, null, 2));
console.log(`  users: ${counts.users}; billing snapshots: ${billed.length}`);
console.log(`Done. Next: node scripts/studio/import-data.mjs ${dir}`);
