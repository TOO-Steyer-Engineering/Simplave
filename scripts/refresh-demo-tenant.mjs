#!/usr/bin/env node
/**
 * Holt die Demo-Firma auf den heutigen Stand: verschiebt alle Datums- und Zeitwerte des
 * Demo-Mandanten so, dass die jüngste Rechnung auf heute fällt. Kunden, Projekte, Nummern und
 * Verknüpfungen bleiben unverändert; es wird nichts gelöscht. Danach füllt
 * scripts/seed-demo-company-full.mjs fehlende Bereiche auf.
 *
 *   SEED_TENANT_ID=<uuid> node scripts/refresh-demo-tenant.mjs
 *
 * Schutz: bricht ab, wenn der Mandant nicht DEMO_TENANT_NAME heißt (Standard „DEMOCompany“).
 * Vorher werden alle Zeilen des Mandanten als NDJSON (gzip) nach DEMO_BACKUP_DIR gesichert
 * (Standard /var/backups/simplave). DRY_RUN=1 zeigt nur, was passieren würde.
 */

import { createWriteStream, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createGzip } from "node:zlib";
import { Client } from "pg";

const TENANT_ID = (process.env.SEED_TENANT_ID || "1161648c-b110-42d9-9e3b-8736ff95ffb1").trim();
const EXPECTED_NAME = (process.env.DEMO_TENANT_NAME || "DEMOCompany").trim();
const BACKUP_DIR = process.env.DEMO_BACKUP_DIR || "/var/backups/simplave";
const DRY_RUN = process.env.DRY_RUN === "1";
/** Zwischenschritt in die ferne Zukunft, damit Eindeutigkeits-Regeln (z. B. ein Eintrag pro Tag) beim Verschieben nicht kollidieren. */
const PARK_DAYS = 36525;
const PARK_MONTHS = 1200;

const SKIP_SCHEMAS = [
  "pg_catalog",
  "information_schema",
  "pg_toast",
  "auth",
  "storage",
  "realtime",
  "graphql",
  "graphql_public",
  "extensions",
  "vault",
  "pgsodium",
  "supabase_functions",
  "supabase_migrations",
  "net",
  "cron",
];
/** Konten, Rollen und Einstellungen sind keine Vorführdaten. */
const SKIP_TABLES = new Set(["public.tenant_settings", "public.profiles", "public.user_roles"]);

function resolveDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  try {
    const cfg = JSON.parse(readFileSync(path.join(process.cwd(), "data", "runtime-config.json"), "utf8"));
    return ((cfg?.database ?? cfg?.supabase)?.databaseUrl ?? "").trim() || null;
  } catch {
    return null;
  }
}

const ident = (name) => `"${String(name).replace(/"/g, '""')}"`;
const qualified = (schema, table) => `${ident(schema)}.${ident(table)}`;

/** Tage zwischen jüngster Rechnung und heute (UTC-Datum). 0 = nichts zu tun. */
export function shiftDaysFor(latestIsoDate, today = new Date()) {
  if (!latestIsoDate) return 0;
  const latest = Date.parse(`${String(latestIsoDate).slice(0, 10)}T00:00:00Z`);
  const now = Date.parse(`${today.toISOString().slice(0, 10)}T00:00:00Z`);
  const days = Math.round((now - latest) / 86400000);
  return days > 0 ? days : 0;
}

/**
 * SET-Teil eines UPDATE. Normale Spalten wandern um `days` Tage; Monatsspalten (nur Monatserste
 * bzw. nur Monatsletzte, z. B. Budget-Perioden) um ganze `months` Monate, damit Regeln wie
 * „Periode beginnt am Monatsersten“ gültig bleiben.
 */
export function shiftAssignments(columns, days, months) {
  return columns
    .map(({ name, type, mode }) => {
      const c = ident(name);
      if (mode === "month_start") return `${c} = (${c} + interval '${months} months')::date`;
      if (mode === "month_end") {
        return `${c} = (date_trunc('month', ${c} + interval '${months} months') + interval '1 month - 1 day')::date`;
      }
      return type === "date" ? `${c} = ${c} + ${days}` : `${c} = ${c} + interval '${days} days'`;
    })
    .join(", ");
}

/** Erkennt Monatsspalten an den Werten des Mandanten. */
async function classifyDateColumns(client, t) {
  const dateCols = t.dateColumns.filter((c) => c.type === "date");
  if (!dateCols.length) return;
  const parts = dateCols.flatMap(({ name }, i) => {
    const c = ident(name);
    return [
      `count(${c}) as n${i}`,
      `count(${c}) filter (where extract(day from ${c}) = 1) as s${i}`,
      `count(${c}) filter (where ${c} = (date_trunc('month', ${c}) + interval '1 month - 1 day')::date) as e${i}`,
    ];
  });
  const { rows } = await client.query(
    `select ${parts.join(", ")} from ${qualified(t.schema, t.table)} where tenant_id = $1`,
    [TENANT_ID],
  );
  const r = rows[0] ?? {};
  dateCols.forEach((col, i) => {
    const n = Number(r[`n${i}`] ?? 0);
    if (n > 0 && Number(r[`s${i}`]) === n) col.mode = "month_start";
    else if (n > 0 && Number(r[`e${i}`]) === n) col.mode = "month_end";
  });
}

