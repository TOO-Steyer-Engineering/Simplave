import { Client } from "pg";
import { loadLocalDatabaseMigrations, type LocalDatabaseMigration } from "./migration-catalog";
import {
  decideSchemaBaselineInstall,
  isSchemaBaselineFilename,
  loadBaselineManifest,
  squashedVersionsFromManifest,
} from "./schema-baseline";

export type InstallDatabaseSchemaResult = {
  appliedVersions: string[];
  latestLocalVersion: string | null;
  appliedMigrationCount: number;
  pendingMigrationCount: number;
  queuedMigrationCount: number;
  totalMigrationCount: number;
  lastInstalledVersion: string | null;
};

export type InstallDatabaseSchemaProgress = {
  phase: "connecting" | "installing" | "completed";
  message: string;
  totalMigrations: number;
  completedMigrations: number;
  currentMigrationName: string | null;
  currentMigrationVersion: string | null;
  lastAppliedVersion: string | null;
};

const SUPABASE_POOLER_REGIONS = [
  "us-east-1",
  "us-west-1",
  "us-west-2",
  "ca-central-1",
  "eu-west-1",
  "eu-west-2",
  "eu-west-3",
  "eu-central-1",
  "eu-central-2",
  "eu-north-1",
  "ap-south-1",
  "ap-southeast-1",
  "ap-southeast-2",
  "ap-northeast-1",
  "ap-northeast-2",
  "sa-east-1",
] as const;

export function normalizeDatabaseUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Die direkte Postgres-URL ist nicht gueltig.");
  }

  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error("Die direkte Datenbankverbindung muss mit postgres:// oder postgresql:// beginnen.");
  }

  if (!parsed.searchParams.has("sslmode") && parsed.hostname.includes("supabase")) {
    parsed.searchParams.set("sslmode", "require");
  }

  return parsed.toString();
}

function extractSupabaseProjectRef(databaseUrl: string) {
  try {
    const parsed = new URL(databaseUrl);
    const match = /^db\.([a-z0-9]+)\.supabase\.co$/i.exec(parsed.hostname);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

function shouldTrySupabasePoolerFallback(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: string }).code ?? "")
      : "";
  const message =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: string }).message ?? "")
      : String(error ?? "");

  return (
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    code === "ENETUNREACH" ||
    message.includes("getaddrinfo ENOTFOUND") ||
    message.includes("getaddrinfo EAI_AGAIN") ||
    message.includes("ENETUNREACH")
  );
}

export function buildDatabasePoolerFallbackUrls(databaseUrl: string) {
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    return [];
  }

  const projectRef = extractSupabaseProjectRef(databaseUrl);
  if (!projectRef) {
    return [];
  }

  const fallbackUsername = parsed.username.includes(".")
    ? parsed.username
    : `postgres.${projectRef}`;

  return SUPABASE_POOLER_REGIONS.map((region) => {
    const candidate = new URL(databaseUrl);
    candidate.hostname = `aws-0-${region}.pooler.supabase.com`;
    candidate.port = "5432";
    candidate.username = fallbackUsername;
    if (!candidate.searchParams.has("sslmode")) {
      candidate.searchParams.set("sslmode", "require");
    }
    return candidate.toString();
  });
}

