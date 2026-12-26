import { exec } from "node:child_process";
import { promisify } from "node:util";
import { randomBytes } from "node:crypto";
import net from "node:net";

import type { StoredFilesConfig } from "@/lib/database/runtime.server";
import { dockerPublicAppExtraHosts } from "@/lib/runtime/docker-app-extra-hosts";

const execAsync = promisify(exec);

export type DockerAvailability = {
  available: boolean;
  version: string | null;
  reason: string | null;
};

export type DockerContainerInfo = {
  containerName: string;
  imageTag: string;
  port: number;
  databaseName: string;
  username: string;
  password: string;
};

export const DATABASE_IMAGE_UPSTREAM = "supabase/postgres:15.8.1.060";

/** Öffentlicher Image-Name im Compose-Snippet und in der UI (wird aus Upstream getagged). */
export const DEFAULT_DATABASE_IMAGE = "easyerp/datenbank:15.8.1.060";

export const DEFAULT_DOCKER_OPTIONS: Omit<DockerContainerInfo, "password"> = {
  containerName: "easyerp-postgres",
  // Upstream-Image (supabase/postgres) liefert auth/storage-Schemas + Rollen für GoTrue/PostgREST.
  // In der UI und im Compose-Snippet erscheint DEFAULT_DATABASE_IMAGE (easyerp/datenbank).
  imageTag: DEFAULT_DATABASE_IMAGE,
  port: 5433,
  databaseName: "postgres",
  username: "postgres",
};

export const EASYERP_DOCKER_NETWORK = "easyerp-net";

export const DEFAULT_DATABASE_STACK_OPTIONS = {
  postgrestImage: "postgrest/postgrest:v12.2.3",
  postgrestContainer: "easyerp-postgrest",
  postgrestPort: 54321,
  gotrueImage: "supabase/gotrue:v2.165.1",
  gotrueContainer: "easyerp-gotrue",
  gotruePort: 9999,
  storageImage: "supabase/storage-api:v1.48.26",
  storageContainer: "easyerp-storage",
  // Port 5000 wird unter macOS vom AirPlay-Empfänger (Control Center) belegt,
  // wodurch der Storage-Container nicht binden kann. 5005 ist plattformübergreifend
  // konfliktfrei; der Container lauscht intern weiterhin auf 5000.
  storagePort: 5005,
} as const;

/** @deprecated Use DEFAULT_DATABASE_STACK_OPTIONS */
export const DEFAULT_SUPABASE_STACK_OPTIONS = DEFAULT_DATABASE_STACK_OPTIONS;

/**
 * Optionaler n8n-Automations-Container. Läuft im selben easyerp-net wie der
 * Supabase-Stack und ist – wie die Datenbank – per Default NUR an Loopback
 * gebunden. Der Browser erreicht den n8n-Editor ausschließlich über den
 * App-eigenen Auth-Reverse-Proxy unter /api/automations/*.
 *
 * Version-Pin: bewusst gepinnt (kein `latest`), Updates werden – wie der übrige
 * Stack – kontrolliert nachgezogen.
 */
export const DEFAULT_N8N_OPTIONS = {
  containerName: "easyerp-n8n",
  imageTag: "n8nio/n8n:2.27.3",
  port: 5678,
  // Eigene Least-Privilege-DB-Rolle + eigenes Schema (siehe Migration
  // n8n_automation_role). n8n speichert seine eigenen Tabellen in diesem Schema,
  // NICHT im public-/finance-/auth-Schema der App.
  databaseUser: "n8n_automation",
  databaseSchema: "n8n",
} as const;

/**
 * Node-RED-Automations-Engine (Apache-2.0-Nachfolger des n8n-Bausteins).
 * Läuft im easyerp-net, bindet NUR an Loopback; der Editor ist ausschließlich
 * über den App-Auth-Reverse-Proxy unter /api/automations/* erreichbar.
 * Flows liegen im benannten Volume (Dateispeicher) – keine DB-Rolle nötig;
 * ERP-Zugriff läuft ausschließlich über die Automations-HTTP-API.
 */
export const DEFAULT_NODERED_OPTIONS = {
  containerName: "easyerp-nodered",
  imageTag: "nodered/node-red:4.1.0",
  port: 1880,
} as const;

/**
 * oCIS-Dateiablage. Läuft im easyerp-net, ohne Host-Port in Prod/Sim.
 * Der Browser erreicht oCIS ausschließlich über /api/files/*; intern
 * ist der Dienst unter http://easyerp-ocis:9200 erreichbar.
 */
export const DEFAULT_OCIS_OPTIONS = {
  containerName: "easyerp-ocis",
  imageTag: "owncloud/ocis:8.2.0",
} as const;

/** Interne oCIS-URL im Docker-Netz — nicht die öffentliche Subdomain. */
export const OCIS_INTERNAL_URL = "http://easyerp-ocis:9200";

export const OCIS_CONTAINER_PORT = 9200;

export function generatePassword(): string {
  return randomBytes(18).toString("base64url");
}

/**
 * Erzeugt einen 32-Byte-Schlüssel (hex) für N8N_ENCRYPTION_KEY. Muss persistent
 * sein: ohne identischen Key nach einem Container-Recreate sind alle in n8n
 * gespeicherten Credentials unlesbar.
 */
export function generateN8nEncryptionKey(): string {
  return randomBytes(32).toString("hex");
}

/**
 * Host-Interface, an das die veröffentlichten Stack-Ports gebunden werden.
 *
 * Standard: Loopback (127.0.0.1). Damit sind Datenbank, PostgREST, GoTrue und
 * Storage AUSSCHLIESSLICH vom Server selbst erreichbar – die Next.js-App spricht
 * über 127.0.0.1 mit ihnen, der Browser nur über den App-eigenen
 * /api/supabase-Reverse-Proxy. Von außen (LAN/Internet) ist KEIN Datenbank-Port
 * geöffnet, unabhängig vom Installationsort.
 *
 * Inter-Container-Verkehr (PostgREST/GoTrue/Storage <-> Postgres) läuft separat
 * über das Docker-Netzwerk `easyerp-net` und ist von dieser Bindung NICHT
 * betroffen.
 *
 * Nur in Spezial-Setups (z. B. App-Container auf separatem Host) sollte das
 * Interface bewusst per Env `EASYERP_STACK_BIND_HOST` aufgeweitet werden –
 * dann MUSS extern eine Firewall/Netzsegmentierung vorgeschaltet sein.
 */
export function getStackBindHost(): string {
  const raw = (process.env.EASYERP_STACK_BIND_HOST ?? "").trim();
  return raw.length > 0 ? raw : "127.0.0.1";
}

/**
 * Baut das `-p`-Publish-Flag für `docker run`. Bindet den Host-Port standardmäßig
 * an Loopback, sodass der Dienst nicht auf allen Interfaces (0.0.0.0) lauscht.
 */
function publishPortFlag(hostPort: number, containerPort: number): string {
  return `-p ${shellEscape(`${getStackBindHost()}:${hostPort}:${containerPort}`)}`;
}

/** Docker-Run-Argumente: veroeffentlicht einen Container-Port nur am Loopback-Interface. */
export function loopbackPortPublishDockerArgs(
  hostPort: number,
  containerPort: number,
): string[] {
  return ["-p", `${getStackBindHost()}:${hostPort}:${containerPort}`];
}

export async function ensureEasyErpDockerNetwork(): Promise<void> {
  try {
    await execAsync(`docker network inspect ${shellEscape(EASYERP_DOCKER_NETWORK)}`, {
      timeout: 5000,
    });
    return;
  } catch {
    // Netzwerk fehlt – wird angelegt.
  }
  await execAsync(`docker network create ${shellEscape(EASYERP_DOCKER_NETWORK)}`, {
    timeout: 10000,
  });
}