async function loadTables(client) {
  const { rows } = await client.query(
    `select c.table_schema, c.table_name, c.column_name, c.data_type
       from information_schema.columns c
       join information_schema.tables t
         on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
      where c.table_schema <> all($1::text[])
        and c.is_generated = 'NEVER'
        and exists (select 1 from information_schema.columns k
                     where k.table_schema = c.table_schema and k.table_name = c.table_name
                       and k.column_name = 'tenant_id')
      order by 1, 2, 3`,
    [SKIP_SCHEMAS],
  );
  const tables = new Map();
  for (const r of rows) {
    const key = `${r.table_schema}.${r.table_name}`;
    if (SKIP_TABLES.has(key)) continue;
    if (!tables.has(key)) tables.set(key, { schema: r.table_schema, table: r.table_name, dateColumns: [] });
    if (["date", "timestamp with time zone", "timestamp without time zone"].includes(r.data_type)) {
      tables.get(key).dateColumns.push({ name: r.column_name, type: r.data_type === "date" ? "date" : "ts" });
    }
  }
  return [...tables.values()];
}

async function backupTenant(client, tables) {
  mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  const file = path.join(BACKUP_DIR, `demo-${TENANT_ID}-${new Date().toISOString().replace(/[:.]/g, "-")}.ndjson.gz`);
  const gzip = createGzip();
  const out = createWriteStream(file, { mode: 0o600 });
  gzip.pipe(out);
  let count = 0;
  for (const t of tables) {
    const { rows } = await client.query(
      `select row_to_json(x) as row from ${qualified(t.schema, t.table)} x where tenant_id = $1`,
      [TENANT_ID],
    );
    for (const r of rows) {
      gzip.write(`${JSON.stringify({ table: `${t.schema}.${t.table}`, row: r.row })}\n`);
      count += 1;
    }
  }
  await new Promise((resolve, reject) => {
    out.on("finish", resolve);
    out.on("error", reject);
    gzip.end();
  });
  return { file, count };
}

async function main() {
  const url = resolveDatabaseUrl();
  if (!url) throw new Error("Keine DATABASE_URL (env oder data/runtime-config.json).");
  const client = new Client({ connectionString: url, application_name: "simplave_refresh_demo" });
  await client.connect();
  try {
    const { rows: tenantRows } = await client.query("select name from public.tenants where id = $1", [TENANT_ID]);
    const name = tenantRows[0]?.name;
    if (!name) throw new Error(`Mandant ${TENANT_ID} nicht gefunden – Abbruch.`);
    if (name.trim().toLowerCase() !== EXPECTED_NAME.toLowerCase()) {
      throw new Error(`Mandant heißt „${name}“, erwartet „${EXPECTED_NAME}“ – Abbruch, damit keine echten Daten verschoben werden.`);
    }

    const { rows: latestRows } = await client.query(
      `select max(invoice_date)::text as latest from finance.invoices where tenant_id = $1 and status <> 'cancelled'`,
      [TENANT_ID],
    );
    const days = shiftDaysFor(latestRows[0]?.latest);
    console.log(`Demo-Mandant „${name}“: jüngste Rechnung ${latestRows[0]?.latest ?? "–"}, verschiebe um ${days} Tage.`);
    if (days === 0) {
      console.log("Schon aktuell – nichts verschoben.");
      return;
    }

    const tables = (await loadTables(client)).filter((t) => t.dateColumns.length > 0);
    const months = Math.max(1, Math.round(days / 30.4375));
    for (const t of tables) await classifyDateColumns(client, t);
    if (DRY_RUN) {
      for (const t of tables) {
        const cols = t.dateColumns.map((c) => (c.mode ? `${c.name} (${c.mode}, ${months} Monate)` : c.name));
        console.log(`  ${t.schema}.${t.table}: ${cols.join(", ")}`);
      }
      console.log(`DRY_RUN: ${tables.length} Tabellen, nichts geändert.`);
      return;
    }

    const backup = await backupTenant(client, tables);
    console.log(`Sicherung: ${backup.count} Zeilen → ${backup.file}`);

    await client.query("begin");
    // Trigger (updated_at, Automationen, Ereignisse) sollen das Verschieben nicht als Änderung werten.
    await client.query("savepoint triggers_off");
    try {
      await client.query("set local session_replication_role = replica");
    } catch {
      await client.query("rollback to savepoint triggers_off");
      console.warn("Trigger bleiben aktiv (keine Superuser-Rechte).");
    }
    let total = 0;
    const failures = [];
    for (const t of tables) {
      const target = qualified(t.schema, t.table);
      const direct = `update ${target} set ${shiftAssignments(t.dateColumns, days, months)} where tenant_id = $1`;
      await client.query("savepoint shift_table");
      try {
        await client.query(
          `update ${target} set ${shiftAssignments(t.dateColumns, PARK_DAYS, PARK_MONTHS)} where tenant_id = $1`,
          [TENANT_ID],
        );
        const res = await client.query(
          `update ${target} set ${shiftAssignments(t.dateColumns, days - PARK_DAYS, months - PARK_MONTHS)} where tenant_id = $1`,
          [TENANT_ID],
        );
        total += res.rowCount ?? 0;
      } catch {
        // Manche Regeln vertragen den Umweg über die ferne Zukunft nicht: direkt verschieben.
        await client.query("rollback to savepoint shift_table");
        try {
          const res = await client.query(direct, [TENANT_ID]);
          total += res.rowCount ?? 0;
        } catch (err) {
          await client.query("rollback to savepoint shift_table");
          failures.push(`${t.schema}.${t.table}: ${err instanceof Error ? err.message : err}`);
        }
      }
      await client.query("release savepoint shift_table");
    }
    if (failures.length) {
      await client.query("rollback");
      throw new Error(`Nichts verschoben, ${failures.length} Tabelle(n) mit Fehler:\n  ${failures.join("\n  ")}`);
    }
    await client.query("commit");
    console.log(`Fertig: ${total} Zeilen in ${tables.length} Tabellen um ${days} Tage verschoben.`);
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
