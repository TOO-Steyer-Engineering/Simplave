/**
 * Baut eine Schema-Baseline aus dem aktuellen Migrationsstand.
 *
 *   1. CREATE DATABASE easyerp_squash_tmp (nie die Live-DB)
 *   2. Compat + alle Dateien aus database/migrations/
 *   3. pg_dump der App-Schemas (+ storage.buckets / storage-Policies)
 *   4. Optional: zweite Temp-DB nur aus der Baseline, Schema vergleichen
 *
 * Nutzung (SSH-Tunnel zur Test-Production, Dump im Server-Container):
 *
 *   ssh -N -L 15433:127.0.0.1:5433 root@203.0.113.10
 *   DATABASE_URL='postgresql://…@127.0.0.1:15433/postgres' \
 *   SQUASH_DUMP_SSH=root@203.0.113.10 \
 *   npx tsx scripts/squash-schema-baseline.ts
 *
 * Schreibt nach tmp/schema-baseline-work/ — nicht nach database/migrations/.
 */
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { Client } from "pg";

import {
  SCHEMA_BASELINE_APP_SCHEMAS,
  type SchemaBaselineManifest,
} from "../src/lib/database/schema-baseline";
import { ensureDatabaseCompat } from "../src/lib/database/compat-bootstrap.server";
import { getLocalDatabaseMigrationInventory } from "../src/lib/database/migration-catalog";
import { installDatabaseSchema } from "../src/lib/database/schema-installer";
import { quotePgIdent, resolveDatabaseUrl, splitDatabaseUrl } from "./lib/resolve-database-url";

const execFileAsync = promisify(execFile);

const SQUASH_DB = "easyerp_squash_tmp";
const VERIFY_DB = "easyerp_squash_verify";
const BASELINE_VERSION = "20260826000000";
const BASELINE_FILENAME = `${BASELINE_VERSION}_schema_baseline.sql`;
const WORK_DIR = path.join(process.cwd(), "tmp", "schema-baseline-work");

const FORBIDDEN_DUMP_PATTERNS = [
  /^INSERT INTO auth\.users\b/im,
  /^INSERT INTO public\.tenants\b/im,
  /^INSERT INTO public\.profiles\b/im,
  /^INSERT INTO public\.hr_core_employees\b/im,
];

function urlForDatabase(databaseUrl: string, databaseName: string): string {
  const parsed = new URL(databaseUrl);
  parsed.pathname = `/${encodeURIComponent(databaseName)}`;
  return parsed.toString();
}

