/**
 * Hilfsschritte für den lokalen Schnellstart mit `docker compose up`
 * (siehe docker-compose.yml und docs/quickstart.md). Läuft im App-Image mit tsx.
 *
 *   prepare  – erzeugt beim ersten Start lokale Zufalls-Geheimnisse (DB-Passwort,
 *              JWT-Secret, Anon-/Service-Key) und die Konfigurationsdateien für
 *              PostgREST, GoTrue und Storage im Volume /secrets.
 *   roles    – setzt das Passwort der Storage-Rolle (supabase/postgres legt sie
 *              ohne bekanntes Passwort an), wie es der Einrichtungsassistent tut.
 *   migrate  – wartet auf GoTrue und Storage, spielt database/migrations/ ein,
 *              schreibt data/runtime-config.json und lädt den PostgREST-Cache neu.
 *
 * Alle Schritte sind idempotent: ein zweites `docker compose up` behält die
 * Geheimnisse und spielt nur neue Migrationen ein.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { Client } from "pg";

import { ensureDatabaseCompat } from "../../src/lib/database/compat-bootstrap.server";
import {
  getRuntimeSelfHostedStackConfig,
  saveDatabaseRuntimeSettings,
  setRuntimeDatabaseProvider,
  setRuntimeSelfHostedDockerConfig,
  setRuntimeSelfHostedStackConfig,
} from "../../src/lib/database/runtime.server";
import { installDatabaseSchema } from "../../src/lib/database/schema-installer";
import { DEFAULT_DATABASE_STACK_OPTIONS } from "../../src/lib/runtime/docker.server";
import {
  buildAnonAccessToken,
  buildServiceRoleAccessToken,
  generateJwtSecret,
} from "../../src/lib/runtime/jwt.server";
import { POSTGREST_DB_SCHEMAS } from "../../src/lib/runtime/postgrest-db-schemas";

const SECRETS_DIR = process.env.QUICKSTART_SECRETS_DIR ?? "/secrets";
const APP_URL = (process.env.EASYERP_APP_URL ?? "http://localhost:3000").replace(/\/+$/u, "");
const DB_HOST = "127.0.0.1";
const DB_PORT = 5432;
const DB_NAME = "postgres";

const PORTS = {
  postgrest: DEFAULT_DATABASE_STACK_OPTIONS.postgrestPort,
  gotrue: DEFAULT_DATABASE_STACK_OPTIONS.gotruePort,
  storage: DEFAULT_DATABASE_STACK_OPTIONS.storagePort,
};

type Secrets = { dbPassword: string; jwtSecret: string };

function log(message: string) {
  console.log(`[quickstart] ${message}`);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readSecret(name: string): Promise<string | null> {
  const file = path.join(SECRETS_DIR, name);
  if (!existsSync(file)) return null;
  const value = (await readFile(file, "utf8")).trim();
  return value.length > 0 ? value : null;
}

// Lesbar für alle Dienste im Stack: PostgREST und GoTrue laufen nicht als root.
// Das Volume ist nur lokal und hängt nur in den Quickstart-Containern.
async function writeSecretFile(name: string, content: string) {
  await writeFile(path.join(SECRETS_DIR, name), content, { mode: 0o644 });
}

async function loadSecrets(): Promise<Secrets> {
  const dbPassword = await readSecret("db_password");
  const jwtSecret = await readSecret("jwt_secret");
  if (!dbPassword || !jwtSecret) {
    throw new Error("Geheimnisse fehlen. Läuft der prepare-Schritt nicht?");
  }
  return { dbPassword, jwtSecret };
}

function databaseUrl(user: string, password: string, extra = "") {
  return (
    `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}` +
    `@${DB_HOST}:${DB_PORT}/${DB_NAME}${extra}`
  );
}

/** Shell-sicher für `export NAME='wert'` in einer Datei, die per `.` gelesen wird. */
function shellExport(name: string, value: string) {
  return `export ${name}='${value.replace(/'/gu, `'\\''`)}'\n`;
}

async function prepare() {
  await mkdir(SECRETS_DIR, { recursive: true });
  let dbPassword = await readSecret("db_password");
  let jwtSecret = await readSecret("jwt_secret");
  if (!dbPassword) {
    dbPassword = randomBytes(24).toString("base64url");
    await writeSecretFile("db_password", `${dbPassword}\n`);
    log("Datenbank-Passwort erzeugt.");
  }
  if (!jwtSecret) {
    jwtSecret = generateJwtSecret();
    await writeSecretFile("jwt_secret", `${jwtSecret}\n`);
    log("JWT-Secret erzeugt.");
  }
  const anonKey = buildAnonAccessToken(jwtSecret);
  const serviceKey = buildServiceRoleAccessToken(jwtSecret);
  const appDbUrl = databaseUrl("postgres", dbPassword);

  // PostgREST hat keine Shell im Image: Konfiguration als Datei.
  await writeSecretFile(
    "postgrest.conf",
    [
      `db-uri = "${appDbUrl}"`,
      `db-schemas = "${POSTGREST_DB_SCHEMAS}"`,
      `db-anon-role = "anon"`,
      `jwt-secret = "${jwtSecret}"`,
      `db-use-legacy-gucs = false`,
      `server-host = "127.0.0.1"`,
      `server-port = ${PORTS.postgrest}`,
      "",
    ].join("\n"),
  );

  // GoTrue: wie launchDockerGoTrueContainer, search_path=auth erzwingen.
  await writeSecretFile(
    "gotrue.env",
    shellExport("DATABASE_URL", databaseUrl("postgres", dbPassword, `?options=${encodeURIComponent("-c search_path=auth,public")}`)) +
      shellExport("GOTRUE_JWT_SECRET", jwtSecret),
  );

  await writeSecretFile(
    "storage.env",
    shellExport("DATABASE_URL", databaseUrl("supabase_storage_admin", dbPassword)) +
      shellExport("AUTH_JWT_SECRET", jwtSecret) +
      shellExport("ANON_KEY", anonKey) +
      shellExport("SERVICE_KEY", serviceKey),
  );
  log("Konfiguration für PostgREST, GoTrue und Storage geschrieben.");
}

async function withClient<T>(url: string, task: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return await task(client);
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function roles() {
  const { dbPassword } = await loadSecrets();
  // Wie syncSelfHostedStorageAdminPassword: als supabase_admin mit dem DB-Passwort.
  await withClient(databaseUrl("supabase_admin", dbPassword), async (client) => {
    const escaped = dbPassword.replace(/'/gu, "''");
    await client.query(`ALTER ROLE supabase_storage_admin WITH LOGIN PASSWORD '${escaped}'`);
  });
  log("Passwort der Storage-Rolle gesetzt.");
}

async function waitForHttp(label: string, url: string, timeoutMs = 180_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.status < 500) return;
    } catch {
      // Dienst startet noch.
    }
    await sleep(2000);
  }
  throw new Error(`${label} ist nach ${Math.round(timeoutMs / 1000)} s nicht erreichbar (${url}).`);
}

async function migrate() {
  const { dbPassword, jwtSecret } = await loadSecrets();
  const appDbUrl = databaseUrl("postgres", dbPassword);

  // GoTrue und Storage legen ihre Schemas (auth.*, storage.*) beim Start selbst an;
  // die App-Migrationen bauen darauf auf.
  await waitForHttp("GoTrue", `http://127.0.0.1:${PORTS.gotrue}/health`);
  await waitForHttp("Storage", `http://127.0.0.1:${PORTS.storage}/status`);

  const stack = (await getRuntimeSelfHostedStackConfig()) ?? {};
  await setRuntimeDatabaseProvider("self_hosted");
  // Ohne containerName gilt die Self-Hosted-Datenbank als nicht eingerichtet.
  // Der Name ist nur ein Merker: Im App-Image gibt es kein docker, die Start-/
  // Stopp-Logik des Assistenten greift deshalb nicht; Compose verwaltet die Container.
  await setRuntimeSelfHostedDockerConfig({
    containerName: "simplave-db",
    imageTag: "supabase/postgres:15.8.1.060",
    port: DB_PORT,
    databaseName: DB_NAME,
    username: "postgres",
    password: dbPassword,
    startedAt: stack.startedAt ?? new Date().toISOString(),
  });
  await setRuntimeSelfHostedStackConfig({
    ...stack,
    jwtSecret,
    postgrestPort: PORTS.postgrest,
    gotruePort: PORTS.gotrue,
    storagePort: PORTS.storage,
    siteUrl: APP_URL,
    startedAt: stack.startedAt ?? new Date().toISOString(),
  });

  log("Datenbank-Kompatibilität …");
  const compat = await ensureDatabaseCompat(appDbUrl);
  for (const note of compat.notes) log(`  ${note}`);

  log("Migrationen aus database/migrations/ …");
  let lastLogged = 0;
  const result = await installDatabaseSchema(appDbUrl, {
    onProgress: (progress) => {
      if (progress.phase !== "installing" || !progress.currentMigrationName) return;
      const now = Date.now();
      if (now - lastLogged > 3000 || progress.completedMigrations === progress.totalMigrations) {
        lastLogged = now;
        log(`  ${progress.completedMigrations}/${progress.totalMigrations} ${progress.currentMigrationName}`);
      }
    },
  });
  log(
    result.queuedMigrationCount > 0
      ? `${result.queuedMigrationCount} Migrationen eingespielt, Stand ${result.lastInstalledVersion ?? "—"}.`
      : "Schema ist bereits aktuell.",
  );

  // Einige Kompatibilitäts-Patches betreffen Tabellen, die erst die Migrationen
  // anlegen. Ein zweiter Lauf ist idempotent und zieht sie gleich beim ersten Start nach.
  const after = await ensureDatabaseCompat(appDbUrl);
  for (const note of after.notes.filter((entry) => entry.startsWith("incremental"))) {
    log(`  ${note}`);
  }

  const finishedAt = new Date().toISOString();
  await saveDatabaseRuntimeSettings({
    url: `${APP_URL}/api/database`,
    anonKey: buildAnonAccessToken(jwtSecret),
    serviceRoleKey: buildServiceRoleAccessToken(jwtSecret),
    databaseUrl: appDbUrl,
    schema: {
      state: "installed",
      installedVersion: result.lastInstalledVersion,
      appliedMigrationCount: result.appliedMigrationCount,
      lastRunAt: finishedAt,
      lastError: null,
      installation: {
        active: false,
        phase: "completed",
        message: "Schema über docker compose eingerichtet.",
        startedAt: finishedAt,
        updatedAt: finishedAt,
        completedAt: finishedAt,
        totalMigrations: result.queuedMigrationCount,
        completedMigrations: result.queuedMigrationCount,
        currentMigrationName: null,
        currentMigrationVersion: null,
        lastAppliedVersion: result.lastInstalledVersion,
      },
    },
  });

  // PostgREST lauscht auf diesem Kanal und liest das Schema neu ein.
  await withClient(appDbUrl, (client) => client.query(`NOTIFY pgrst, 'reload schema'`));
  log(`Fertig. Simplave startet unter ${APP_URL}`);
}

const steps: Record<string, () => Promise<void>> = { prepare, roles, migrate };
const step = process.argv[2] ?? "";
const run = steps[step];
if (!run) {
  console.error(`Unbekannter Schritt "${step}". Erlaubt: ${Object.keys(steps).join(", ")}`);
  process.exit(2);
}
run().catch((error) => {
  console.error(`[quickstart] Fehler im Schritt ${step}:`, error instanceof Error ? error.message : error);
  process.exit(1);
});
