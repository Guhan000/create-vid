// The D1 PostgREST server's request parser, on requests built by the real supabase-js client.
// The parity test shares this parser between its two backends, so a parser mistake would hide
// there; these expectations are written by hand.
//   node tests/cf-migration/d1-rest-parser.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const lib = await loadScriptModule("tests/cf-migration/lib-db-entry.ts");
const { parseRestRequest, RestError } = lib.d1;

/** The request supabase-js would send, parsed. */
async function parsed(build) {
  let captured;
  let failure;
  const client = lib.createClient("https://parser.invalid", "test", {
    accessToken: async () => "test",
    global: {
      fetch: async (input, init) => {
        try {
          captured = parseRestRequest(typeof input === "string" ? input : input.url, init);
        } catch (error) {
          failure = error; // supabase-js would turn a throw here into a returned error
        }
        return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
      },
    },
  });
  await build(client);
  if (failure) throw failure;
  return captured;
}

const eq = (column, value) => ({ kind: "compare", column, op: "eq", value, negate: false });

test("select, eq, not in, order, limit", async () => {
  const req = await parsed((db) => db.from("billing_subscriptions").select("subscription_id, status")
    .eq("provider", "dodo").not("status", "in", "(cancelled,expired,failed)").order("period_end", { ascending: false }).limit(5));
  assert.equal(req.method, "GET");
  assert.equal(req.table, "billing_subscriptions");
  assert.deepEqual(req.select, ["subscription_id", "status"]);
  assert.deepEqual(req.filters, [eq("provider", "dodo"), { kind: "in", column: "status", values: ["cancelled", "expired", "failed"], negate: true }]);
  assert.deepEqual(req.order, [{ column: "period_end", ascending: false, nulls: null }]);
  assert.equal(req.limit, 5);
  assert.equal(req.single, false);
});

test("or with is null and a timestamp; in with quoted values; is / not is null", async () => {
  const at = "2026-12-20T10:00:00.000Z";
  const req = await parsed((db) => db.from("scheduled_post_targets").select("id")
    .or(`last_attempt_at.is.null,last_attempt_at.lt.${at}`).in("status", ["queued", "a,b", "c(d)"])
    .is("social_account_id", null).not("external_url", "is", null).eq("title", "a.b,c"));
  assert.deepEqual(req.filters, [
    { kind: "or", filters: [
      { kind: "is", column: "last_attempt_at", value: null, negate: false },
      { kind: "compare", column: "last_attempt_at", op: "lt", value: at, negate: false },
    ] },
    { kind: "in", column: "status", values: ["queued", "a,b", "c(d)"], negate: false },
    { kind: "is", column: "social_account_id", value: null, negate: false },
    { kind: "is", column: "external_url", value: null, negate: true },
    eq("title", "a.b,c"),
  ]);
});

test("explicit nulls order is kept; the default is left to the backend", async () => {
  const req = await parsed((db) => db.from("video_generations").select("*")
    .order("completed_at", { ascending: false, nullsFirst: false }).order("created_at"));
  assert.deepEqual(req.order, [
    { column: "completed_at", ascending: false, nulls: "last" },
    { column: "created_at", ascending: true, nulls: null },
  ]);
  assert.deepEqual(req.select, ["*"]);
});

test("head count, single, maybeSingle", async () => {
  const head = await parsed((db) => db.from("social_accounts").select("id", { count: "exact", head: true }).eq("user_id", "u"));
  assert.equal(head.method, "HEAD");
  assert.equal(head.count, true);
  assert.equal((await parsed((db) => db.from("profiles").select("id").eq("id", "u").single())).single, true);
  // maybeSingle on a read is handled by supabase-js; on a write it asks the server for one object.
  assert.equal((await parsed((db) => db.from("profiles").select("id").eq("id", "u").maybeSingle())).single, false);
  const write = await parsed((db) => db.from("scheduled_post_targets").update({ status: "queued" }).eq("id", "t").select("id").maybeSingle());
  assert.equal(write.single, true);
  assert.equal(write.method, "PATCH");
  assert.deepEqual(write.select, ["id"]);
  assert.deepEqual(write.body, { status: "queued" });
});

test("writes: minimal return, upserts, array inserts, deletes", async () => {
  const update = await parsed((db) => db.from("billing_topups").update({ status: "closed" }).eq("id", "x"));
  assert.equal(update.select, null);
  const ignore = await parsed((db) => db.from("billing_webhook_events").upsert({ provider: "dodo", event_id: "e" }, { onConflict: "provider,event_id", ignoreDuplicates: true }));
  assert.equal(ignore.method, "POST");
  assert.equal(ignore.resolution, "ignore");
  assert.deepEqual(ignore.onConflict, ["provider", "event_id"]);
  assert.equal(ignore.select, null);
  const merge = await parsed((db) => db.from("product_references").upsert({ user_id: "u", object_key: "k" }, { onConflict: "user_id,object_key" }).select("id, name").single());
  assert.equal(merge.resolution, "merge");
  assert.deepEqual(merge.select, ["id", "name"]);
  assert.equal(merge.single, true);
  const insert = await parsed((db) => db.from("social_accounts").insert([{ a: 1 }, { b: 2 }]));
  assert.equal(insert.resolution, null);
  assert.deepEqual(insert.columns, ["a", "b"]);
  assert.deepEqual(insert.body, [{ a: 1 }, { b: 2 }]);
  const del = await parsed((db) => db.from("video_generations").delete().neq("status", "running").eq("id", "x").select("id"));
  assert.equal(del.method, "DELETE");
  assert.deepEqual(del.filters, [{ kind: "compare", column: "status", op: "neq", value: "running", negate: false }, eq("id", "x")]);
});

test("rpc", async () => {
  const req = await parsed((db) => db.rpc("get_billing_access", { p_user_id: "u" }));
  assert.equal(req.method, "POST");
  assert.equal(req.rpc, "get_billing_access");
  assert.equal(req.table, null);
  assert.deepEqual(req.body, { p_user_id: "u" });
});

test(".range() (the copy tools page with it) parses to limit + offset", async () => {
  const req = await parsed((db) => db.from("profiles").select("id").order("id").range(2000, 2999));
  assert.equal(req.limit, 1000);
  assert.equal(req.offset, 2000);
});

test("anything outside the subset lib/db uses is refused, not guessed", async () => {
  const refused = async (build) => {
    await assert.rejects(parsed(build), (error) => error instanceof RestError && error.code === "PGRST100");
  };
  await refused((db) => db.from("profiles").select("id").ilike("email", "%a%"));
  await refused((db) => db.from("profiles").select("id, video_generations(id)"));
  await refused((db) => db.from("profiles").select("email:full_name"));
  await refused((db) => db.from("profiles").select("id").contains("email", ["x"]));
  await refused((db) => db.from("profiles").select("id").or("and(a.eq.1,b.eq.2)"));
});