async function withAdminClient<T>(databaseUrl: string, fn: (client: Client) => Promise<T>): Promise<T> {
  const { maintenanceUrl } = splitDatabaseUrl(databaseUrl);
  const client = new Client({
    connectionString: maintenanceUrl,
    application_name: "easy_erp_schema_squash",
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function dropDatabaseIfExists(admin: Client, name: string): Promise<void> {
  await admin.query(
    `SELECT pg_terminate_backend(pid)
     FROM pg_stat_activity
     WHERE datname = $1 AND pid <> pg_backend_pid()`,
    [name],
  );
  await admin.query(`DROP DATABASE IF EXISTS ${quotePgIdent(name)}`);
}

async function recreateDatabase(databaseUrl: string, name: string): Promise<void> {
  if (name === "postgres" || name === "template0" || name === "template1") {
    throw new Error(`Refuse to recreate system database ${name}`);
  }
  await withAdminClient(databaseUrl, async (admin) => {
    await dropDatabaseIfExists(admin, name);
    await admin.query(`CREATE DATABASE ${quotePgIdent(name)} OWNER postgres`);
  });
}

async function dumpViaSshDocker(options: {
  sshTarget: string;
  container: string;
  databaseName: string;
  extraArgs: string[];
}): Promise<string> {
  const innerArgs = [
    "pg_dump",
    "-U",
    "postgres",
    "-d",
    options.databaseName,
    "--no-owner",
    ...options.extraArgs,
  ];
  if (innerArgs.some((part) => /[\s'\\]/.test(part))) {
    throw new Error("pg_dump-Argument enthält unsichere Zeichen.");
  }
  // Gesamtes bash -lc in einfachen Quotes, damit die SSH-Shell $POSTGRES_PASSWORD
  // nicht expandiert. bash im Container expandiert es aus der Container-Env.
  const remote = `docker exec ${options.container} bash -lc 'PGPASSWORD="$POSTGRES_PASSWORD" ${innerArgs.join(" ")}'`;
  const { stdout } = await execFileAsync("ssh", ["-o", "BatchMode=yes", options.sshTarget, remote], {
    maxBuffer: 512 * 1024 * 1024,
  });
  return stdout;
}

async function dumpAppSchemas(sshTarget: string, databaseName: string): Promise<string> {
  const extraArgs = [
    "--inserts",
    "--rows-per-insert=50",
    ...SCHEMA_BASELINE_APP_SCHEMAS.flatMap((schema) => ["--schema", schema]),
  ];
  return dumpViaSshDocker({
    sshTarget,
    container: process.env.SQUASH_DUMP_CONTAINER ?? "easyerp-postgres",
    databaseName,
    extraArgs,
  });
}

async function dumpSchemaOnlyInventory(sshTarget: string, databaseName: string): Promise<string> {
  const extraArgs = [
    "--schema-only",
    ...SCHEMA_BASELINE_APP_SCHEMAS.flatMap((schema) => ["--schema", schema]),
  ];
  return dumpViaSshDocker({
    sshTarget,
    container: process.env.SQUASH_DUMP_CONTAINER ?? "easyerp-postgres",
    databaseName,
    extraArgs,
  });
}

async function buildExtensionSql(databaseUrl: string): Promise<string> {
  const client = new Client({
    connectionString: databaseUrl,
    application_name: "easy_erp_schema_squash_ext",
  });
  await client.connect();
  try {
    const result = await client.query<{ extname: string }>(
      `SELECT extname FROM pg_extension WHERE extname <> 'plpgsql' ORDER BY extname`,
    );
    if (result.rows.length === 0) return "";
    return [
      "-- Extensions (pg_dump -n lässt CREATE EXTENSION oft weg)",
      ...result.rows.map((row) => `CREATE EXTENSION IF NOT EXISTS ${quotePgIdent(row.extname)};`),
      "",
    ].join("\n");
  } finally {
    await client.end();
  }
}

/**
 * App-eigene DB-Rollen. pg_dump -n exportiert keine Rollen (clusterweit), die
 * Baseline referenziert sie aber in Policies/Grants. Ohne diesen Vorspann bricht
 * eine Neuinstallation mit `role "mail_service" does not exist` ab. Die
 * Verify-DB fängt das nicht, weil sie im selben Cluster liegt wie die Rollen.
 */
const APP_ROLES: ReadonlyArray<{ name: string; options: string }> = [
  { name: "mail_service", options: "LOGIN" },
  { name: "n8n_automation", options: "NOLOGIN" },
];

function buildRoleSql(): string {
  return [
    "-- App-Rollen (pg_dump exportiert keine Rollen)",
    ...APP_ROLES.map(
      (role) =>
        `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role.name}') THEN CREATE ROLE ${role.name} ${role.options}; END IF; END $$;`,
    ),
    "",
  ].join("\n");
}

async function buildStorageCatalogSql(databaseUrl: string): Promise<string> {
  const client = new Client({
    connectionString: databaseUrl,
    application_name: "easy_erp_schema_squash_storage",
  });
  await client.connect();
  try {
    const buckets = await client.query<{ sql: string }>(`
      SELECT coalesce(string_agg(format(
        'INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types, avif_autodetection, owner_id) VALUES (%L, %L, %L, %s, %L, %L, %L) ON CONFLICT (id) DO NOTHING;',
        id,
        name,
        public,
        CASE WHEN file_size_limit IS NULL THEN 'NULL' ELSE file_size_limit::text END,
        allowed_mime_types,
        avif_autodetection,
        owner_id
      ), E'\n' ORDER BY id), '') AS sql
      FROM storage.buckets
    `);

    const policies = await client.query<{ sql: string }>(`
      SELECT coalesce(string_agg(format(
        'DROP POLICY IF EXISTS %I ON storage.%I;%sCREATE POLICY %I ON storage.%I AS %s FOR %s TO %s%s%s;',
        policyname,
        tablename,
        E'\n',
        policyname,
        tablename,
        CASE WHEN permissive = 'PERMISSIVE' THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END,
        cmd,
        (
          SELECT string_agg(quote_ident(role_name), ', ')
          FROM unnest(roles) AS role_name
        ),
        CASE WHEN qual IS NOT NULL THEN format(' USING (%s)', qual) ELSE '' END,
        CASE WHEN with_check IS NOT NULL THEN format(' WITH CHECK (%s)', with_check) ELSE '' END
      ), E'\n' ORDER BY tablename, policyname), '') AS sql
      FROM pg_policies
      WHERE schemaname = 'storage'
    `);

    return [
      "-- Storage-Katalog: Buckets und Policies (Schema kommt vom Image / Compat)",
      "SET search_path TO public, storage;",
      "ALTER TABLE IF EXISTS storage.objects ENABLE ROW LEVEL SECURITY;",
      "ALTER TABLE IF EXISTS storage.buckets ENABLE ROW LEVEL SECURITY;",
      buckets.rows[0]?.sql ?? "",
      policies.rows[0]?.sql ?? "",
    ]
      .filter(Boolean)
      .join("\n");
  } finally {
    await client.end();
  }
}

function buildHeader(manifest: SchemaBaselineManifest): string {
  return [
    "-- EasyERP schema baseline",
    `-- Generated: ${manifest.generatedAt}`,
    `-- Baseline version: ${manifest.baselineVersion}`,
    `-- Last squashed version: ${manifest.lastSquashedVersion}`,
    `-- Squashed files: ${manifest.squashedVersions.length}`,
    "-- Regenerieren: npx tsx scripts/squash-schema-baseline.ts",
    "-- Nicht von Hand editieren.",
    "",
  ].join("\n");
}

function makeDumpIdempotent(sql: string): string {
  return sql
    .replace(/^CREATE SCHEMA (?!IF NOT EXISTS )/gm, "CREATE SCHEMA IF NOT EXISTS ")
    .replace(/^CREATE EXTENSION (?!IF NOT EXISTS )/gm, "CREATE EXTENSION IF NOT EXISTS ");
}

function assertDumpLooksSafe(sql: string): void {
  for (const pattern of FORBIDDEN_DUMP_PATTERNS) {
    if (pattern.test(sql)) {
      throw new Error(`Baseline-Dump enthält verbotenes Muster ${pattern}: Produktivdaten?`);
    }
  }
}

async function assertThrowawayHasNoTenantData(databaseUrl: string): Promise<void> {
  const client = new Client({
    connectionString: databaseUrl,
    application_name: "easy_erp_schema_squash_safety",
  });
  await client.connect();
  try {
    const result = await client.query<{ t: string; n: string }>(`
      SELECT 'tenants' AS t, COUNT(*)::text AS n FROM public.tenants
      UNION ALL
      SELECT 'profiles', COUNT(*)::text FROM public.profiles
      UNION ALL
      SELECT 'employees', COUNT(*)::text FROM public.hr_core_employees
    `);
    const nonempty = result.rows.filter((row) => Number(row.n) > 0);
    if (nonempty.length > 0) {
      throw new Error(
        `Throwaway-DB enthält Mandantendaten: ${nonempty.map((row) => `${row.t}=${row.n}`).join(", ")}`,
      );
    }
  } finally {
    await client.end();
  }
}

async function fetchObjectInventory(databaseUrl: string): Promise<string[]> {
  const client = new Client({
    connectionString: databaseUrl,
    application_name: "easy_erp_schema_squash_inventory",
  });
  await client.connect();
  try {
    const relations = await client.query<{ key: string }>(
      `
        SELECT n.nspname || '.' || c.relname || ':' || c.relkind::text AS key
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = ANY($1::text[])
          AND c.relkind = ANY(ARRAY['r','v','m','S','p'])
          AND NOT c.relispartition
        ORDER BY 1
      `,
      [SCHEMA_BASELINE_APP_SCHEMAS],
    );
    const functions = await client.query<{ key: string }>(
      `
        SELECT n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS key
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = ANY($1::text[])
        ORDER BY 1
      `,
      [SCHEMA_BASELINE_APP_SCHEMAS],
    );
    return [...relations.rows.map((row) => row.key), ...functions.rows.map((row) => `fn:${row.key}`)];
  } finally {
    await client.end();
  }
}

function diffInventories(left: string[], right: string[]): { onlyLeft: string[]; onlyRight: string[] } {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  return {
    onlyLeft: left.filter((key) => !rightSet.has(key)),
    onlyRight: right.filter((key) => !leftSet.has(key)),
  };
}

async function applySqlFileViaPsql(databaseUrl: string, filePath: string): Promise<void> {
  const parsed = new URL(databaseUrl);
  const password = decodeURIComponent(parsed.password);
  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\//, "")) || "postgres";
  await execFileAsync(
    "psql",
    [
      "-h",
      parsed.hostname,
      "-p",
      parsed.port || "5432",
      "-U",
      decodeURIComponent(parsed.username),
      "-d",
      databaseName,
      "-v",
      "ON_ERROR_STOP=1",
      "-f",
      filePath,
    ],
    {
      maxBuffer: 64 * 1024 * 1024,
      env: {
        ...process.env,
        PGPASSWORD: password,
        PGSSLMODE: parsed.searchParams.get("sslmode") ?? "prefer",
      },
    },
  );
}

async function main(): Promise<void> {
  const skipVerify = process.argv.includes("--skip-verify");
  const keepTemp = process.argv.includes("--keep-temp");
  const reuseTemp = process.argv.includes("--reuse-temp");
  const sshTarget = process.env.SQUASH_DUMP_SSH?.trim();
  if (!sshTarget) {
    throw new Error("SQUASH_DUMP_SSH fehlt (z. B. root@203.0.113.10) — pg_dump muss im Server-Container laufen.");
  }

  const urlFile = process.env.SQUASH_DATABASE_URL_FILE?.trim();
  const liveUrl = urlFile ? (await readFile(urlFile, "utf8")).trim() : await resolveDatabaseUrl();
  if (!liveUrl) {
    throw new Error("Keine databaseUrl (DATABASE_URL, runtime-config oder SQUASH_DATABASE_URL_FILE).");
  }
  const { databaseName: liveName } = splitDatabaseUrl(liveUrl);
  if (liveName === SQUASH_DB || liveName === VERIFY_DB) {
    throw new Error("DATABASE_URL darf nicht auf die Squash-Temp-DB zeigen.");
  }

  const inventory = await getLocalDatabaseMigrationInventory();
  const incremental = inventory.filter((entry) => !entry.filename.endsWith("_schema_baseline.sql"));
  if (incremental.length === 0) {
    throw new Error("Keine Inkrement-Migrationen in database/migrations/ gefunden.");
  }
  const squashedVersions = [...new Set(incremental.map((entry) => entry.version))].sort((a, b) =>
    a.localeCompare(b),
  );
  const lastSquashedVersion = squashedVersions.at(-1);
  if (!lastSquashedVersion) {
    throw new Error("Keine Versionsnummern in den Migrationen.");
  }

  const manifest: SchemaBaselineManifest = {
    baselineVersion: BASELINE_VERSION,
    baselineFilename: BASELINE_FILENAME,
    generatedAt: new Date().toISOString(),
    lastSquashedVersion,
    squashedVersions,
  };

  console.log(`[squash] ${incremental.length} Dateien, ${squashedVersions.length} Versionen, letzte ${lastSquashedVersion}`);
  const squashUrl = urlForDatabase(liveUrl, SQUASH_DB);

  if (reuseTemp) {
    console.log(`[squash] Temp-DB ${SQUASH_DB} wiederverwenden …`);
    const probe = new Client({ connectionString: squashUrl, application_name: "easy_erp_schema_squash_probe" });
    try {
      await probe.connect();
      const applied = await probe.query<{ n: string; last: string | null }>(
        `SELECT COUNT(*)::text AS n, MAX(version) AS last FROM supabase_migrations.schema_migrations`,
      );
      console.log(`         bereits ${applied.rows[0]?.n ?? "0"} Versionen, Stand ${applied.rows[0]?.last ?? "—"}`);
    } finally {
      await probe.end().catch(() => undefined);
    }
  } else {
    console.log(`[squash] Temp-DB ${SQUASH_DB} anlegen …`);
    await recreateDatabase(liveUrl, SQUASH_DB);

    console.log("[squash] Compat …");
    const compat = await ensureDatabaseCompat(squashUrl);
    console.log(`         ${compat.notes.join(" | ")}`);

    console.log("[squash] Migrationen einspielen …");
    const installed = await installDatabaseSchema(squashUrl, {
      onProgress: (progress) => {
        if (progress.phase === "installing" && progress.currentMigrationName) {
          const n = progress.completedMigrations + 1;
          if (n === 1 || n % 50 === 0 || n === progress.totalMigrations) {
            console.log(`         ${n}/${progress.totalMigrations} ${progress.currentMigrationName}`);
          }
        }
      },
    });
    console.log(`         ${installed.queuedMigrationCount} angewendet, Stand ${installed.lastInstalledVersion ?? "—"}`);
  }

  console.log("[squash] pg_dump App-Schemas …");
  await assertThrowawayHasNoTenantData(squashUrl);
  const appDump = await dumpAppSchemas(sshTarget, SQUASH_DB);
  console.log("[squash] Extensions + Storage-Katalog …");
  const extensionSql = await buildExtensionSql(squashUrl);
  const storageSql = await buildStorageCatalogSql(squashUrl);
  const baselineSql = makeDumpIdempotent(
    `${buildHeader(manifest)}${buildRoleSql()}${extensionSql}${appDump}\n\n${storageSql}\n`,
  );
  assertDumpLooksSafe(baselineSql);

  await mkdir(WORK_DIR, { recursive: true });
  const baselinePath = path.join(WORK_DIR, BASELINE_FILENAME);
  const manifestPath = path.join(WORK_DIR, "baseline.manifest.json");
  await writeFile(baselinePath, baselineSql, "utf8");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[squash] geschrieben: ${baselinePath} (${Math.round(baselineSql.length / 1024)} KB)`);

  if (!skipVerify) {
    console.log(`[squash] Verify-DB ${VERIFY_DB} …`);
    await recreateDatabase(liveUrl, VERIFY_DB);
    const verifyUrl = urlForDatabase(liveUrl, VERIFY_DB);
    const verifyCompat = await ensureDatabaseCompat(verifyUrl);
    console.log(`         ${verifyCompat.notes.join(" | ")}`);
    console.log("[squash] Baseline per psql einspielen …");
    await applySqlFileViaPsql(verifyUrl, baselinePath);

    const fromHistory = await fetchObjectInventory(squashUrl);
    const fromBaseline = await fetchObjectInventory(verifyUrl);
    const diff = diffInventories(fromHistory, fromBaseline);
    const historyOnlyPath = path.join(WORK_DIR, "inventory-only-history.txt");
    const baselineOnlyPath = path.join(WORK_DIR, "inventory-only-baseline.txt");
    await writeFile(historyOnlyPath, `${diff.onlyLeft.join("\n")}\n`, "utf8");
    await writeFile(baselineOnlyPath, `${diff.onlyRight.join("\n")}\n`, "utf8");

    const historySchema = await dumpSchemaOnlyInventory(sshTarget, SQUASH_DB);
    const baselineSchema = await dumpSchemaOnlyInventory(sshTarget, VERIFY_DB);
    await writeFile(path.join(WORK_DIR, "schema-from-history.sql"), historySchema, "utf8");
    await writeFile(path.join(WORK_DIR, "schema-from-baseline.sql"), baselineSchema, "utf8");

    if (diff.onlyLeft.length > 0 || diff.onlyRight.length > 0) {
      throw new Error(
        `Schema-Inventar weicht ab: ${diff.onlyLeft.length} nur Historie, ${diff.onlyRight.length} nur Baseline. ` +
          `Siehe ${historyOnlyPath} und ${baselineOnlyPath}.`,
      );
    }
    console.log(`[squash] Inventar identisch (${fromHistory.length} Objekte).`);
  }

  if (!keepTemp) {
    await withAdminClient(liveUrl, async (admin) => {
      await dropDatabaseIfExists(admin, SQUASH_DB);
      await dropDatabaseIfExists(admin, VERIFY_DB);
    });
    console.log("[squash] Temp-DBs entfernt.");
  } else {
    console.log(`[squash] Temp-DBs behalten: ${SQUASH_DB}, ${VERIFY_DB}`);
  }

  console.log("[squash] Fertig.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