export async function connectContainerToNetwork(
  containerName: string,
  network: string,
): Promise<void> {
  try {
    await execAsync(
      `docker network connect ${shellEscape(network)} ${shellEscape(containerName)}`,
      { timeout: 8000 },
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    // Idempotent: bereits verbunden ist ok, alles andere wird weitergereicht.
    if (!/already exists in network|is already connected/iu.test(msg)) {
      throw error;
    }
  }
}

export async function checkDockerAvailability(): Promise<DockerAvailability> {
  try {
    const { stdout } = await execAsync("docker --version", { timeout: 5000 });
    return { available: true, version: stdout.trim(), reason: null };
  } catch (error) {
    return {
      available: false,
      version: null,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Erkennt das vorbereitete Postgres-Image (auth/storage-Schemas inklusive).
 * Legacy: supabase/postgres; aktuell: easyerp/datenbank (Retag desselben Upstream-Images).
 */
export function isPreparedDatabaseImage(imageTag: string): boolean {
  return (
    imageTag.startsWith("easyerp/datenbank") || imageTag.startsWith("supabase/postgres")
  );
}

const DOCKER_IMAGE_PULL_TIMEOUT_MS = 600_000;

/** Lädt ein Image vor `docker run`, damit der Pull nicht im 60s-Run-Timeout hängen bleibt. */
export async function ensureDockerImageAvailable(imageTag: string): Promise<void> {
  try {
    await execAsync(`docker image inspect ${shellEscape(imageTag)}`, { timeout: 10_000 });
    return;
  } catch {
    // Image fehlt lokal -> Pull mit großzügigem Timeout (Erst-Setup kann Minuten dauern).
  }

  await execAsync(`docker pull ${shellEscape(imageTag)}`, { timeout: DOCKER_IMAGE_PULL_TIMEOUT_MS });
}

export async function ensureDatabaseImageAvailable(imageTag: string): Promise<void> {
  if (!imageTag.startsWith("easyerp/datenbank")) {
    return;
  }

  try {
    await execAsync(`docker image inspect ${shellEscape(imageTag)}`, { timeout: 10_000 });
    return;
  } catch {
    // Pull + Retag
  }

  await execAsync(`docker pull ${shellEscape(DATABASE_IMAGE_UPSTREAM)}`, {
    timeout: DOCKER_IMAGE_PULL_TIMEOUT_MS,
  });
  await execAsync(
    `docker tag ${shellEscape(DATABASE_IMAGE_UPSTREAM)} ${shellEscape(imageTag)}`,
    { timeout: 15_000 },
  );
}

export async function launchDockerPostgresContainer(options: DockerContainerInfo): Promise<void> {
  await ensureDatabaseImageAvailable(options.imageTag);

  await execAsync(`docker rm -f ${shellEscape(options.containerName)}`, { timeout: 15000 }).catch(
    () => {
      // Ignore "no such container" errors, the rm -f is idempotent for our purposes.
    },
  );

  await ensureEasyErpDockerNetwork();

  const isSupabaseImage = isPreparedDatabaseImage(options.imageTag);

  const envFlags = [
    `-e POSTGRES_PASSWORD=${shellEscape(options.password)}`,
  ];

  if (!isSupabaseImage) {
    // Legacy postgres:* Images: User und DB werden explizit gesetzt.
    envFlags.push(
      `-e POSTGRES_USER=${shellEscape(options.username)}`,
      `-e POSTGRES_DB=${shellEscape(options.databaseName)}`,
    );
  } else {
    // supabase/postgres: KEINE Override von POSTGRES_USER/POSTGRES_DB, damit
    // die mitgelieferten Init-Skripte (auth-, storage-, realtime-Schema +
    // anon/authenticated/service_role-Rollen) korrekt laufen.
    // Das Image legt waehrend des Inits eine eigene `postgres`-Login-Rolle mit
    // POSTGRES_PASSWORD an, ueber die EasyERP dann verbindet.
  }

  const args = [
    "docker run -d",
    `--name ${shellEscape(options.containerName)}`,
    `--network ${shellEscape(EASYERP_DOCKER_NETWORK)}`,
    "--restart unless-stopped",
    ...envFlags,
    publishPortFlag(options.port, 5432),
    `-v ${shellEscape(`${options.containerName}-data`)}:/var/lib/postgresql/data`,
    shellEscape(options.imageTag),
  ];

  await execAsync(args.join(" "), { timeout: 60000 });

  await waitForPostgresReady(options);
}

export type DockerPostgrestInfo = {
  containerName: string;
  imageTag: string;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  dbSchemas: string;
  dbAnonRole: string;
};

/**
 * Startet einen PostgREST-Container, der gegen den easyerp-postgres-Container
 * im easyerp-net spricht. Erwartet, dass die Datenbank die Rollen `anon`,
 * `authenticated`, `service_role`, `authenticator` bereits kennt (das tut
 * supabase/postgres aus dem Stand).
 */
export async function launchDockerPostgrestContainer(
  options: DockerPostgrestInfo,
): Promise<void> {
  await ensureDockerImageAvailable(options.imageTag);
  await execAsync(`docker rm -f ${shellEscape(options.containerName)}`, { timeout: 15000 }).catch(
    () => undefined,
  );
  await ensureEasyErpDockerNetwork();

  const args = [
    "docker run -d",
    `--name ${shellEscape(options.containerName)}`,
    `--network ${shellEscape(EASYERP_DOCKER_NETWORK)}`,
    "--restart unless-stopped",
    `-e PGRST_DB_URI=${shellEscape(options.databaseUrl)}`,
    `-e PGRST_DB_SCHEMAS=${shellEscape(options.dbSchemas)}`,
    `-e PGRST_DB_ANON_ROLE=${shellEscape(options.dbAnonRole)}`,
    `-e PGRST_JWT_SECRET=${shellEscape(options.jwtSecret)}`,
    `-e PGRST_DB_USE_LEGACY_GUCS=${shellEscape("false")}`,
    `-e PGRST_APP_SETTINGS_JWT_SECRET=${shellEscape(options.jwtSecret)}`,
    publishPortFlag(options.port, 3000),
    shellEscape(options.imageTag),
  ];

  await execAsync(args.join(" "), { timeout: 60000 });
}

export type DockerGoTrueInfo = {
  containerName: string;
  imageTag: string;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  siteUrl: string;
  apiExternalUrl: string;
  disableSignup?: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPassword?: string;
  smtpAdminEmail?: string;
};

export type DockerStorageInfo = {
  containerName: string;
  imageTag: string;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  anonKey: string;
  serviceKey: string;
  postgrestUrl: string;
  publicUrl: string;
  tenantId: string;
  region: string;
};

/**
 * Startet einen GoTrue-Container (Supabase Auth). GoTrue migriert sein
 * `auth`-Schema selbst beim Start; supabase/postgres bringt die Basis fuer
 * `auth.users` + `supabase_auth_admin` bereits mit.
 */
export async function launchDockerGoTrueContainer(options: DockerGoTrueInfo): Promise<void> {
  await ensureDockerImageAvailable(options.imageTag);
  await execAsync(`docker rm -f ${shellEscape(options.containerName)}`, { timeout: 15000 }).catch(
    () => undefined,
  );
  await ensureEasyErpDockerNetwork();

  // ACHTUNG: GoTrue v2.x verwendet teilweise GOTRUE_*-Variablen und teilweise
  // einfache Namen (API_EXTERNAL_URL, DATABASE_URL, PORT, DB_NAMESPACE). Siehe
  // example.env im Supabase-Auth-Repo.
  const envFlags: string[] = [
    `-e GOTRUE_DB_DRIVER=postgres`,
    `-e DATABASE_URL=${shellEscape(options.databaseUrl)}`,
    `-e DB_NAMESPACE=${shellEscape("auth")}`,
    `-e API_EXTERNAL_URL=${shellEscape(options.apiExternalUrl)}`,
    `-e GOTRUE_API_HOST=${shellEscape("0.0.0.0")}`,
    `-e PORT=${shellEscape("9999")}`,
    `-e GOTRUE_SITE_URL=${shellEscape(options.siteUrl)}`,
    `-e GOTRUE_URI_ALLOW_LIST=${shellEscape(
      [
        options.siteUrl,
        `${options.siteUrl.replace(/\/+$/u, "")}/auth/login`,
        `${options.siteUrl.replace(/\/+$/u, "")}/auth/reset-password`,
      ].join(","),
    )}`,
    // GoTrue v2 verknüpft Mailer-URLPaths mit SITE_URL. Default "/verify" landet
    // auf der Next-App (404) — daher explizit auf den Auth-Proxy legen.
    `-e GOTRUE_MAILER_URLPATHS_RECOVERY=${shellEscape("/api/database/auth/v1/verify")}`,
    `-e GOTRUE_MAILER_URLPATHS_INVITE=${shellEscape("/api/database/auth/v1/verify")}`,
    `-e GOTRUE_MAILER_URLPATHS_CONFIRMATION=${shellEscape("/api/database/auth/v1/verify")}`,
    `-e GOTRUE_MAILER_URLPATHS_EMAIL_CHANGE=${shellEscape("/api/database/auth/v1/verify")}`,
    `-e GOTRUE_JWT_SECRET=${shellEscape(options.jwtSecret)}`,
    `-e GOTRUE_JWT_EXP=${shellEscape("3600")}`,
    `-e GOTRUE_JWT_AUD=${shellEscape("authenticated")}`,
    `-e GOTRUE_JWT_ADMIN_ROLES=${shellEscape("supabase_admin,service_role")}`,
    `-e GOTRUE_JWT_DEFAULT_GROUP_NAME=${shellEscape("authenticated")}`,
    `-e GOTRUE_DISABLE_SIGNUP=${shellEscape(options.disableSignup ? "true" : "false")}`,
    `-e GOTRUE_EXTERNAL_EMAIL_ENABLED=${shellEscape("true")}`,
    `-e GOTRUE_MAILER_AUTOCONFIRM=${shellEscape("true")}`,
    // TOTP-MFA (Authenticator-Apps wie Google Authenticator). In GoTrue v2.165.1
    // standardmaessig aktiv – hier explizit gesetzt, damit der Zustand
    // unabhaengig von Image-Defaults reproduzierbar bleibt. ACHTUNG: Aenderungen
    // greifen nur fuer NEU erstellte Container; bestehende easyerp-gotrue-Container
    // muessen einmal neu erstellt (recreate) werden.
    `-e GOTRUE_MFA_TOTP_ENROLL_ENABLED=${shellEscape("true")}`,
    `-e GOTRUE_MFA_TOTP_VERIFY_ENABLED=${shellEscape("true")}`,
    `-e GOTRUE_MFA_MAX_ENROLLED_FACTORS=${shellEscape("5")}`,
    // Gleich der App-Regel (72 h ohne Nutzung, max. 30 Tage); bestehende Container gleicht
    // scripts/prod/ensure-gotrue-sessions.sh beim Deploy ab.
    `-e GOTRUE_SESSIONS_INACTIVITY_TIMEOUT=${shellEscape("72h")}`,
    `-e GOTRUE_SESSIONS_TIMEBOX=${shellEscape("720h")}`,
  ];

  if (options.smtpHost && options.smtpPort) {
    envFlags.push(
      `-e GOTRUE_SMTP_HOST=${shellEscape(options.smtpHost)}`,
      `-e GOTRUE_SMTP_PORT=${shellEscape(String(options.smtpPort))}`,
      `-e GOTRUE_SMTP_USER=${shellEscape(options.smtpUser ?? "")}`,
      `-e GOTRUE_SMTP_PASS=${shellEscape(options.smtpPassword ?? "")}`,
      `-e GOTRUE_SMTP_ADMIN_EMAIL=${shellEscape(options.smtpAdminEmail ?? "")}`,
    );
  }

  const args = [
    "docker run -d",
    `--name ${shellEscape(options.containerName)}`,
    `--network ${shellEscape(EASYERP_DOCKER_NETWORK)}`,
    "--restart unless-stopped",
    ...envFlags,
    publishPortFlag(options.port, 9999),
    shellEscape(options.imageTag),
  ];

  await execAsync(args.join(" "), { timeout: 60000 });
}

/**
 * Startet den Supabase-Storage-API-Container (Datei-Backend).
 * Damit funktionieren Uploads/Signed-URLs unter /storage/v1 auch im self-hosted Modus.
 */
export async function launchDockerStorageContainer(options: DockerStorageInfo): Promise<void> {
  await ensureDockerImageAvailable(options.imageTag);
  await execAsync(`docker rm -f ${shellEscape(options.containerName)}`, { timeout: 15000 }).catch(
    () => undefined,
  );
  await ensureEasyErpDockerNetwork();

  const args = [
    "docker run -d",
    `--name ${shellEscape(options.containerName)}`,
    `--network ${shellEscape(EASYERP_DOCKER_NETWORK)}`,
    "--restart unless-stopped",
    `-e ANON_KEY=${shellEscape(options.anonKey)}`,
    `-e SERVICE_KEY=${shellEscape(options.serviceKey)}`,
    `-e POSTGREST_URL=${shellEscape(options.postgrestUrl)}`,
    `-e AUTH_JWT_SECRET=${shellEscape(options.jwtSecret)}`,
    `-e DATABASE_URL=${shellEscape(options.databaseUrl)}`,
    `-e STORAGE_PUBLIC_URL=${shellEscape(options.publicUrl)}`,
    `-e REQUEST_ALLOW_X_FORWARDED_PATH=${shellEscape("true")}`,
    `-e FILE_SIZE_LIMIT=${shellEscape("52428800")}`,
    `-e STORAGE_BACKEND=${shellEscape("file")}`,
    `-e GLOBAL_S3_BUCKET=${shellEscape("stub")}`,
    `-e FILE_STORAGE_BACKEND_PATH=${shellEscape("/var/lib/storage")}`,
    `-e TENANT_ID=${shellEscape(options.tenantId)}`,
    `-e REGION=${shellEscape(options.region)}`,
    publishPortFlag(options.port, 5000),
    `-v ${shellEscape(`${options.containerName}-data`)}:/var/lib/storage`,
    shellEscape(options.imageTag),
  ];

  await execAsync(args.join(" "), { timeout: 60000 });
}

export type DockerN8nInfo = {
  containerName: string;
  imageTag: string;
  port: number;
  /**
   * Postgres-Verbindung über easyerp-net (Container-Hostname + interner Port
   * 5432), NICHT über den Host-Loopback-Port. n8n erwartet die DB-Parameter als
   * Einzelwerte (DB_POSTGRESDB_*), eine Connection-URL wird ignoriert.
   */
  databaseHost: string;
  databasePort: number;
  databaseName: string;
  databaseUser: string;
  databasePassword: string;
  databaseSchema: string;
  encryptionKey: string;
  /**
   * Externe Basis-URL, unter der der n8n-Editor erreichbar ist – zeigt auf den
   * App-Auth-Proxy (z. B. https://erp.example/api/automations). n8n nutzt das
   * für korrekte Editor-/Webhook-URLs.
   */
  publicBaseUrl: string;
  /**
   * Host-Verzeichnis des EasyERP-Node-Pakets (n8n-nodes-easyerp). Wird read-only
   * in den Container gemountet und über N8N_CUSTOM_EXTENSIONS geladen, sodass die
   * EasyERP-Trigger/-Aktionen in der Node-Suche erscheinen.
   */
  customNodesHostPath?: string | null;
  /**
   * Basis-URL, unter der die EasyERP-Automations-API AUS DEM CONTAINER erreichbar
   * ist (z. B. http://host.docker.internal:3000). Wird als EASYERP_API_BASE_URL
   * gesetzt, das Node-Paket ruft darüber /api/automations-api/* auf.
   */
  apiBaseUrl?: string | null;
  /** Bearer-Token für die Automations-API (EASYERP_API_TOKEN). */
  apiToken?: string | null;
  /**
   * UI-Sprache des n8n-Editors (N8N_DEFAULT_LOCALE). n8n-Community kennt nur EINE
   * Sprache pro Instanz; wir koppeln sie an die EasyERP-Sprache. Codes wie
   * de/en/fr/es/it/nl/pl/ru.
   */
  defaultLocale?: string | null;
};

/**
 * Startet den optionalen n8n-Container. Bindet – wie der DB-Stack – per Default
 * NUR an Loopback (publishPortFlag) und hängt im easyerp-net, damit n8n die
 * Datenbank über den Container-Hostnamen erreicht. Härtung per Env:
 *  - eigener Encryption-Key (persistent)
 *  - kein Zugriff auf Prozess-Env in Nodes (N8N_BLOCK_ENV_ACCESS_IN_NODE)
 *  - gefährliche Nodes (executeCommand) ausgeschlossen
 *  - Diagnostics/Telemetrie aus, Versions-Notifications aus
 *  - Reverse-Proxy-aware (N8N_PROXY_HOPS), Cookie nicht "secure" erzwingen,
 *    da TLS extern an der App terminiert
 */
export async function launchN8nContainer(options: DockerN8nInfo): Promise<void> {
  await execAsync(`docker rm -f ${shellEscape(options.containerName)}`, { timeout: 15000 }).catch(
    () => undefined,
  );
  await ensureEasyErpDockerNetwork();
  await execAsync(buildN8nDockerRunCommand(options), { timeout: 90000 });
}

/** Baut den `docker run`-Befehl für n8n (wird auch in der Setup-UI angezeigt). */
export function buildN8nDockerRunCommand(options: DockerN8nInfo): string {
  let editorBase: URL | null = null;
  try {
    editorBase = new URL(options.publicBaseUrl);
  } catch {
    editorBase = null;
  }

  const envFlags = [
    `-e DB_TYPE=postgresdb`,
    `-e DB_POSTGRESDB_HOST=${shellEscape(options.databaseHost)}`,
    `-e DB_POSTGRESDB_PORT=${shellEscape(String(options.databasePort))}`,
    `-e DB_POSTGRESDB_DATABASE=${shellEscape(options.databaseName)}`,
    `-e DB_POSTGRESDB_USER=${shellEscape(options.databaseUser)}`,
    `-e DB_POSTGRESDB_PASSWORD=${shellEscape(options.databasePassword)}`,
    `-e DB_POSTGRESDB_SCHEMA=${shellEscape(options.databaseSchema)}`,
    `-e N8N_ENCRYPTION_KEY=${shellEscape(options.encryptionKey)}`,
    `-e N8N_PORT=${shellEscape(String(options.port))}`,
    `-e N8N_LISTEN_ADDRESS=${shellEscape("0.0.0.0")}`,
    `-e N8N_BLOCK_ENV_ACCESS_IN_NODE=${shellEscape("true")}`,
    `-e NODES_EXCLUDE=${shellEscape('["n8n-nodes-base.executeCommand"]')}`,
    `-e N8N_DIAGNOSTICS_ENABLED=${shellEscape("false")}`,
    `-e N8N_VERSION_NOTIFICATIONS_ENABLED=${shellEscape("false")}`,
    `-e N8N_TEMPLATES_ENABLED=${shellEscape("false")}`,
    `-e N8N_PUBLIC_API_DISABLED=${shellEscape("false")}`,
    `-e N8N_PROXY_HOPS=${shellEscape("1")}`,
    `-e N8N_SECURE_COOKIE=${shellEscape("false")}`,
    `-e N8N_PUSH_BACKEND=${shellEscape("sse")}`,
  ];

  if (editorBase) {
    const proto = editorBase.protocol.replace(/:$/u, "");
    const host = editorBase.hostname;
    const basePath = editorBase.pathname.replace(/\/+$/u, "");
    envFlags.push(
      `-e N8N_PROTOCOL=${shellEscape(proto)}`,
      `-e N8N_HOST=${shellEscape(host)}`,
      `-e N8N_EDITOR_BASE_URL=${shellEscape(options.publicBaseUrl.replace(/\/+$/u, "") + "/")}`,
      `-e WEBHOOK_URL=${shellEscape(options.publicBaseUrl.replace(/\/+$/u, "") + "/")}`,
    );
    if (basePath) {
      envFlags.push(`-e N8N_PATH=${shellEscape(basePath + "/")}`);
    }
  }

  const CUSTOM_NODES_DIR = "/opt/easyerp-nodes";
  const mountFlags: string[] = [
    `-v ${shellEscape(`${options.containerName}-data`)}:/home/node/.n8n`,
  ];

  if (options.customNodesHostPath) {
    mountFlags.push(`-v ${shellEscape(`${options.customNodesHostPath}:${CUSTOM_NODES_DIR}:ro`)}`);
    envFlags.push(`-e N8N_CUSTOM_EXTENSIONS=${shellEscape(CUSTOM_NODES_DIR)}`);
  }
  if (options.apiBaseUrl) {
    envFlags.push(`-e EASYERP_API_BASE_URL=${shellEscape(options.apiBaseUrl)}`);
  }
  if (options.apiToken) {
    envFlags.push(`-e EASYERP_API_TOKEN=${shellEscape(options.apiToken)}`);
  }
  if (options.defaultLocale) {
    envFlags.push(`-e N8N_DEFAULT_LOCALE=${shellEscape(options.defaultLocale)}`);
  }

  const args = [
    "docker run -d",
    `--name ${shellEscape(options.containerName)}`,
    `--network ${shellEscape(EASYERP_DOCKER_NETWORK)}`,
    "--restart unless-stopped",
    `--add-host=${shellEscape("host.docker.internal:host-gateway")}`,
    ...envFlags,
    publishPortFlag(options.port, options.port),
    ...mountFlags,
    shellEscape(options.imageTag),
  ];

  return args.join(" ");
}

export async function stopN8nContainer(containerName: string): Promise<void> {
  await execAsync(`docker rm -f ${shellEscape(containerName)}`, { timeout: 20000 }).catch(
    () => undefined,
  );
}

export type DockerNodeRedInfo = {
  containerName: string;
  imageTag: string;
  port: number;
  /** credentialSecret für settings.js – muss über Recreates stabil bleiben. */
  credentialSecret: string;
  /**
   * Host-Pfad der statischen settings.js (Repo: automations/nodered/settings.js).
   * Wird read-only nach /data/settings.js gemountet.
   */
  settingsHostPath: string;
  /**
   * Host-Verzeichnis des EasyERP-Node-Pakets (node-red-contrib-easyerp). Wird
   * read-only nach /data/node_modules/node-red-contrib-easyerp gemountet, sodass
   * die EasyERP-Trigger/-Aktionen in der Palette erscheinen.
   */
  customNodesHostPath?: string | null;
  /**
   * Basis-URL, unter der die EasyERP-Automations-API AUS DEM CONTAINER erreichbar
   * ist (z. B. http://host.docker.internal:3000) – EASYERP_API_BASE_URL.
   */
  apiBaseUrl?: string | null;
  /** Bearer-Token für die Automations-API (EASYERP_API_TOKEN). */
  apiToken?: string | null;
};

/**
 * Startet den Node-RED-Container. Härtung analog zum n8n-Baustein:
 *  - nur Loopback-Publish, easyerp-net
 *  - Editor ausschließlich hinter dem App-Auth-Proxy (kein adminAuth nötig,
 *    settings.js deaktiviert externe Zugriffe nicht zusätzlich, da der Port
 *    von außen nicht erreichbar ist)
 *  - exec-Node über settings.js (nodesExcludes) deaktiviert
 *  - Flows/Credentials im benannten Volume, credentialSecret stabil per ENV
 */
export async function launchNodeRedContainer(options: DockerNodeRedInfo): Promise<void> {
  // Image VOR `docker run` ziehen (großzügiger Pull-Timeout), sonst müsste der
  // erste Start den ~400 MB-Pull in die 90s-Run-Frist quetschen und liefe ins
  // Timeout → Container startet nie. Identisch zum DB-Stack.
  await ensureDockerImageAvailable(options.imageTag);
  await execAsync(`docker rm -f ${shellEscape(options.containerName)}`, { timeout: 15000 }).catch(
    () => undefined,
  );
  await ensureEasyErpDockerNetwork();
  await execAsync(buildNodeRedDockerRunCommand(options), { timeout: 90000 });
}

/** Baut den `docker run`-Befehl für Node-RED (wird auch in der Setup-UI angezeigt). */
export function buildNodeRedDockerRunCommand(options: DockerNodeRedInfo): string {
  const envFlags = [
    `-e PORT=${shellEscape(String(options.port))}`,
    `-e NODERED_CREDENTIAL_SECRET=${shellEscape(options.credentialSecret)}`,
    `-e NODE_RED_ENABLE_PROJECTS=${shellEscape("false")}`,
  ];
  if (options.apiBaseUrl) {
    envFlags.push(`-e EASYERP_API_BASE_URL=${shellEscape(options.apiBaseUrl)}`);
  }
  if (options.apiToken) {
    envFlags.push(`-e EASYERP_API_TOKEN=${shellEscape(options.apiToken)}`);
  }

  const mountFlags = [
    `-v ${shellEscape(`${options.containerName}-data`)}:/data`,
    `-v ${shellEscape(`${options.settingsHostPath}:/data/settings.js:ro`)}`,
  ];
  if (options.customNodesHostPath) {
    mountFlags.push(
      `-v ${shellEscape(
        `${options.customNodesHostPath}:/data/node_modules/node-red-contrib-easyerp:ro`,
      )}`,
    );
  }

  const args = [
    "docker run -d",
    `--name ${shellEscape(options.containerName)}`,
    `--network ${shellEscape(EASYERP_DOCKER_NETWORK)}`,
    "--restart unless-stopped",
    `--add-host=${shellEscape("host.docker.internal:host-gateway")}`,
    ...envFlags,
    publishPortFlag(options.port, options.port),
    ...mountFlags,
    shellEscape(options.imageTag),
  ];

  return args.join(" ");
}

export async function stopNodeRedContainer(containerName: string): Promise<void> {
  await execAsync(`docker rm -f ${shellEscape(containerName)}`, { timeout: 20000 }).catch(
    () => undefined,
  );
}

/** Wartet, bis Node-RED antwortet (Admin-API /flows liefert JSON). */
export async function waitForNodeRedReady(options: {
  containerName: string;
  port: number;
}): Promise<void> {
  const maxAttempts = 90;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(`http://127.0.0.1:${options.port}/diagnostics`, {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok || res.status === 404 || res.status === 401) {
        // Antwortet der HTTP-Server überhaupt, ist der Editor bereit genug;
        // /diagnostics existiert ab 3.x, 404/401 heißt trotzdem "läuft".
        return;
      }
    } catch {
      // Noch nicht bereit – weiter warten.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Node-RED container did not become ready in time.");
}

export type StartOcisContainerOptions = {
  config: StoredFilesConfig;
  containerName?: string;
  imageTag?: string;
  /**
   * Native-Dev: veröffentlicht Port 9200 nur auf 127.0.0.1.
   * In Prod/Sim weglassen — oCIS bleibt ausschließlich in easyerp-net.
   */
  publishLoopbackPort?: boolean;
  loopbackHostPort?: number;
};

/**
 * Env-Flags für den oCIS-Container. OCIS_URL ist immer der interne Hostname;
 * OCIS_OIDC_ISSUER wird byte-identisch aus config.issuerUrl übernommen
 * (kein Schrägstrich-Trim).
 */
function ocisEnvFlag(key: string, value: string): string {
  // Gesamtes KEY=value escapen: Komma in idp,web darf den Test-Substring
  // `OCIS_EXCLUDE_RUN_SERVICES=idp,web` nicht durch Quotes am Wert zerteilen.
  return `-e ${shellEscape(`${key}=${value}`)}`;
}

export function buildOcisEnvFlags(config: StoredFilesConfig): string[] {
  const issuerUrl = config.issuerUrl ?? "";
  return [
    ocisEnvFlag("OCIS_URL", OCIS_INTERNAL_URL),
    ocisEnvFlag("OCIS_OIDC_ISSUER", issuerUrl),
    ocisEnvFlag("OCIS_EXCLUDE_RUN_SERVICES", "idp,web"),
    ocisEnvFlag("PROXY_OIDC_REWRITE_WELLKNOWN", "true"),
    ocisEnvFlag("PROXY_TLS", "false"),
    ocisEnvFlag("PROXY_FORCE_STRICT_TRANSPORT_SECURITY", "true"),
    ocisEnvFlag("PROXY_OIDC_ACCESS_TOKEN_VERIFY_METHOD", "jwt"),
    ocisEnvFlag("PROXY_OIDC_SKIP_USER_INFO", "false"),
    ocisEnvFlag("PROXY_AUTOPROVISION_ACCOUNTS", "true"),
    ocisEnvFlag("PROXY_USER_OIDC_CLAIM", "sub"),
    ocisEnvFlag("PROXY_USER_CS3_CLAIM", "username"),
    ocisEnvFlag("PROXY_AUTOPROVISION_CLAIM_USERNAME", "sub"),
    ocisEnvFlag("PROXY_AUTOPROVISION_CLAIM_EMAIL", "email"),
    ocisEnvFlag("PROXY_AUTOPROVISION_CLAIM_DISPLAYNAME", "name"),
    ocisEnvFlag("GRAPH_USERNAME_MATCH", "none"),
    ocisEnvFlag("GRAPH_ASSIGN_DEFAULT_USER_ROLE", "false"),
    ocisEnvFlag("PROXY_ROLE_ASSIGNMENT_DRIVER", "oidc"),
    ocisEnvFlag("PROXY_ROLE_ASSIGNMENT_OIDC_CLAIM", "roles"),
  ];
}

function ocisConfigVolumeName(containerName: string): string {
  return `${containerName}-config`;
}

function ocisDataVolumeName(containerName: string): string {
  return `${containerName}-data`;
}

async function ensureNamedDockerVolume(volumeName: string): Promise<void> {
  await execAsync(`docker volume create ${shellEscape(volumeName)}`, { timeout: 15_000 });
}

async function isOcisConfigVolumeEmpty(volumeName: string, imageTag: string): Promise<boolean> {
  try {
    const { stdout } = await execAsync(
      [
        "docker run --rm --entrypoint /bin/sh",
        `-v ${shellEscape(`${volumeName}:/etc/ocis`)}`,
        shellEscape(imageTag),
        "-c",
        shellEscape("ls -A /etc/ocis"),
      ].join(" "),
      { timeout: 30_000 },
    );
    return stdout.trim().length === 0;
  } catch {
    return true;
  }
}

async function ensureOcisInitialized(imageTag: string, configVolume: string): Promise<void> {
  if (!(await isOcisConfigVolumeEmpty(configVolume, imageTag))) {
    return;
  }
  try {
    await execAsync(
      [
        "docker run --rm",
        `-v ${shellEscape(`${configVolume}:/etc/ocis`)}`,
        shellEscape(imageTag),
        "init --insecure true",
      ].join(" "),
      { timeout: 60_000 },
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!/already initialized/iu.test(msg)) {
      throw error;
    }
  }
}

/**
 * oCIS holt Discovery/JWKS unter `issuerUrl`. Läuft die App auf dem Host
 * (systemd), muss der Container den öffentlichen Hostnamen auf das
 * Docker-Gateway legen — sonst hängt die Abfrage an Hairpin-NAT.
 */
export function ocisIssuerExtraHostFlag(issuerUrl: string | null | undefined): string | null {
  if (!issuerUrl) return null;
  try {
    const host = new URL(issuerUrl).hostname.trim().toLowerCase();
    if (
      host === "" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "easyerp-ocis" ||
      host === "host.docker.internal"
    ) {
      return null;
    }
    return `--add-host=${shellEscape(`${host}:host-gateway`)}`;
  } catch {
    return null;
  }
}

/** Baut den `docker run`-Befehl für oCIS. Standard ohne `-p`. */
export function buildOcisDockerRunCommand(options: {
  containerName: string;
  imageTag: string;
  config: StoredFilesConfig;
  publishLoopbackPort?: boolean;
  loopbackHostPort?: number;
}): string {
  const envFlags = [...buildOcisEnvFlags(options.config)];
  if (options.publishLoopbackPort) {
    envFlags.push(ocisEnvFlag("OCIS_INSECURE", "true"));
  }

  const publishFlags =
    options.publishLoopbackPort === true
      ? [
          `-p ${shellEscape(
            `127.0.0.1:${options.loopbackHostPort ?? OCIS_CONTAINER_PORT}:${OCIS_CONTAINER_PORT}`,
          )}`,
        ]
      : [];

  const issuerHost = ocisIssuerExtraHostFlag(options.config.issuerUrl);

  const mountFlags = [
    `-v ${shellEscape(`${ocisConfigVolumeName(options.containerName)}:/etc/ocis`)}`,
    `-v ${shellEscape(`${ocisDataVolumeName(options.containerName)}:/var/lib/ocis`)}`,
  ];

  return [
    "docker run -d",
    `--name ${shellEscape(options.containerName)}`,
    `--network ${shellEscape(EASYERP_DOCKER_NETWORK)}`,
    "--restart unless-stopped",
    `--add-host=${shellEscape("host.docker.internal:host-gateway")}`,
    ...(issuerHost ? [issuerHost] : []),
    ...envFlags,
    ...publishFlags,
    ...mountFlags,
    shellEscape(options.imageTag),
  ].join(" ");
}

/**
 * Startet den oCIS-Container: Image, Netz, zwei benannte Volumes,
 * einmaliges `ocis init` wenn das Config-Volume leer ist. Kein Host-Port
 * außer explizitem Loopback-Publish für Native-Dev.
 */
export async function startOcisContainer(options: StartOcisContainerOptions): Promise<void> {
  const containerName =
    options.containerName?.trim() ||
    options.config.containerName?.trim() ||
    DEFAULT_OCIS_OPTIONS.containerName;
  const imageTag =
    options.imageTag?.trim() || options.config.imageTag?.trim() || DEFAULT_OCIS_OPTIONS.imageTag;

  await ensureDockerImageAvailable(imageTag);
  await ensureEasyErpDockerNetwork();

  const configVolume = ocisConfigVolumeName(containerName);
  const dataVolume = ocisDataVolumeName(containerName);
  await ensureNamedDockerVolume(configVolume);
  await ensureNamedDockerVolume(dataVolume);

  await execAsync(`docker rm -f ${shellEscape(containerName)}`, { timeout: 15_000 }).catch(
    () => undefined,
  );

  await ensureOcisInitialized(imageTag, configVolume);

  await execAsync(
    buildOcisDockerRunCommand({
      containerName,
      imageTag,
      config: options.config,
      publishLoopbackPort: options.publishLoopbackPort,
      loopbackHostPort: options.loopbackHostPort,
    }),
    { timeout: 90_000 },
  );
}

export async function stopOcisContainer(containerName: string): Promise<void> {
  await execAsync(`docker rm -f ${shellEscape(containerName)}`, { timeout: 20_000 }).catch(
    () => undefined,
  );
}

/**
 * Importiert eine Workflow-JSON-Datei in den laufenden n8n-Container über die
 * n8n-CLI (`n8n import:workflow`). Kopiert die Datei zuerst per `docker cp` in
 * den Container und ruft dann den Import auf. Workflows werden als deaktiviert
 * importiert (das JSON setzt `active: false`).
 */
export async function importN8nWorkflowFile(
  containerName: string,
  hostPath: string,
  containerFileName: string,
): Promise<void> {
  const dest = `/tmp/${containerFileName}`;
  await execAsync(
    `docker cp ${shellEscape(hostPath)} ${shellEscape(`${containerName}:${dest}`)}`,
    { timeout: 15000 },
  );
  await execAsync(
    `docker exec ${shellEscape(containerName)} n8n import:workflow --input=${shellEscape(dest)}`,
    { timeout: 45000 },
  );
}

/**
 * Wartet, bis der n8n-Healthcheck (/healthz) im Container antwortet. n8n
 * migriert beim Erststart sein eigenes Schema, das kann einige Sekunden dauern.
 */
export async function waitForN8nReady(options: { containerName: string; port: number }): Promise<void> {
  // Erststart lädt 600+ Node-Definitionen und migriert das komplette n8n-Schema
  // (>100 Migrationen) – das kann auf langsameren Maschinen >1 Minute dauern.
  const maxAttempts = 120;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const { stdout } = await execAsync(
        `docker exec ${shellEscape(options.containerName)} wget -q -O - ${shellEscape(`http://127.0.0.1:${options.port}/healthz`)}`,
        { timeout: 4000 },
      );
      if (/"status"\s*:\s*"ok"/iu.test(stdout) || stdout.trim().length > 0) {
        return;
      }
    } catch {
      // Health-Endpoint noch nicht bereit – weiter warten.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("n8n container did not become ready in time.");
}

export async function stopDockerStackContainer(containerName: string): Promise<void> {
  await execAsync(`docker rm -f ${shellEscape(containerName)}`, { timeout: 20000 }).catch(
    () => undefined,
  );
}

export async function stopDockerPostgresContainer(containerName: string): Promise<void> {
  await execAsync(`docker rm -f ${shellEscape(containerName)}`, { timeout: 30000 });
}

export type PortAvailability = {
  port: number;
  free: boolean;
  ownedByOurContainer: boolean;
  ownerProcess: string | null;
  error: string | null;
};

/**
 * Performs a real port availability check by combining two signals:
 *   1. Attempting a TCP connect on both IPv4 loopback (127.0.0.1) and IPv6
 *      loopback (::1). If anything answers on either family, the port is
 *      occupied. This catches Docker port mappings that only bind to one
 *      address family on the host (a common case on macOS / Docker Desktop).
 *   2. As a confirmation when neither connect succeeded, we attempt to bind
 *      the port ourselves on the loopback interface. A successful bind means
 *      truly nothing is listening; a failure (EADDRINUSE) means another
 *      process holds the socket but is not accepting connections.
 *
 * If our own configured container already owns the port we still report the
 * port as usable because launching the container is idempotent (we remove
 * and recreate).
 */
export async function checkPortAvailability(
  port: number,
  containerName: string,
): Promise<PortAvailability> {
  const [ipv4Connected, ipv6Connected] = await Promise.all([
    tryConnectPort(port, "127.0.0.1"),
    tryConnectPort(port, "::1"),
  ]);

  const portInUse = ipv4Connected || ipv6Connected;

  if (!portInUse) {
    const bindResult = await tryBindPort(port);
    if (bindResult.free) {
      return {
        port,
        free: true,
        ownedByOurContainer: false,
        ownerProcess: null,
        error: null,
      };
    }
    const ownerProcess = await findPortOwner(port);
    return {
      port,
      free: false,
      ownedByOurContainer: false,
      ownerProcess,
      error: bindResult.error,
    };
  }

  const ownedByOurContainer = await isContainerUsingPort(containerName, port);
  if (ownedByOurContainer) {
    return {
      port,
      free: true,
      ownedByOurContainer: true,
      ownerProcess: containerName,
      error: null,
    };
  }

  const ownerProcess = await findPortOwner(port);
  return {
    port,
    free: false,
    ownedByOurContainer: false,
    ownerProcess,
    error: "Port is occupied by another process.",
  };
}

function tryConnectPort(port: number, host: string, timeoutMs = 1200): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finalize = (occupied: boolean) => {
      if (done) return;
      done = true;
      try {
        socket.destroy();
      } catch {
        // Socket teardown errors are benign during finalize.
      }
      resolve(occupied);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finalize(true));
    socket.once("timeout", () => finalize(false));
    socket.once("error", () => finalize(false));
    try {
      socket.connect(port, host);
    } catch {
      finalize(false);
    }
  });
}

function tryBindPort(port: number): Promise<{ free: boolean; error: string | null }> {
  return new Promise((resolve) => {
    const server = net.createServer();
    const cleanup = () => {
      try {
        server.removeAllListeners();
      } catch {
        // Listener removal failures are benign — the server is being torn down anyway.
      }
    };
    server.once("error", (error: NodeJS.ErrnoException) => {
      cleanup();
      resolve({
        free: false,
        error: error.code === "EADDRINUSE" ? "EADDRINUSE" : error.message,
      });
    });
    server.once("listening", () => {
      server.close(() => {
        cleanup();
        resolve({ free: true, error: null });
      });
    });
    try {
      server.listen(port, "127.0.0.1");
    } catch (error) {
      cleanup();
      resolve({
        free: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  });
}

async function isContainerUsingPort(containerName: string, port: number): Promise<boolean> {
  try {
    const { stdout } = await execAsync(
      `docker inspect -f '{{json .NetworkSettings.Ports}}' ${shellEscape(containerName)}`,
      { timeout: 5000 },
    );
    const raw = stdout.trim();
    if (!raw || raw === "null") return false;
    return raw.includes(`"HostPort":"${port}"`);
  } catch {
    return false;
  }
}

async function findPortOwner(port: number): Promise<string | null> {
  try {
    const { stdout } = await execAsync(`lsof -nP -iTCP:${port} -sTCP:LISTEN`, {
      timeout: 4000,
    });
    const lines = stdout.split("\n").filter((line) => line.trim().length > 0);
    if (lines.length < 2) return null;
    const fields = lines[1].split(/\s+/);
    const command = fields[0] ?? null;
    const pid = fields[1] ?? null;
    return command && pid ? `${command} (PID ${pid})` : command;
  } catch {
    return null;
  }
}

export async function isContainerRunning(containerName: string): Promise<boolean> {
  try {
    const { stdout } = await execAsync(
      `docker inspect -f '{{.State.Running}}' ${shellEscape(containerName)}`,
      { timeout: 5000 },
    );
    return stdout.trim() === "true";
  } catch {
    return false;
  }
}

/**
 * Prueft, ob ein Container existiert (laufend ODER gestoppt). Im Gegensatz zu
 * `isContainerRunning` unterscheidet das den Fall "gestoppt" (kann via
 * `docker start` reaktiviert werden) von "geloescht" (Erst-Setup noetig).
 */
export async function dockerContainerExists(containerName: string): Promise<boolean> {
  try {
    await execAsync(`docker inspect ${shellEscape(containerName)}`, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/** Liest ein Env-Var aus der gespeicherten Container-Konfiguration (nicht zur Laufzeit). */
export async function readDockerContainerEnvValue(
  containerName: string,
  envKey: string,
): Promise<string | null> {
  try {
    const { stdout } = await execAsync(
      `docker inspect ${shellEscape(containerName)} --format '{{range .Config.Env}}{{println .}}{{end}}'`,
      { timeout: 5000 },
    );
    const prefix = `${envKey}=`;
    for (const line of stdout.split("\n")) {
      if (line.startsWith(prefix)) {
        const value = line.slice(prefix.length);
        return value.length > 0 ? value : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/** Passwort aus einer Postgres-Connection-URL (database.databaseUrl). */
export function parsePostgresPasswordFromDatabaseUrl(
  databaseUrl: string | null | undefined,
): string | null {
  const trimmed = databaseUrl?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!parsed.password) return null;
    return decodeURIComponent(parsed.password);
  } catch {
    return null;
  }
}

/**
 * Startet einen bereits existierenden, gestoppten Container neu (`docker start`).
 * Behaelt Volume + Konfiguration bei – im Gegensatz zu `docker run`, das den
 * Container neu erstellt.
 */
export async function startDockerContainer(containerName: string): Promise<void> {
  await execAsync(`docker start ${shellEscape(containerName)}`, { timeout: 30000 });
}

export async function waitForPostgresReady(options: DockerContainerInfo): Promise<void> {
  const maxAttempts = 60;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await execAsync(
        `docker exec ${shellEscape(options.containerName)} pg_isready -U ${shellEscape(options.username)} -d ${shellEscape(options.databaseName)}`,
        { timeout: 4000 },
      );

      // Bei supabase/postgres laufen nach `pg_isready` noch laenger die Init-
      // Skripte (auth-Schema, Roles). Wir warten zusaetzlich, bis die `anon`-
      // Rolle existiert – das passiert erst NACH dem Standard-Postgres-Init.
      if (isPreparedDatabaseImage(options.imageTag)) {
        try {
          const { stdout } = await execAsync(
            `docker exec ${shellEscape(options.containerName)} psql -U ${shellEscape(options.username)} -d ${shellEscape(options.databaseName)} -tAc "select 1 from pg_roles where rolname='anon'"`,
            { timeout: 4000 },
          );
          if (stdout.trim() === "1") return;
        } catch {
          // psql nicht erreichbar oder Rolle fehlt noch – weiter warten.
        }
      } else {
        return;
      }
    } catch {
      // pg_isready noch nicht ok.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Postgres container did not become ready in time.");
}

export function buildPostgresDatabaseUrl(options: {
  username: string;
  password: string;
  port: number;
  databaseName: string;
  host?: string;
}): string {
  const host = options.host ?? "127.0.0.1";
  const user = encodeURIComponent(options.username);
  const pass = encodeURIComponent(options.password);
  const db = encodeURIComponent(options.databaseName);
  return `postgresql://${user}:${pass}@${host}:${options.port}/${db}`;
}

function quotePostgresStringLiteral(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

async function alterDockerPostgresRolePassword(options: {
  containerName: string;
  databaseName: string;
  connectUser: string;
  connectPassword: string;
  role: string;
  password: string;
}): Promise<void> {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(options.role)) {
    throw new Error(`Invalid Postgres role name: ${options.role}`);
  }
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(options.connectUser)) {
    throw new Error(`Invalid Postgres connect user: ${options.connectUser}`);
  }

  const sql = `ALTER ROLE ${options.role} WITH PASSWORD ${quotePostgresStringLiteral(options.password)}`;
  await execAsync(
    [
      "docker exec",
      `-e PGPASSWORD=${shellEscape(options.connectPassword)}`,
      shellEscape(options.containerName),
      "psql",
      "-h 127.0.0.1",
      `-U ${shellEscape(options.connectUser)}`,
      `-d ${shellEscape(options.databaseName)}`,
      "-v ON_ERROR_STOP=1",
      `-c ${shellEscape(sql)}`,
    ].join(" "),
    { timeout: 20_000 },
  );
}

/**
 * supabase/postgres setzt `supabase_storage_admin` initial mit einem anderen
 * Passwort als `postgres`. Storage verbindet sich ueber das Docker-Netz
 * (scram-sha-256) – ohne Sync schlaegt der Container-Start fehl.
 */
export async function syncSelfHostedStorageAdminPassword(options: {
  containerName: string;
  databaseName: string;
  postgresPassword: string;
}): Promise<void> {
  await alterDockerPostgresRolePassword({
    containerName: options.containerName,
    databaseName: options.databaseName,
    connectUser: "supabase_admin",
    connectPassword: options.postgresPassword,
    role: "supabase_storage_admin",
    password: options.postgresPassword,
  });
}

/**
 * Setzt Postgres-Passwörter im laufenden Container (App-User + Storage-Admin).
 */
export async function changeDockerPostgresPasswords(options: {
  containerName: string;
  adminUsername: string;
  databaseName: string;
  currentPassword: string;
  newPassword: string;
  additionalRoles?: string[];
}): Promise<void> {
  await alterDockerPostgresRolePassword({
    containerName: options.containerName,
    databaseName: options.databaseName,
    connectUser: options.adminUsername,
    connectPassword: options.currentPassword,
    role: options.adminUsername,
    password: options.newPassword,
  });

  const extraRoles = options.additionalRoles ?? ["supabase_storage_admin"];
  for (const role of [...new Set(extraRoles.map((entry) => entry.trim()).filter(Boolean))]) {
    if (role === options.adminUsername) continue;
    try {
      if (role === "supabase_storage_admin") {
        await syncSelfHostedStorageAdminPassword({
          containerName: options.containerName,
          databaseName: options.databaseName,
          postgresPassword: options.newPassword,
        });
        continue;
      }
      await alterDockerPostgresRolePassword({
        containerName: options.containerName,
        databaseName: options.databaseName,
        connectUser: options.adminUsername,
        connectPassword: options.currentPassword,
        role,
        password: options.newPassword,
      });
    } catch (error) {
      if (role === "supabase_storage_admin") {
        // Rolle existiert ggf. nicht in Legacy-Images.
        continue;
      }
      throw error;
    }
  }
}

export function buildDockerComposeSnippet(info: DockerContainerInfo): string {
  return `services:
  ${info.containerName}:
    image: ${info.imageTag}
    container_name: ${info.containerName}
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${info.username}
      POSTGRES_PASSWORD: ${info.password}
      POSTGRES_DB: ${info.databaseName}
    ports:
      - "127.0.0.1:${info.port}:5432"
    volumes:
      - ${info.containerName}-data:/var/lib/postgresql/data

volumes:
  ${info.containerName}-data:
`;
}

function shellEscape(value: string): string {
  if (/^[A-Za-z0-9._:\-/]+$/.test(value)) {
    return value;
  }
  return `'${value.replace(/'/g, `'"'"'`)}'`;
}

/**
 * Mail-Service/-Worker (Eigenentwicklung, services/mail-service).
 * Ein lokal gebautes Image, zwei Container: Der Service haelt die interne
 * HTTP-API (nur Loopback) und kuenftig langlebige Provider-Verbindungen
 * (EWS-Streaming, IMAP IDLE); der Worker konsumiert mail.jobs.
 * DB-Zugriff ausschliesslich als Least-Privilege-Rolle `mail_service`
 * (Grants nur auf Schema `mail`, RLS via GUC mail.tenant_id).
 */
export const DEFAULT_MAIL_SERVICE_OPTIONS = {
  serviceContainerName: "easyerp-mail-service",
  workerContainerName: "easyerp-mail-worker",
  imageTag: "easyerp/mail-service:local",
  port: 8025,
  databaseUser: "mail_service",
} as const;

export type DockerMailServiceInfo = {
  serviceContainerName: string;
  workerContainerName: string;
  imageTag: string;
  /** Host-Port der internen API (Loopback). */
  port: number;
  /** Verbindung aus dem Container zum Postgres-Container (easyerp-net). */
  postgresContainerName: string;
  databaseName: string;
  dbRolePassword: string;
  credentialsKey: string;
  serviceToken: string;
  workerConcurrency?: number;
  /** storage-api fuer Attachment-Blobs (z. B. http://easyerp-storage:5000). */
  storageUrl?: string | null;
  storageServiceKey?: string | null;
  /** OAuth-App fuer Token-Refresh im Worker (Fallback, wenn nicht am Konto). */
  microsoftOAuth?: { clientId: string; clientSecret: string; tenant?: string | null } | null;
  googleOAuth?: { clientId: string; clientSecret: string } | null;
  /** Oeffentliche App-URL, damit Worker Next.js intern via Caddy erreichen. */
  publicAppUrl?: string | null;
};

/** Baut das Mail-Service-Image aus services/mail-service (lokal, kein Registry-Pull). */
export async function ensureMailServiceImageBuilt(
  imageTag: string,
  repoRoot: string = process.cwd(),
): Promise<void> {
  const contextDir = `${repoRoot}/services/mail-service`;
  await execAsync(`docker build -t ${shellEscape(imageTag)} ${shellEscape(contextDir)}`, {
    timeout: 600000,
  });
}

function mailServiceEnvFlags(info: DockerMailServiceInfo): string[] {
  const databaseUrl = `postgres://${DEFAULT_MAIL_SERVICE_OPTIONS.databaseUser}:${encodeURIComponent(
    info.dbRolePassword,
  )}@${info.postgresContainerName}:5432/${info.databaseName}`;
  const flags = [
    `-e DATABASE_URL=${shellEscape(databaseUrl)}`,
    `-e MAIL_CREDENTIALS_KEY=${shellEscape(info.credentialsKey)}`,
    `-e MAIL_SERVICE_TOKEN=${shellEscape(info.serviceToken)}`,
  ];
  if (info.storageUrl && info.storageServiceKey) {
    flags.push(`-e STORAGE_URL=${shellEscape(info.storageUrl)}`);
    flags.push(`-e STORAGE_SERVICE_KEY=${shellEscape(info.storageServiceKey)}`);
  }
  if (info.microsoftOAuth?.clientId && info.microsoftOAuth.clientSecret) {
    flags.push(`-e MAIL_OAUTH_MICROSOFT_CLIENT_ID=${shellEscape(info.microsoftOAuth.clientId)}`);
    flags.push(`-e MAIL_OAUTH_MICROSOFT_CLIENT_SECRET=${shellEscape(info.microsoftOAuth.clientSecret)}`);
    flags.push(
      `-e MAIL_OAUTH_MICROSOFT_TENANT=${shellEscape(info.microsoftOAuth.tenant?.trim() || "common")}`,
    );
  }
  if (info.googleOAuth?.clientId && info.googleOAuth.clientSecret) {
    flags.push(`-e MAIL_OAUTH_GOOGLE_CLIENT_ID=${shellEscape(info.googleOAuth.clientId)}`);
    flags.push(`-e MAIL_OAUTH_GOOGLE_CLIENT_SECRET=${shellEscape(info.googleOAuth.clientSecret)}`);
  }
  const publicAppUrl = (info.publicAppUrl ?? process.env.EASYERP_PUBLIC_APP_URL ?? "").trim();
  if (publicAppUrl) {
    flags.push(`-e EASYERP_PUBLIC_APP_URL=${shellEscape(publicAppUrl)}`);
    flags.push(`-e EASYERP_APP_URL=${shellEscape(publicAppUrl)}`);
  }
  return flags;
}

function mailServiceHostFlags(info: DockerMailServiceInfo): string[] {
  const publicAppUrl = (info.publicAppUrl ?? process.env.EASYERP_PUBLIC_APP_URL ?? "").trim();
  return dockerPublicAppExtraHosts(publicAppUrl);
}

/** `docker run`-Befehl fuer den Mail-Service (interne API). */
export function buildMailServiceDockerRunCommand(info: DockerMailServiceInfo): string {
  return [
    "docker run -d",
    `--name ${shellEscape(info.serviceContainerName)}`,
    `--network ${shellEscape(EASYERP_DOCKER_NETWORK)}`,
    "--restart unless-stopped",
    ...mailServiceHostFlags(info),
    ...mailServiceEnvFlags(info),
    `-e PORT=${shellEscape(String(info.port))}`,
    publishPortFlag(info.port, info.port),
    shellEscape(info.imageTag),
    "node dist/server.js",
  ].join(" ");
}

/** `docker run`-Befehl fuer den Mail-Worker (Queue-Consumer, kein Port). */
export function buildMailWorkerDockerRunCommand(info: DockerMailServiceInfo): string {
  return [
    "docker run -d",
    `--name ${shellEscape(info.workerContainerName)}`,
    `--network ${shellEscape(EASYERP_DOCKER_NETWORK)}`,
    "--restart unless-stopped",
    ...mailServiceHostFlags(info),
    ...mailServiceEnvFlags(info),
    `-e MAIL_WORKER_CONCURRENCY=${shellEscape(String(info.workerConcurrency ?? 4))}`,
    shellEscape(info.imageTag),
    "node dist/worker.js",
  ].join(" ");
}

export async function launchDockerMailServiceContainer(info: DockerMailServiceInfo): Promise<void> {
  await execAsync(`docker rm -f ${shellEscape(info.serviceContainerName)}`, { timeout: 15000 }).catch(
    () => undefined,
  );
  await ensureEasyErpDockerNetwork();
  await execAsync(buildMailServiceDockerRunCommand(info), { timeout: 90000 });
}

export async function launchDockerMailWorkerContainer(info: DockerMailServiceInfo): Promise<void> {
  await execAsync(`docker rm -f ${shellEscape(info.workerContainerName)}`, { timeout: 15000 }).catch(
    () => undefined,
  );
  await ensureEasyErpDockerNetwork();
  await execAsync(buildMailWorkerDockerRunCommand(info), { timeout: 90000 });
}

export async function stopMailServiceContainers(info: {
  serviceContainerName: string;
  workerContainerName: string;
}): Promise<void> {
  await execAsync(`docker rm -f ${shellEscape(info.serviceContainerName)}`, { timeout: 20000 }).catch(
    () => undefined,
  );
  await execAsync(`docker rm -f ${shellEscape(info.workerContainerName)}`, { timeout: 20000 }).catch(
    () => undefined,
  );
}

/** Wartet, bis die interne Mail-Service-API /health beantwortet. */
export async function waitForMailServiceReady(options: { port: number }): Promise<void> {
  const maxAttempts = 60;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(`http://127.0.0.1:${options.port}/health`, {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) return;
    } catch {
      // Noch nicht bereit – weiter warten.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Mail service container did not become ready in time.");
}

/**
 * Produktion provisioniert LiveKit ausschließlich über dieses versionierte
 * Shell-Gateway. Es rendert die Webhook-Runtime-YAML und führt den
 * rollbackfähigen Containerwechsel aus; ein paralleler TS-Create-Pfad ist
 * absichtlich nicht vorhanden.
 */
export const LIVEKIT_PRODUCTION_PROVISIONER =
  "scripts/prod/ensure-livekit.sh";

/** Signaling-HTTP-Status, die Readiness anzeigen (2xx, 401, 404). */
export function isLivekitReadyHttpStatus(status: number): boolean {
  if (status >= 200 && status < 300) return true;
  if (status === 401 || status === 404) return true;
  return false;
}

/** Wartet, bis der LiveKit-Signaling-Port auf Loopback antwortet. */
export async function waitForLivekitReady(port: number): Promise<void> {
  const maxAttempts = 60;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/`, {
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      });
      if (isLivekitReadyHttpStatus(res.status)) {
        return;
      }
    } catch {
      // Noch nicht bereit – weiter warten.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("LiveKit container did not become ready in time.");
}
