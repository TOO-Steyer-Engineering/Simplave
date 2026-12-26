/**
 * Shared idempotent SQL helpers for seed scripts.
 */

export function createSeedSqlHelpers(client) {
  const counters = {};
  const columnCache = new Map();

  function bump(key) {
    counters[key] = (counters[key] || 0) + 1;
  }

  function ident(name) {
    return '"' + String(name).replace(/"/g, '""') + '"';
  }

  function qualified(schema, table) {
    return `${ident(schema)}.${ident(table)}`;
  }

  async function getColumns(schema, table) {
    const key = `${schema}.${table}`;
    if (columnCache.has(key)) return columnCache.get(key);
    const { rows } = await client.query(
      `select column_name from information_schema.columns where table_schema = $1 and table_name = $2`,
      [schema, table],
    );
    const set = new Set(rows.map((r) => r.column_name));
    columnCache.set(key, set);
    return set;
  }

  async function ensureRow(schema, table, match, extra = {}, idColumn = "id") {
    const matchKeys = Object.keys(match);
    const where = matchKeys.map((k, i) => `${ident(k)} = $${i + 1}`).join(" and ");
    const sel = await client.query(
      `select ${ident(idColumn)} as id from ${qualified(schema, table)} where ${where} limit 1`,
      matchKeys.map((k) => match[k]),
    );
    if (sel.rows[0]) return sel.rows[0].id;

    const cols = await getColumns(schema, table);
    const row = { ...match, ...extra };
    const useKeys = Object.keys(row).filter((k) => cols.has(k));
    const colSql = useKeys.map(ident).join(", ");
    const placeholders = useKeys.map((_, i) => `$${i + 1}`).join(", ");
    const params = useKeys.map((k) => row[k]);
    const ins = await client.query(
      `insert into ${qualified(schema, table)} (${colSql}) values (${placeholders}) returning ${ident(idColumn)} as id`,
      params,
    );
    bump(`${schema}.${table}`);
    return ins.rows[0].id;
  }

  async function ensureRowFresh(schema, table, match, extra = {}, idColumn = "id") {
    const id = await ensureRow(schema, table, match, extra, idColumn);
    const cols = await getColumns(schema, table);
    const updates = Object.entries(extra).filter(([k]) => cols.has(k));
    if (updates.length === 0) return id;

    const matchKeys = Object.keys(match);
    const setSql = updates.map(([k], i) => `${ident(k)} = $${i + 1}`).join(", ");
    const whereSql = matchKeys.map((k, i) => `${ident(k)} = $${updates.length + i + 1}`).join(" and ");
    await client.query(
      `update ${qualified(schema, table)} set ${setSql} where ${whereSql}`,
      [...updates.map(([, v]) => v), ...matchKeys.map((k) => match[k])],
    );
    return id;
  }

  return { bump, ensureRow, ensureRowFresh, counters };
}

export const NOW = new Date();

export function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

export function isoTs(d) {
  return d.toISOString();
}

export function addDays(n, base = NOW) {
  const d = new Date(base);
  d.setDate(d.getDate() + n);
  return d;
}
