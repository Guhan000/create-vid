// The Supabase side of the lib/db parity test: the same supabase-js requests, answered by PGlite
// with the Supabase migrations, roles, grants and row-level security (role authenticated + the
// user's id for a user client, service_role otherwise). SQL is built the way PostgREST builds it:
// json_populate_record for bodies, json_agg for results, json_to_record for function arguments.
// Test only; offline.
const q = (name) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`bad identifier ${name}`);
  return `"${name}"`;
};
const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };

/** Postgres error code → PostgREST HTTP status. */
function statusOf(code) {
  if (code === "42501") return 403;
  if (code === "23505" || code === "23503" || code === "40001") return 409;
  if (code === "PGRST116") return 406;
  if (code === "PGRST202" || code === "PGRST205" || code === "42P01" || code === "42883") return 404;
  return 400;
}

export function createPgRestFetch(pg, lib, { userId = null } = {}) {
  const { RestError, PRIMARY_KEYS } = lib;
  const singleError = (n) => new RestError(406, "PGRST116", "Cannot coerce the result to a single JSON object", `The result contains ${n} rows`);

  function filterSql(f, params) {
    if (f.kind === "or") return f.filters.length ? `(${f.filters.map((x) => filterSql(x, params)).join(" or ")})` : "true";
    const col = `t.${q(f.column)}`;
    let sql;
    if (f.kind === "compare") {
      params.push(f.value);
      sql = `${col} ${OPS[f.op]} $${params.length}`;
    } else if (f.kind === "in") {
      sql = f.values.length ? `${col} in (${f.values.map((v) => { params.push(v); return `$${params.length}`; }).join(", ")})` : "false";
    } else {
      sql = `${col} is ${f.value === null ? "null" : f.value ? "true" : "false"}`;
    }
    return f.negate ? `not (${sql})` : sql;
  }
  const whereSql = (filters, params) => (filters.length ? ` where ${filters.map((f) => filterSql(f, params)).join(" and ")}` : "");
  const columnsSql = (select) => (select.length === 1 && select[0] === "*" ? "t.*" : select.map((c) => `t.${q(c)}`).join(", "));
  const aggregate = (inner) => `select coalesce(json_agg(_r), '[]'::json) as rows from (${inner}) _r`;

  async function read(tx, req) {
    const params = [];
    const where = whereSql(req.filters, params);
    let count;
    if (req.count) count = (await tx.query(`select count(*)::int as n from public.${q(req.table)} t${where}`, params)).rows[0].n;
    if (req.method === "HEAD") return { status: 200, count };
    const order = req.order.length
      ? ` order by ${req.order.map((o) => `t.${q(o.column)} ${o.ascending ? "asc" : "desc"}${o.nulls ? ` nulls ${o.nulls}` : ""}`).join(", ")}` : "";
    const limit = (req.limit !== null ? ` limit ${req.limit}` : "") + (req.offset != null ? ` offset ${req.offset}` : "");
    const { rows: [r] } = await tx.query(aggregate(`select ${columnsSql(req.select)} from public.${q(req.table)} t${where}${order}${limit}`), params);
    if (req.single && r.rows.length !== 1) throw singleError(r.rows.length);
    return { status: 200, rows: r.rows, count };
  }

  async function insert(tx, req) {
    const input = Array.isArray(req.body) ? req.body : [req.body];
    const rows = input.map((row) => {
      if (!req.columns) return row;
      const out = {};
      for (const c of req.columns) if (c in row) out[c] = row[c]; else if (!req.missingDefault) out[c] = null;
      return out;
    });
    if (req.single && rows.length > 1) throw singleError(rows.length);
    const conflict = (req.onConflict ?? (req.resolution ? PRIMARY_KEYS[req.table] : [])).map(q).join(", ");
    const returned = [];
    for (const row of rows) {
      const cols = Object.keys(row).map(q);
      let sql = `insert into public.${q(req.table)} as t (${cols.join(", ")})
        select ${cols.map((c) => `_p.${c}`).join(", ")} from json_populate_record(null::public.${q(req.table)}, $1::json) _p`;
      if (req.resolution === "ignore") sql += ` on conflict (${conflict}) do nothing`;
      if (req.resolution === "merge") sql += ` on conflict (${conflict}) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(", ")}`;
      const { rows: [r] } = await tx.query(`with _w as (${sql} returning t.*) ${aggregate(`select ${columnsSql(req.select ?? ["*"])} from _w t`)}`,
        [JSON.stringify(row)]);
      returned.push(...r.rows);
    }
    if (req.single && returned.length !== 1) throw singleError(returned.length);
    return { status: 201, rows: req.select ? returned : undefined };
  }

  async function update(tx, req) {
    const params = [JSON.stringify(req.body)];
    const where = whereSql(req.filters, params);
    const cols = Object.keys(req.body).map(q);
    if (cols.length === 0) return { status: req.select ? 200 : 204, rows: req.select ? [] : undefined };
    const sql = `update public.${q(req.table)} as t set ${cols.map((c) => `${c} = _p.${c}`).join(", ")}
      from json_populate_record(null::public.${q(req.table)}, $1::json) _p${where}`;
    const { rows: [r] } = await tx.query(`with _w as (${sql} returning t.*) ${aggregate(`select ${columnsSql(req.select ?? ["*"])} from _w t`)}`, params);
    if (req.single && r.rows.length !== 1) throw singleError(r.rows.length);
    return { status: req.select ? 200 : 204, rows: req.select ? r.rows : undefined };
  }

  async function remove(tx, req) {
    const params = [];
    const where = whereSql(req.filters, params);
    const { rows: [r] } = await tx.query(
      `with _w as (delete from public.${q(req.table)} as t${where} returning t.*) ${aggregate(`select ${columnsSql(req.select ?? ["*"])} from _w t`)}`, params);
    if (req.single && r.rows.length !== 1) throw singleError(r.rows.length);
    return { status: req.select ? 200 : 204, rows: req.select ? r.rows : undefined };
  }

  async function rpc(tx, name, body = {}) {
    const { rows: [fn] } = await tx.query(`select p.proretset as is_set, p.prorettype = 'void'::regtype as is_void,
      (select coalesce(json_agg(json_build_object('name', a.name, 'type', format_type(a.type, null)) order by a.ord), '[]'::json)
         from unnest(coalesce(p.proallargtypes, p.proargtypes::oid[]), p.proargnames,
                     coalesce(p.proargmodes, array_fill('i'::"char", array[p.pronargs])))
              with ordinality as a(type, name, mode, ord) where a.mode in ('i', 'b', 'v')) as args
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`, [name]);
    // PostgREST picks the function by name and argument names before calling it.
    const signature = lib.RPC_ARGS[name];
    const keys = Object.keys(body);
    if (!fn || keys.some((k) => !fn.args.some((a) => a.name === k)) || signature.required.some((k) => !keys.includes(k))) {
      throw new RestError(404, "PGRST202", lib.functionNotFound(name, keys));
    }
    const given = fn.args.filter((a) => a.name in body);
    const from = given.length ? `json_to_record($1::json) as _a(${given.map((a) => `${q(a.name)} ${a.type}`).join(", ")})` : "(select 1) _a";
    const call = `public.${q(name)}(${given.map((a) => `${q(a.name)} => _a.${q(a.name)}`).join(", ")})`;
    const params = given.length ? [JSON.stringify(body)] : [];
    if (fn.is_void) {
      await tx.query(`select ${call} from ${from}`, params);
      return { status: 204 };
    }
    if (fn.is_set) {
      const { rows: [r] } = await tx.query(`select coalesce(json_agg(_r), '[]'::json) as v from ${from}, lateral ${call} _r`, params);
      return { status: 200, value: r.v };
    }
    const { rows: [r] } = await tx.query(`select to_json(${call}) as v from ${from}`, params);
    return { status: 200, value: r.v };
  }

  /** PostgREST refuses a body column the table does not have. */
  function checkBody(req) {
    const rows = Array.isArray(req.body) ? req.body : [req.body];
    for (const row of rows) for (const c of Object.keys(row ?? {})) {
      if (!(c in lib.COLUMN_KINDS[req.table])) {
        throw new RestError(400, "PGRST204", `Could not find the '${c}' column of '${req.table}' in the schema cache`);
      }
    }
  }

  async function handle(req) {
    if (req.table && (req.method === "POST" || req.method === "PATCH")) checkBody(req);
    return pg.transaction(async (tx) => {
      await tx.query(`set local role ${userId ? "authenticated" : "service_role"}`);
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
      if (req.rpc) return rpc(tx, req.rpc, req.body);
      if (req.method === "GET" || req.method === "HEAD") return read(tx, req);
      if (req.method === "POST") return insert(tx, req);
      if (req.method === "PATCH") return update(tx, req);
      return remove(tx, req);
    });
  }

  function toError(error) {
    if (error instanceof RestError) return error;
    const code = error?.code ?? "XX000";
    return new RestError(statusOf(code), code, String(error?.message ?? error), error?.detail ?? null, error?.hint ?? null);
  }

  return lib.createRestFetch(handle, toError);
}
