// Phase 6/8: READ-ONLY export of a Supabase project for the D1 import. Reads every app table
// (service role, all columns the D1 schema has, 1000 rows a page, checked against an exact count)
// and the users from the Auth admin API: id, email, confirmation, dates, provider, name/avatar and
// identities. No sessions, passwords or tokens are read. Writes nothing to Supabase.
//
// The file holds personal data: it must go under tmp/ (gitignored) and is written owner-only.
// Cutover: --require-idle writes nothing if a video or post was still in flight; --check-idle only
// reports that (no export).
//
//   node --env-file=.env.local scripts/cf-migration/export-supabase.mjs --out tmp/cf-migration/dev-export.json
//   (needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { EXPORT_FORMAT, INSERT_ORDER, loadCopyLib } from "./copy-common.mjs";

const PAGE = 1000;
const USER_CONCURRENCY = 8;

function exportedUser(u) {
  const meta = u.user_metadata ?? {};
  return {
    id: u.id,
    email: u.email ?? null,
    email_confirmed_at: u.email_confirmed_at ?? null,
    created_at: u.created_at,
    updated_at: u.updated_at ?? null,
    app_metadata: { provider: u.app_metadata?.provider ?? null },
    user_metadata: { full_name: meta.full_name ?? null, name: meta.name ?? null, avatar_url: meta.avatar_url ?? null, picture: meta.picture ?? null },
    identities: (u.identities ?? []).map((i) => ({
      identity_id: i.identity_id ?? null,
      provider: i.provider,
      provider_id: i.id ?? i.identity_data?.sub ?? null,
      created_at: i.created_at ?? null,
      updated_at: i.updated_at ?? null,
    })),
  };
}

/**
 * Work still in flight (cutover: must be none, or its later writes would miss the copy):
 * videos running or waiting in the queue, posts being published.
 */
export function inFlight(tables) {
  return {
    runningVideos: tables.video_generations.filter((v) => v.status === "running").length,
    queuedVideos: tables.video_generations.filter((v) => v.queue_state !== null && v.queue_state !== undefined).length,
    publishingPosts: tables.scheduled_post_targets.filter((t) => t.status === "queued" || t.status === "uploading").length,
  };
}

export async function checkIdle(supabase) {
  const count = async (table, apply) => {
    const { count: n, error } = await apply(supabase.from(table).select("*", { count: "exact", head: true }));
    if (error) throw new Error(`${table}: ${error.message}`);
    return n ?? 0;
  };
  return {
    runningVideos: await count("video_generations", (q) => q.eq("status", "running")),
    queuedVideos: await count("video_generations", (q) => q.not("queue_state", "is", null)),
    publishingPosts: await count("scheduled_post_targets", (q) => q.in("status", ["queued", "uploading"])),
  };
}

const idle = (work) => Object.values(work).every((n) => n === 0);

export async function exportSupabase(supabase, lib, { log = () => {}, pageSize = PAGE } = {}) {
  const started = Date.now();
  const tables = {};
  for (const table of INSERT_ORDER) {
    const columns = Object.keys(lib.COLUMN_KINDS[table]);
    const keys = lib.PRIMARY_KEYS[table];
    const rows = [];
    let expected = null;
    for (let from = 0; ; from += pageSize) {
      let query = supabase.from(table).select(columns.join(","), from === 0 ? { count: "exact" } : undefined);
      for (const key of keys) query = query.order(key, { ascending: true });
      const { data, error, count } = await query.range(from, from + pageSize - 1);
      if (error) throw new Error(`${table}: ${error.message}`);
      if (from === 0) expected = count;
      rows.push(...data);
      if (data.length < pageSize) break;
    }
    if (expected !== null && expected !== rows.length) throw new Error(`${table}: read ${rows.length} rows but the table has ${expected} (changed during the export?)`);
    tables[table] = rows;
    log(`${table}: ${rows.length}`);
  }

  // The user list doesn't carry each user's sign-in methods (identities); the single-user call does,
  // so every user is read again by id (a few at a time).
  const listed = [];
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: pageSize });
    if (error) throw new Error(`auth users: ${error.message}`);
    listed.push(...data.users);
    if (data.users.length < pageSize) break;
  }
  const users = new Array(listed.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(USER_CONCURRENCY, listed.length) }, async () => {
    while (next < listed.length) {
      const index = next++;
      const { data, error } = await supabase.auth.admin.getUserById(listed[index].id);
      if (error || !data?.user) throw new Error(`auth user ${listed[index].id}: ${error?.message ?? "not found"}`);
      users[index] = exportedUser(data.user);
    }
  }));
  const withoutSignIn = users.filter((u) => u.identities.length === 0).length;
  if (withoutSignIn > 0) throw new Error(`${withoutSignIn} users have no sign-in method (identity); expected every user to have one`);
  const providers = {};
  for (const u of users) for (const i of u.identities) providers[i.provider] = (providers[i.provider] ?? 0) + 1;
  log(`auth users: ${users.length} (sign-in methods: ${Object.entries(providers).map(([p, n]) => `${p} ${n}`).join(", ")})`);

  return { format: EXPORT_FORMAT, exportedAt: new Date().toISOString(), seconds: (Date.now() - started) / 1000, auth: { users }, tables };
}

/** The export must land in the gitignored tmp/ folder of this repo. */
export function checkOutPath(out) {
  const rel = relative(process.cwd(), resolve(out));
  if (!rel.startsWith(`tmp/`) || rel.includes("..")) throw new Error("--out must be a file under tmp/ (gitignored): the export holds personal data");
  return resolve(out);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (e.g. node --env-file=.env.local ...)");
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // --check-idle: only report work in flight (cutover: wait until it says idle). Exit code 1 if busy.
  if (process.argv.includes("--check-idle")) {
    const work = await checkIdle(supabase);
    console.log(`${new URL(url).hostname}: ${JSON.stringify(work)} → ${idle(work) ? "IDLE" : "BUSY"}`);
    if (!idle(work)) process.exitCode = 1;
  } else {
    const outIndex = process.argv.indexOf("--out");
    const out = checkOutPath(outIndex > 0 ? process.argv[outIndex + 1] ?? "" : "");
    console.log(`Exporting (read-only) from ${new URL(url).hostname} …`);
    const lib = await loadCopyLib();
    const result = await exportSupabase(supabase, lib, { log: (line) => console.log(`  ${line}`) });
    const work = inFlight(result.tables);
    console.log(`  in flight: ${JSON.stringify(work)}`);
    // --require-idle (cutover): no file unless nothing was in flight.
    if (process.argv.includes("--require-idle") && !idle(work)) {
      console.error("NOT IDLE: work was still in flight; nothing written. Wait, then export again.");
      process.exit(1);
    }
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify({ ...result, source: new URL(url).hostname }), { mode: 0o600 });
    console.log(`Wrote ${relative(process.cwd(), out)} in ${result.seconds.toFixed(1)} s.`);
  }
}