function stripCommentsForEmptinessCheck(statement: string) {
  return statement
    .replace(/--.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .trim();
}

function isTransactionBoundaryStatement(statement: string) {
  const normalized = statement.trim().toLowerCase();
  return normalized === "begin" || normalized === "begin work" || normalized === "commit" || normalized === "rollback";
}

export function splitSqlStatements(sql: string) {
  const statements: string[] = [];
  let current = "";
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let lineComment = false;
  let blockCommentDepth = 0;
  let dollarTag: string | null = null;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    const next = sql[index + 1];

    if (lineComment) {
      current += char;
      if (char === "\n") {
        lineComment = false;
      }
      continue;
    }

    if (blockCommentDepth > 0) {
      current += char;
      if (char === "/" && next === "*") {
        current += next;
        blockCommentDepth += 1;
        index += 1;
        continue;
      }
      if (char === "*" && next === "/") {
        current += next;
        blockCommentDepth -= 1;
        index += 1;
      }
      continue;
    }

    if (inSingleQuote) {
      current += char;
      if (char === "'" && next === "'") {
        current += next;
        index += 1;
        continue;
      }
      if (char === "'") {
        inSingleQuote = false;
      }
      continue;
    }

    if (inDoubleQuote) {
      current += char;
      if (char === '"' && next === '"') {
        current += next;
        index += 1;
        continue;
      }
      if (char === '"') {
        inDoubleQuote = false;
      }
      continue;
    }

    if (dollarTag) {
      if (sql.startsWith(dollarTag, index)) {
        current += dollarTag;
        index += dollarTag.length - 1;
        dollarTag = null;
        continue;
      }
      current += char;
      continue;
    }

    if (char === "-" && next === "-") {
      current += `${char}${next}`;
      lineComment = true;
      index += 1;
      continue;
    }

    if (char === "/" && next === "*") {
      current += `${char}${next}`;
      blockCommentDepth = 1;
      index += 1;
      continue;
    }

    if (char === "'") {
      current += char;
      inSingleQuote = true;
      continue;
    }

    if (char === '"') {
      current += char;
      inDoubleQuote = true;
      continue;
    }

    if (char === "$") {
      const rest = sql.slice(index);
      const match = rest.match(/^\$\$|^\$[A-Za-z_][A-Za-z0-9_]*\$/);
      if (match) {
        current += match[0];
        dollarTag = match[0];
        index += match[0].length - 1;
        continue;
      }
    }

    if (char === ";") {
      const statement = current.trim();
      if (statement && stripCommentsForEmptinessCheck(statement)) {
        statements.push(statement);
      }
      current = "";
      continue;
    }

    current += char;
  }

  const trailing = current.trim();
  if (trailing && stripCommentsForEmptinessCheck(trailing)) {
    statements.push(trailing);
  }

  return statements;
}

async function ensureDatabaseMigrationTable(client: Client) {
  await client.query("create schema if not exists supabase_migrations");
  await client.query(`
    create table if not exists supabase_migrations.schema_migrations (
      version text primary key,
      name text not null,
      statements_count integer not null default 0,
      installed_at timestamptz not null default now()
    )
  `);
  // Hosted Supabase often already has schema_migrations (e.g. from `supabase db push`) with fewer
  // columns. CREATE TABLE IF NOT EXISTS then skips, so we must backfill columns the installer uses.
  await client.query(`
    alter table supabase_migrations.schema_migrations
    add column if not exists name text not null default ''
  `);
  await client.query(`
    alter table supabase_migrations.schema_migrations
    add column if not exists statements_count integer not null default 0
  `);
  await client.query(`
    alter table supabase_migrations.schema_migrations
    add column if not exists installed_at timestamptz not null default now()
  `);
}

async function getAppliedVersions(client: Client) {
  const result = await client.query<{ version: string }>(
    `
      select version
      from supabase_migrations.schema_migrations
      order by version asc
    `,
  );

  return new Set(result.rows.map((row) => row.version));
}

async function insertAppliedMigration(client: Client, migration: LocalDatabaseMigration, statementsCount: number) {
  await client.query(
    `
      insert into supabase_migrations.schema_migrations (version, name, statements_count, installed_at)
      values ($1, $2, $3, now())
      on conflict (version) do update
      set name = excluded.name,
          statements_count = excluded.statements_count,
          installed_at = excluded.installed_at
    `,
    [migration.version, migration.name, statementsCount],
  );
}

function buildMigrationErrorMessage(migration: LocalDatabaseMigration, error: unknown) {
  const details =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: string }).message ?? "")
      : String(error);

  return `Migration ${migration.filename} fehlgeschlagen: ${details}`;
}

/** Verhindert parallele Schema-Installer (z. B. Auto-Install + manueller Retry). */
const SCHEMA_MIGRATION_ADVISORY_LOCK = 0xea570001;

