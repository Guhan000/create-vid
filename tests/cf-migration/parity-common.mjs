// Shared by the parity tests: the two local databases behind one seeding interface, and the
// normalisation that makes their results comparable (times → minutes from the scenario start,
// ids → stable labels). Offline: PGlite and a local D1 only.
export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIME_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/;

/** A fixed uuid, labelled by name in the comparison. */
export const fixedId = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/**
 * reset / users / seed / set / snapshot for Postgres (PGlite, the Supabase migrations) and D1.
 * `labelOf` names fixed ids (used for the users' e-mail addresses).
 */
export function makeBaseEngines({ lib, pg, d1, tables, labelOf }) {
  const postgres = {
    name: "postgres",
    async reset() {
      await pg.exec(`truncate auth.users, ${tables.map((t) => `public.${t}`).join(", ")} cascade`);
    },
    async users(...ids) {
      for (const u of ids) await pg.query("insert into auth.users (id, email) values ($1, $2)", [u, `${labelOf.get(u)}@example.com`]);
    },
    async seed(table, rows) {
      for (const row of rows) {
        const cols = Object.keys(row).join(", ");
        await pg.query(`insert into public.${table} (${cols}) select ${cols} from jsonb_populate_record(null::public.${table}, $1::jsonb)`,
          [JSON.stringify(row)]);
      }
    },
    async set(table, where, patch) {
      const set = Object.keys(patch).map((c) => `${c} = p.${c}`).join(", ");
      const cond = Object.keys(where).map((c) => `x.${c} = w.${c}`).join(" and ");
      await pg.query(`update public.${table} as x set ${set} from jsonb_populate_record(null::public.${table}, $1::jsonb) p,
        jsonb_populate_record(null::public.${table}, $2::jsonb) w where ${cond}`, [JSON.stringify(patch), JSON.stringify(where)]);
    },
    async snapshot() {
      const out = {};
      for (const t of tables) out[t] = (await pg.query(`select * from public.${t}`)).rows;
      return out;
    },
  };
  const cloudflare = {
    name: "d1",
    reset: () => d1.reset(),
    async users(...ids) {
      for (const u of ids) {
        await d1.db.batch([
          d1.db.prepare('INSERT INTO "user" (id) VALUES (?)').bind(u),
          d1.db.prepare("INSERT INTO profiles (id, email) VALUES (?, ?)").bind(u, `${labelOf.get(u)}@example.com`),
        ]);
      }
    },
    async seed(table, rows) {
      for (const row of rows) {
        const cols = Object.keys(row);
        await d1.db.prepare(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
          .bind(...cols.map((c) => lib.encodeColumn(table, c, row[c]))).run();
      }
    },
    async set(table, where, patch) {
      const sets = Object.keys(patch);
      const keys = Object.keys(where);
      await d1.db.prepare(`UPDATE ${table} SET ${sets.map((c) => `${c} = ?`).join(", ")} WHERE ${keys.map((c) => `${c} = ?`).join(" AND ")}`)
        .bind(...sets.map((c) => lib.encodeColumn(table, c, patch[c])), ...keys.map((c) => lib.encodeColumn(table, c, where[c]))).run();
    },
    async snapshot() {
      const out = {};
      for (const t of tables) out[t] = ((await d1.db.prepare(`SELECT * FROM ${t}`).all()).results ?? []).map((r) => lib.decodeRow(t, r));
      return out;
    },
  };
  return { postgres, cloudflare };
}

export function canonical(value, t0, kind) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return `t${Math.round((value.getTime() - t0) / MIN)}m`;
  if (kind === "time" || (typeof value === "string" && TIME_RE.test(value) && !Number.isNaN(Date.parse(value)))) {
    return `t${Math.round((Date.parse(value) - t0) / MIN)}m`;
  }
  if (kind === "real" || typeof value === "bigint") return Number(value);
  if (Array.isArray(value)) return value.map((v) => canonical(v, t0));
  if (typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, canonical(value[k], t0)]));
  }
  if (typeof value === "string" && UUID_RE.test(value)) return value.toLowerCase();
  return value;
}

export function replaceIds(value, labels, mask = false) {
  if (typeof value === "string" && UUID_RE.test(value)) return labels.get(value) ?? (mask ? "#" : "unlabelled-id");
  if (Array.isArray(value)) return value.map((v) => replaceIds(v, labels, mask));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceIds(v, labels, mask)]));
  }
  return value;
}

/** Tables and steps with times relative to t0 and every id replaced by a label stable across engines. */
export function normalise(snapshot, steps, t0, { tables, kinds, labelOf }) {
  const canon = {};
  for (const t of tables) {
    canon[t] = snapshot[t].map((row) => Object.fromEntries(Object.keys(row).sort().map((k) => [k, canonical(row[k], t0, kinds[t][k])])));
  }
  const labels = new Map(labelOf);
  for (const t of tables) {
    const rows = [...canon[t]].sort((x, y) => JSON.stringify(replaceIds(x, labels, true)).localeCompare(JSON.stringify(replaceIds(y, labels, true))));
    let n = 0;
    for (const row of rows) {
      const key = row.id ?? row.request_id;
      if (typeof key === "string" && UUID_RE.test(key) && !labels.has(key)) labels.set(key, `${t}#${(n += 1)}`);
    }
  }
  const out = {};
  for (const t of tables) {
    out[t] = canon[t].map((row) => replaceIds(row, labels)).sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y)));
  }
  return { tables: out, steps: steps.map((s) => replaceIds(canonical(s, t0), labels)) };
}
