/**
 * Vollständiger DB-Reset ohne Supabase-CLI (Ersatz für `supabase db reset`):
 *   1. Datenbank leeren (DROP + CREATE)
 *   2. Datenbank-Stack vorbereiten (auth/storage/Rollen)
 *   3. Alle Migrationen aus database/migrations/ anwenden
 *   4. database/seed.sql ausführen
 *
 *   npm run db:reset
 *   npm run dev:reset   (= db:reset + dev:bootstrap)
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { Client } from "pg";

import { ensureDatabaseCompat } from "../src/lib/database/compat-bootstrap.server";
import { installDatabaseSchema } from "../src/lib/database/schema-installer";
import {
  assertSafeDatabaseResetTarget,
  quotePgIdent,
  resolveDatabaseUrl,
  splitDatabaseUrl,
} from "./lib/resolve-database-url";

const execAsync = promisify(exec);
const SEED_PATH = path.join(process.cwd(), "database", "seed.sql");

async function reloadPostgrestIfPossible() {
  await execAsync("docker kill -s SIGUSR1 easyerp-postgrest 2>/dev/null || true").catch(
    () => undefined,
  );
}

async function dropAndRecreateViaDocker(databaseName: string): Promise<boolean> {
  const ident = quotePgIdent(databaseName);
  const terminateSql = `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = ${JSON.stringify(databaseName)} AND pid <> pg_backend_pid()`;
  const dropSql = `DROP DATABASE IF EXISTS ${ident}`;
  const createSql = `CREATE DATABASE ${ident} OWNER postgres`;
  const psql = (sql: string) =>
    execAsync(
      `docker exec easyerp-postgres bash -lc ${JSON.stringify(
        `PGPASSWORD="$POSTGRES_PASSWORD" psql -U supabase_admin -d template1 -v ON_ERROR_STOP=1 -c ${JSON.stringify(sql)}`,
      )}`,
    );

  try {
    await psql(terminateSql);
    await psql(dropSql);
    await psql(createSql);
    return true;
  } catch {
    return false;
  }
}

async function dropAndRecreateDatabase(databaseUrl: string): Promise<void> {
  const { databaseName } = splitDatabaseUrl(databaseUrl);
  if (await dropAndRecreateViaDocker(databaseName)) {
    return;
  }

  const parsed = new URL(databaseUrl);
  parsed.pathname = "/template1";
  const admin = new Client({
    connectionString: parsed.toString(),
    application_name: "easy_erp_db_reset",
  });

  await admin.connect();
  try {
    await admin.query(
      `SELECT pg_terminate_backend(pid)
       FROM pg_stat_activity
       WHERE datname = $1
         AND pid <> pg_backend_pid()
         AND NOT usesuper`,
      [databaseName],
    );
    await admin.query(`DROP DATABASE IF EXISTS ${quotePgIdent(databaseName)}`);
    await admin.query(`CREATE DATABASE ${quotePgIdent(databaseName)} OWNER postgres`);
  } finally {
    await admin.end();
  }
}

async function runSeedSql(databaseUrl: string): Promise<void> {
  let sql: string;
  try {
    sql = await readFile(SEED_PATH, "utf8");
  } catch {
    console.log("[4/5] Kein database/seed.sql — übersprungen.");
    return;
  }

  const client = new Client({
    connectionString: databaseUrl,
    application_name: "easy_erp_db_reset_seed",
  });
  await client.connect();
  try {
    await client.query(sql);
    console.log("[4/5] database/seed.sql angewendet.");
  } finally {
    await client.end();
  }
}

async function main() {
  const databaseUrl = await resolveDatabaseUrl();
  assertSafeDatabaseResetTarget(databaseUrl);
  const skipDrop = process.argv.includes("--skip-drop");

  if (skipDrop) {
    console.log("[1/5] DROP übersprungen — bestehende leere Datenbank wird verwendet.");
  } else {
    console.log("[1/5] Datenbank zurücksetzen (DROP + CREATE) …");
    await dropAndRecreateDatabase(databaseUrl);
  }

  console.log("[2/5] Datenbank-Stack vorbereiten (auth/storage/Rollen) …");
  const compat = await ensureDatabaseCompat(databaseUrl);
  console.log("      " + compat.notes.join(" | "));

  console.log("[3/5] Alle Migrationen aus database/migrations/ anwenden …");
  const result = await installDatabaseSchema(databaseUrl, {
    onProgress: (p) => {
      if (p.phase === "installing" && p.currentMigrationName) {
        console.log(`      → ${p.currentMigrationName}`);
      }
    },
  });
  console.log(
    `      Fertig: ${result.appliedMigrationCount} Migrationen, Version ${result.lastInstalledVersion ?? "—"}.`,
  );

  await runSeedSql(databaseUrl);

  console.log("[5/5] PostgREST-Schema-Cache neu laden …");
  await reloadPostgrestIfPossible();
  console.log("      Erledigt.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