function isDeadlockError(error: unknown) {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code?: string }).code ?? "");
    if (code === "40P01") return true;
  }

  const message =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: string }).message ?? "")
      : String(error ?? "");

  return message.toLowerCase().includes("deadlock detected");
}

async function applyMigrationOnce(client: Client, migration: LocalDatabaseMigration) {
  const statements = splitSqlStatements(migration.sql);
  const usesOwnTransaction = statements.some(isTransactionBoundaryStatement);

  try {
    if (!usesOwnTransaction) {
      await client.query("begin");
    }

    for (const statement of statements) {
      await client.query(statement);
    }

    await insertAppliedMigration(client, migration, statements.length);

    if (!usesOwnTransaction) {
      await client.query("commit");
    }
  } catch (error) {
    if (!usesOwnTransaction) {
      try {
        await client.query("rollback");
      } catch {
        // Ignore rollback errors and surface the migration error instead.
      }
    }

    throw error;
  }
}

async function applyMigration(client: Client, migration: LocalDatabaseMigration) {
  const maxAttempts = 4;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await applyMigrationOnce(client, migration);
      return;
    } catch (error) {
      if (!isDeadlockError(error) || attempt === maxAttempts) {
        throw new Error(buildMigrationErrorMessage(migration, error));
      }

      await new Promise((resolve) => {
        setTimeout(resolve, 300 * attempt);
      });
    }
  }
}

function stripSslModeFromUrl(url: string) {
  try {
    const parsed = new URL(url);
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("ssl");
    return parsed.toString();
  } catch {
    return url;
  }
}

export async function installDatabaseSchema(
  databaseUrl: string,
  options?: {
    onProgress?: (progress: InstallDatabaseSchemaProgress) => void | Promise<void>;
    allowSelfSignedTls?: boolean;
  },
): Promise<InstallDatabaseSchemaResult> {
  const allowSelfSignedTls = options?.allowSelfSignedTls ?? false;
  let normalizedDatabaseUrl = normalizeDatabaseUrl(databaseUrl);
  if (allowSelfSignedTls) {
    normalizedDatabaseUrl = stripSslModeFromUrl(normalizedDatabaseUrl);
  }
  const migrations = await loadLocalDatabaseMigrations();
  const latestLocalVersion = migrations.at(-1)?.version ?? null;
  const onProgress = options?.onProgress;

  await onProgress?.({
    phase: "connecting",
    message: "Verbinde mit der Datenbank …",
    totalMigrations: 0,
    completedMigrations: 0,
    currentMigrationName: null,
    currentMigrationVersion: null,
    lastAppliedVersion: null,
  });

  const sslConfig = allowSelfSignedTls
    ? { rejectUnauthorized: false }
    : undefined;
  let client = new Client({
    connectionString: normalizedDatabaseUrl,
    application_name: "easy_erp_runtime_setup",
    ...(allowSelfSignedTls ? { ssl: sslConfig } : {}),
  });

  try {
    await client.connect();
  } catch (error) {
    await client.end().catch(() => undefined);

    if (!shouldTrySupabasePoolerFallback(error)) {
      throw error;
    }

    const poolerFallbacks = buildDatabasePoolerFallbackUrls(normalizedDatabaseUrl);
    let lastFallbackError = error;
    let connected = false;

    for (const fallbackUrl of poolerFallbacks) {
      const fallbackTarget = new URL(fallbackUrl);
      await onProgress?.({
        phase: "connecting",
        message: `Direkte DB nicht erreichbar, pruefe Session Pooler (${fallbackTarget.hostname}) …`,
        totalMigrations: 0,
        completedMigrations: 0,
        currentMigrationName: null,
        currentMigrationVersion: null,
        lastAppliedVersion: null,
      });

      client = new Client({
        connectionString: fallbackUrl,
        application_name: "easy_erp_runtime_setup",
        ...(sslConfig && { ssl: sslConfig }),
      });

      try {
        await client.connect();
        connected = true;
        break;
      } catch (fallbackError) {
        lastFallbackError = fallbackError;
        await client.end().catch(() => undefined);
      }
    }

    if (!connected) {
      throw lastFallbackError;
    }
  }

  let migrationLockHeld = false;

  try {
    await client.query("SELECT pg_advisory_lock($1)", [SCHEMA_MIGRATION_ADVISORY_LOCK]);
    migrationLockHeld = true;

    await ensureDatabaseMigrationTable(client);
    const appliedVersions = await getAppliedVersions(client);
    const squashedVersions = squashedVersionsFromManifest(await loadBaselineManifest());
    const pending = migrations.filter((migration) => !appliedVersions.has(migration.version));
    const queuedMigrationCount = pending.length;

    if (queuedMigrationCount === 0) {
      await onProgress?.({
        phase: "completed",
        message: "Schema ist bereits aktuell.",
        totalMigrations: 0,
        completedMigrations: 0,
        currentMigrationName: null,
        currentMigrationVersion: null,
        lastAppliedVersion: [...appliedVersions].sort((left, right) => left.localeCompare(right)).at(-1) ?? null,
      });
    }

    let completedMigrations = 0;
    let lastAppliedVersion: string | null = [...appliedVersions]
      .sort((left, right) => left.localeCompare(right))
      .at(-1) ?? null;

    for (const migration of pending) {
      await onProgress?.({
        phase: "installing",
        message: `Initialisiere Datenbank: Migration ${completedMigrations + 1} von ${queuedMigrationCount}`,
        totalMigrations: queuedMigrationCount,
        completedMigrations,
        currentMigrationName: migration.filename,
        currentMigrationVersion: migration.version,
        lastAppliedVersion,
      });

      if (isSchemaBaselineFilename(migration.filename)) {
        const decision = decideSchemaBaselineInstall({
          filename: migration.filename,
          appliedVersions,
          squashedVersions,
        });
        if (decision.action === "reject") {
          throw new Error(decision.message);
        }
        if (decision.action === "skip_record") {
          await insertAppliedMigration(client, migration, 0);
          appliedVersions.add(migration.version);
          completedMigrations += 1;
          lastAppliedVersion = migration.version;
          await onProgress?.({
            phase: completedMigrations === queuedMigrationCount ? "completed" : "installing",
            message:
              completedMigrations === queuedMigrationCount
                ? `Schema erfolgreich installiert. ${completedMigrations} Migrationen abgeschlossen.`
                : `Baseline übersprungen (bestehende Historie). ${completedMigrations} von ${queuedMigrationCount}.`,
            totalMigrations: queuedMigrationCount,
            completedMigrations,
            currentMigrationName: completedMigrations === queuedMigrationCount ? null : migration.filename,
            currentMigrationVersion:
              completedMigrations === queuedMigrationCount ? null : migration.version,
            lastAppliedVersion,
          });
          continue;
        }
      }

      await applyMigration(client, migration);
      appliedVersions.add(migration.version);
      completedMigrations += 1;
      lastAppliedVersion = migration.version;

      await onProgress?.({
        phase: completedMigrations === queuedMigrationCount ? "completed" : "installing",
        message:
          completedMigrations === queuedMigrationCount
            ? `Schema erfolgreich installiert. ${completedMigrations} Migrationen abgeschlossen.`
            : `Migration ${completedMigrations} von ${queuedMigrationCount} abgeschlossen.`,
        totalMigrations: queuedMigrationCount,
        completedMigrations,
        currentMigrationName: completedMigrations === queuedMigrationCount ? null : migration.filename,
        currentMigrationVersion: completedMigrations === queuedMigrationCount ? null : migration.version,
        lastAppliedVersion,
      });
    }

    return {
      appliedVersions: pending.map((migration) => migration.version),
      latestLocalVersion,
      appliedMigrationCount: appliedVersions.size,
      pendingMigrationCount: 0,
      queuedMigrationCount,
      totalMigrationCount: migrations.length,
      lastInstalledVersion: [...appliedVersions].sort((left, right) => left.localeCompare(right)).at(-1) ?? null,
    };
  } finally {
    if (migrationLockHeld) {
      await client
        .query("SELECT pg_advisory_unlock($1)", [SCHEMA_MIGRATION_ADVISORY_LOCK])
        .catch(() => undefined);
    }
    await client.end();
  }
}
