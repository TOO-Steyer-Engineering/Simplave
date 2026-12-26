import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  MissingDatabaseConfigError,
  normalizeDatabaseApiUrl,
  type DatabaseProvider,
  type PublicDatabaseConfig,
  type SelfHostedDockerPublicInfo,
  type DatabaseSchemaInstallationPhase,
  type DatabaseSchemaState,
  type DatabaseRuntimeSettings,
  type DatabaseConfigSource,
} from "./config";

export type { DatabaseProvider } from "./config";
import { getLocalDatabaseMigrationInventory } from "./migration-catalog";
import { countPendingFromInstalledVersion } from "./pending-migrations";
import {
  buildAnonAccessToken,
  buildServiceRoleAccessToken,
} from "@/lib/runtime/jwt.server";

type StoredDatabaseConfig = {
  url?: string | null;
  anonKey?: string | null;
  serviceRoleKey?: string | null;
  databaseUrl?: string | null;
  updatedAt?: string | null;
  schema?: StoredDatabaseSchemaStatus | null;
};

type StoredDatabaseSchemaStatus = {
  state?: DatabaseSchemaState | null;
  installedVersion?: string | null;
  appliedMigrationCount?: number | null;
  lastRunAt?: string | null;
  lastError?: string | null;
  installation?: StoredDatabaseSchemaInstallationStatus | null;
};

type StoredDatabaseSchemaInstallationStatus = {
  active?: boolean | null;
  phase?: DatabaseSchemaInstallationPhase | null;
  message?: string | null;
  startedAt?: string | null;
  updatedAt?: string | null;
  completedAt?: string | null;
  totalMigrations?: number | null;
  completedMigrations?: number | null;
  currentMigrationName?: string | null;
  currentMigrationVersion?: string | null;
  lastAppliedVersion?: string | null;
};

type StoredRuntimeConfig = {
  /** Aktueller Block in runtime-config.json (Schreibziel). */
  database?: StoredDatabaseConfig | null;
  /** Legacy-Schlüssel — wird beim Lesen mit `database` zusammengeführt. */
  supabase?: StoredDatabaseConfig | null;
  defaultLocale?: string | null;
  databaseProvider?: DatabaseProvider | null;
  selfHostedDocker?: StoredSelfHostedDockerConfig | null;
  selfHostedStack?: StoredSelfHostedStackConfig | null;
  ai?: StoredAiRuntimeConfig | null;
  n8n?: StoredN8nConfig | null;
  nodered?: StoredNodeRedConfig | null;
  mail?: StoredMailServiceConfig | null;
  files?: StoredFilesConfig | null;
  systemMail?: StoredSystemMailConfig | null;
  webPush?: StoredWebPushConfig | null;
  monitoring?: StoredMonitoringConfig | null;
};

/**
 * SMTP für Systemmails (Passwort vergessen, Einladungen). Unabhängig von den
 * Postfächern der Benutzer; das Passwort bleibt in runtime-config.json (chmod 600).
 */
export type StoredSystemMailConfig = {
  host?: string | null;
  port?: number | null;
  /** true = TLS ab Verbindungsaufbau (Port 465), false = STARTTLS (587). */
  secure?: boolean | null;
  user?: string | null;
  password?: string | null;
  fromAddress?: string | null;
  fromName?: string | null;
};

/** VAPID-Schlüssel für Web Push; einmal erzeugt, damit angemeldete Geräte gültig bleiben. */
/** Überwachung: Diagnose-Zugang (nur Hash des Tokens) und Testpostfach für die Versandprüfung. */
export type StoredMonitoringConfig = {
  diagTokenHash?: string | null;
  diagTokenCreatedAt?: string | null;
  smokeTenantId?: string | null;
  smokeAccountId?: string | null;
  lastSmoke?: {
    at: string;
    ok: boolean;
    status: string;
    error: string | null;
    ms: number;
  } | null;
};

export type StoredWebPushConfig = {
  publicKey?: string | null;
  privateKey?: string | null;
};

/**
 * Dateiablage (oCIS). Der private Signaturschluessel des OIDC-Anbieters bleibt
 * serverseitig in data/runtime-config.json (chmod 600) und verlaesst den
 * Server nie -- ausgeliefert wird nur der oeffentliche Teil ueber JWKS.
 */
export type StoredFilesConfig = {
  enabled?: boolean | null;
  containerName?: string | null;
  imageTag?: string | null;
  /** Externe https-URL des oCIS-Dienstes (OCIS_URL). */
  externalUrl?: string | null;
  /** Externe URL von EasyERP -- byte-identisch zum iss-Claim. */
  issuerUrl?: string | null;
  /** Erwarteter aud-Claim; Wert aus Task 1. */
  audience?: string | null;
  signingKeyPrivatePem?: string | null;
  signingKeyPublicPem?: string | null;
  signingKeyId?: string | null;
  startedAt?: string | null;
};

/**
 * Mail-Service (easyerp-mail-service/-worker). Secrets (Credentials-Key fuer
 * AES-256-GCM, interner API-Token, DB-Passwort der Least-Privilege-Rolle
 * mail_service) bleiben serverseitig in data/runtime-config.json (chmod 600).
 */
export type StoredMailServiceConfig = {
  enabled?: boolean | null;
  serviceContainerName?: string | null;
  workerContainerName?: string | null;
  imageTag?: string | null;
  /** Interner HTTP-Port des Mail-Service (loopback-only). */
  port?: number | null;
  /** 32-Byte-Key (hex) fuer AES-256-GCM-Verschluesselung von Mail-Credentials. */
  credentialsKey?: string | null;
  /** Bearer-Token fuer die interne Service-API (Next.js -> mail-service). */
  serviceToken?: string | null;
  /** Passwort der DB-Rolle mail_service (Least-Privilege, nur Schema mail). */
  dbRolePassword?: string | null;
  startedAt?: string | null;
  /**
   * OAuth-App-Registrierungen fuer "Mit Microsoft/Google verbinden".
   * Einmalig vom Betreiber/Hersteller hinterlegt (eine Multi-Tenant-App je
   * Provider); Mandanten klicken danach nur noch auf Verbinden + Zustimmen.
   */
  microsoftOAuth?: MailOAuthAppConfig | null;
  googleOAuth?: MailOAuthAppConfig | null;
};

export type MailOAuthAppConfig = {
  clientId?: string | null;
  clientSecret?: string | null;
  /** Microsoft: "common" | "organizations" | konkrete Tenant-ID. Google: ignoriert. */
  tenant?: string | null;
};

/**
 * Node-RED-Automations-Engine (Nachfolger des n8n-Bausteins, Apache-2.0).
 * Secrets (Credential-Secret, API-Token, Admin-API-Token) bleiben serverseitig
 * in data/runtime-config.json (chmod 600) und verlassen den Server nie.
 */
export type StoredNodeRedConfig = {
  enabled?: boolean | null;
  containerName?: string | null;
  imageTag?: string | null;
  port?: number | null;
  /** credentialSecret in settings.js – muss über Recreates stabil bleiben. */
  credentialSecret?: string | null;
  /**
   * Bearer-Token, mit dem das EasyERP-Node-Paket (node-red-contrib-easyerp)
   * die Automations-HTTP-API (/api/automations-api/*) aufruft.
   */
  apiToken?: string | null;
  startedAt?: string | null;
};

/**
 * Optionaler n8n-Automations-Baustein. Secrets (Encryption-Key, DB-Passwort der
 * Least-Privilege-Rolle) bleiben serverseitig in data/runtime-config.json
 * (chmod 600) und verlassen den Server nie.
 */
export type StoredN8nConfig = {
  enabled?: boolean | null;
  containerName?: string | null;
  imageTag?: string | null;
  port?: number | null;
  /** N8N_ENCRYPTION_KEY – muss über Container-Recreates hinweg stabil bleiben. */
  encryptionKey?: string | null;
  /** Passwort der DB-Rolle n8n_automation (Least-Privilege). */
  dbRolePassword?: string | null;
  /**
   * Vorab provisioniertes n8n-Owner-Konto. n8n erzwingt seit 2.x ein Owner-Konto
   * (Setup-Wizard lässt sich nicht abschalten). EasyERP legt es beim Start
   * automatisch an; der Auth-Proxy meldet den Admin damit transparent an, sodass
   * kein Setup-/Login-Screen erscheint. Secrets bleiben serverseitig.
   */
  ownerEmail?: string | null;
  ownerPassword?: string | null;
  /**
   * Bearer-Token, mit dem das eingebettete n8n (Node-Paket n8n-nodes-easyerp)
   * die EasyERP-Automations-HTTP-API (/api/automations-api/*) aufruft. Wird beim
   * Start generiert und als ENV in den Container injiziert. Serverseitiges Secret.
   */
  apiToken?: string | null;
  startedAt?: string | null;
};

export type StoredAiRuntimeConfig = {
  enabled?: boolean | null;
  baseUrl?: string | null;
  model?: string | null;
  apiKey?: string | null;
  timeoutMs?: number | null;
  updatedAt?: string | null;
};

export type StoredSelfHostedDockerConfig = {
  containerName?: string | null;
  imageTag?: string | null;
  port?: number | null;
  databaseName?: string | null;
  username?: string | null;
  password?: string | null;
  startedAt?: string | null;
};

export type StoredSelfHostedStackConfig = {
  jwtSecret?: string | null;
  // PostgREST
  postgrestContainer?: string | null;
  postgrestImage?: string | null;
  postgrestPort?: number | null;
  // GoTrue
  gotrueContainer?: string | null;
  gotrueImage?: string | null;
  gotruePort?: number | null;
  // Storage API
  storageContainer?: string | null;
  storageImage?: string | null;
  storagePort?: number | null;
  siteUrl?: string | null;
  startedAt?: string | null;
};

const RUNTIME_CONFIG_PATH = path.join(process.cwd(), "data", "runtime-config.json");

/** Kurzlebig im Dev — proxy.ts ruft getDatabaseRuntimeSettings() pro Navigation auf. */
const RUNTIME_SETTINGS_CACHE_TTL_MS =
  process.env.NODE_ENV === "development" ? 10_000 : 2_000;
let runtimeSettingsCache: {
  value: DatabaseRuntimeSettings;
  expiresAt: number;
  configMtimeMs: number;
} | null = null;

function clearRuntimeSettingsCache(): void {
  runtimeSettingsCache = null;
}

function normalizeString(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeNonNegativeInteger(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

function normalizeSchemaState(value: unknown): DatabaseSchemaState | null {
  if (value === "pending" || value === "installed" || value === "error") {
    return value;
  }
  return null;
}

function normalizeBoolean(value: unknown) {
  return value === true;
}

function normalizeInstallationPhase(value: unknown): DatabaseSchemaInstallationPhase | null {
  if (
    value === "idle" ||
    value === "saving_config" ||
    value === "connecting" ||
    value === "installing" ||
    value === "completed" ||
    value === "error"
  ) {
    return value;
  }
  return null;
}

async function readStoredRuntimeConfig(): Promise<StoredRuntimeConfig> {
  if (!existsSync(RUNTIME_CONFIG_PATH)) {
    return {};
  }

  try {
    const raw = await readFile(RUNTIME_CONFIG_PATH, "utf8");
    const parsed = JSON.parse(raw) as StoredRuntimeConfig;
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

async function writeStoredRuntimeConfig(config: StoredRuntimeConfig) {
  await mkdir(path.dirname(RUNTIME_CONFIG_PATH), { recursive: true });
  await writeFile(RUNTIME_CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`, "utf8");
  clearRuntimeSettingsCache();
}

/** Liest DB-Runtime aus `database` oder Legacy-Block `supabase`. */
function readStoredDatabaseConfig(stored: StoredRuntimeConfig): StoredDatabaseConfig {
  return stored.database ?? stored.supabase ?? {};
}

function getEnvDatabaseConfig() {
  // Bevorzugt die neutralen DATA_API_*-Variablen. Die alten SUPABASE_*-Namen
  // bleiben als Fallback erhalten, damit bestehende Installationen weiterlaufen.
  return {
    url: normalizeString(
      process.env.DATA_API_URL ??
        process.env.NEXT_PUBLIC_DATA_API_URL ??
        process.env.NEXT_PUBLIC_SUPABASE_URL ??
        process.env.SUPABASE_URL,
    ),
    anonKey: normalizeString(
      process.env.DATA_API_ANON_KEY ??
        process.env.NEXT_PUBLIC_DATA_API_ANON_KEY ??
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
    serviceRoleKey: normalizeString(
      process.env.DATA_API_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY,
    ),
  };
}

export function getRuntimeConfigPath() {
  return RUNTIME_CONFIG_PATH;
}

const ALLOWED_LOCALES = ["de", "en", "es", "it", "nl", "ru", "pl", "fr"] as const;
type AllowedLocale = (typeof ALLOWED_LOCALES)[number];

function coerceLocale(value: unknown): AllowedLocale | null {
  if (typeof value !== "string") return null;
  const lower = value.toLowerCase();
  return (ALLOWED_LOCALES as readonly string[]).includes(lower)
    ? (lower as AllowedLocale)
    : null;
}

export async function getRuntimeDefaultLocale(): Promise<AllowedLocale | null> {
  const stored = await readStoredRuntimeConfig();
  return coerceLocale(stored.defaultLocale);
}

export async function setRuntimeDefaultLocale(locale: string) {
  const next = coerceLocale(locale);
  if (!next) return;
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, defaultLocale: next });
}

export async function getRuntimeDatabaseProvider(): Promise<DatabaseProvider> {
  const stored = await readStoredRuntimeConfig();
  if (stored.databaseProvider === "postgres" || stored.databaseProvider === "self_hosted") {
    return stored.databaseProvider;
  }
  return "supabase";
}

export async function setRuntimeDatabaseProvider(provider: DatabaseProvider) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, databaseProvider: provider });
}

export async function getRuntimeSelfHostedDockerConfig(): Promise<StoredSelfHostedDockerConfig | null> {
  const stored = await readStoredRuntimeConfig();
  return stored.selfHostedDocker ?? null;
}

export async function getRuntimeAiConfig(): Promise<StoredAiRuntimeConfig | null> {
  const stored = await readStoredRuntimeConfig();
  return stored.ai ?? null;
}

/**
 * Persistiert die KI-Konfiguration im `ai`-Block von runtime-config.json.
 * Wird vom Setup-Schritt 2 (lokales LLM / Ollama) genutzt. Der Lese-Pfad
 * liegt in src/lib/ai/ai-config.ts (Runtime-Config > Environment).
 */
export async function saveAiRuntimeSettings(input: {
  enabled: boolean;
  baseUrl?: string | null;
  model?: string | null;
  apiKey?: string | null;
  timeoutMs?: number | null;
}) {
  const current = await readStoredRuntimeConfig();
  const previous = current.ai ?? {};
  const next: StoredAiRuntimeConfig = {
    enabled: input.enabled,
    baseUrl: normalizeString(input.baseUrl) ?? previous.baseUrl ?? null,
    model: normalizeString(input.model) ?? previous.model ?? null,
    apiKey: normalizeString(input.apiKey) ?? previous.apiKey ?? null,
    timeoutMs:
      typeof input.timeoutMs === "number" && Number.isFinite(input.timeoutMs)
        ? input.timeoutMs
        : (previous.timeoutMs ?? null),
    updatedAt: new Date().toISOString(),
  };
  await writeStoredRuntimeConfig({ ...current, ai: next });
}

export async function setRuntimeSelfHostedDockerConfig(
  config: StoredSelfHostedDockerConfig | null,
) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, selfHostedDocker: config });
}

export async function getDatabaseRuntimeSettings(): Promise<DatabaseRuntimeSettings> {
  const now = Date.now();
  let configMtimeMs = 0;
  try {
    if (existsSync(RUNTIME_CONFIG_PATH)) {
      configMtimeMs = (await stat(RUNTIME_CONFIG_PATH)).mtimeMs;
    }
  } catch {
    configMtimeMs = 0;
  }
  if (
    runtimeSettingsCache &&
    now < runtimeSettingsCache.expiresAt &&
    runtimeSettingsCache.configMtimeMs === configMtimeMs
  ) {
    return runtimeSettingsCache.value;
  }

  const value = await buildDatabaseRuntimeSettings();
  runtimeSettingsCache = {
    value,
    expiresAt: now + RUNTIME_SETTINGS_CACHE_TTL_MS,
    configMtimeMs,
  };
  return value;
}

async function buildDatabaseRuntimeSettings(): Promise<DatabaseRuntimeSettings> {
  const stored = await readStoredRuntimeConfig();
  const storedDatabase = readStoredDatabaseConfig(stored);
  const storedSchema = storedDatabase.schema ?? {};
  const storedSelfHosted = stored.selfHostedDocker ?? null;
  const envDatabase = getEnvDatabaseConfig();
  const localMigrations = await getLocalDatabaseMigrationInventory();
  const latestLocalVersion = localMigrations.at(-1)?.version ?? null;

  const storedUrl = normalizeString(storedDatabase.url);
  const storedAnonKey = normalizeString(storedDatabase.anonKey);
  const storedServiceRoleKey = normalizeString(storedDatabase.serviceRoleKey);
  const storedDatabaseUrl = normalizeString(storedDatabase.databaseUrl);

  const source: DatabaseConfigSource =
    storedUrl || storedAnonKey || storedServiceRoleKey || storedDatabaseUrl
      ? "runtime"
      : envDatabase.url || envDatabase.anonKey || envDatabase.serviceRoleKey
        ? "env"
        : null;

  const urlRaw = storedUrl ?? envDatabase.url;
  const url = urlRaw ? normalizeDatabaseApiUrl(urlRaw) : null;
  let anonKey = storedAnonKey ?? envDatabase.anonKey;
  let serviceRoleKey = storedServiceRoleKey ?? envDatabase.serviceRoleKey;
  const databaseUrl = storedDatabaseUrl;
  const databaseUrlConfigured = Boolean(databaseUrl);

  const provider: DatabaseProvider =
    stored.databaseProvider === "postgres" ||
    stored.databaseProvider === "self_hosted" ||
    stored.databaseProvider === "supabase"
      ? stored.databaseProvider
      : "self_hosted";

  // Self-Hosted: Anon- und Service-Role-JWT werden aus dem Stack-Secret abgeleitet –
  // kein manueller Supabase-Cloud-Key mehr nötig.
  if (provider === "self_hosted") {
    const jwtSecret = normalizeString(stored.selfHostedStack?.jwtSecret);
    if (jwtSecret) {
      if (!anonKey) anonKey = buildAnonAccessToken(jwtSecret);
      if (!serviceRoleKey) serviceRoleKey = buildServiceRoleAccessToken(jwtSecret);
    }
  }

  const configured =
    provider === "self_hosted"
      ? Boolean(databaseUrl && storedSelfHosted?.containerName)
      : provider === "postgres"
        ? Boolean(databaseUrl)
        : Boolean(url && anonKey);
  const serviceConfigured = Boolean(url && serviceRoleKey);

  const selfHostedDocker: SelfHostedDockerPublicInfo | null =
    storedSelfHosted && (storedSelfHosted.containerName || storedSelfHosted.port)
      ? {
          containerName: normalizeString(storedSelfHosted.containerName) ?? "",
          imageTag: normalizeString(storedSelfHosted.imageTag) ?? "",
          port:
            typeof storedSelfHosted.port === "number" && Number.isFinite(storedSelfHosted.port)
              ? storedSelfHosted.port
              : null,
          databaseName: normalizeString(storedSelfHosted.databaseName) ?? "",
          username: normalizeString(storedSelfHosted.username) ?? "",
          startedAt: normalizeString(storedSelfHosted.startedAt),
        }
      : null;

  const storedInstalledVersion = normalizeString(storedSchema.installedVersion);
  const storedAppliedMigrationCount = normalizeNonNegativeInteger(storedSchema.appliedMigrationCount);
  const storedLastRunAt = normalizeString(storedSchema.lastRunAt);
  const storedLastError = normalizeString(storedSchema.lastError);
  const storedSchemaState = normalizeSchemaState(storedSchema.state);
  const storedInstallation = storedSchema.installation ?? null;
  const installationPhase = normalizeInstallationPhase(storedInstallation?.phase) ?? "idle";
  const installationActive = normalizeBoolean(storedInstallation?.active);

  const localVersions = localMigrations.map((migration) => migration.version);
  const pendingMigrationCount = countPendingFromInstalledVersion(
    localVersions,
    storedInstalledVersion,
  );

  const envFallbackReady = source === "env" && configured && !storedSchemaState;
  const schemaReady = latestLocalVersion === null || envFallbackReady || pendingMigrationCount === 0;
  const schemaState: DatabaseSchemaState = schemaReady
    ? "installed"
    : storedSchemaState === "error"
      ? "error"
      : "pending";

  return {
    url,
    anonKey,
    serviceRoleKey,
    databaseUrl,
    configured,
    serviceConfigured,
    databaseUrlConfigured,
    schemaReady,
    schemaStatus: {
      state: schemaState,
      ready: schemaReady,
      latestLocalVersion,
      installedVersion: envFallbackReady ? latestLocalVersion : storedInstalledVersion,
      appliedMigrationCount: envFallbackReady ? localVersions.length : storedAppliedMigrationCount,
      pendingMigrationCount: envFallbackReady ? 0 : pendingMigrationCount,
      lastRunAt: storedLastRunAt,
      lastError: schemaReady ? null : storedLastError,
      installation: storedInstallation
        ? {
            active: installationActive,
            phase:
              schemaReady && installationPhase === "error"
                ? "completed"
                : installationActive
                  ? installationPhase
                  : installationPhase === "error"
                    ? "error"
                    : installationPhase,
            message:
              schemaReady && installationPhase === "error"
                ? "Schema erfolgreich installiert."
                : normalizeString(storedInstallation.message),
            startedAt: normalizeString(storedInstallation.startedAt),
            updatedAt: normalizeString(storedInstallation.updatedAt),
            completedAt:
              schemaReady && installationPhase === "error"
                ? normalizeString(storedInstallation.completedAt) ??
                  normalizeString(storedInstallation.updatedAt)
                : normalizeString(storedInstallation.completedAt),
            totalMigrations: normalizeNonNegativeInteger(storedInstallation.totalMigrations),
            completedMigrations: normalizeNonNegativeInteger(storedInstallation.completedMigrations),
            currentMigrationName: normalizeString(storedInstallation.currentMigrationName),
            currentMigrationVersion: normalizeString(storedInstallation.currentMigrationVersion),
            lastAppliedVersion: normalizeString(storedInstallation.lastAppliedVersion),
          }
        : null,
    },
    source,
    updatedAt: normalizeString(storedDatabase.updatedAt),
    provider,
    selfHostedDocker,
  };
}

/**
 * Soll der Nutzer in den Datenbank-Einrichtungsassistenten (/configure/database)
 * umgeleitet werden?
 *
 * Nur dann, wenn die Datenbank wirklich noch nicht benutzbar ist:
 *  - sie ist gar nicht konfiguriert, ODER
 *  - es wurde noch nie ein Schema installiert (keine installedVersion).
 *
 * Wichtig: Sobald einmal ein Schema installiert wurde, dürfen *neuere lokale
 * Migrationsdateien* den Nutzer NICHT mehr aus einer ansonsten funktionierenden
 * Datenbank aussperren. Andernfalls landet man nach jedem harten Reload wieder
 * im Setup-Assistenten, sobald der Entwickler eine neue Migration hinzufügt
 * (schemaReady kippt dann auf false, obwohl die DB läuft). Ausstehende
 * Migrationen bleiben in den Einstellungen sichtbar und installierbar.
 */
export function requiresDatabaseSetup(settings: DatabaseRuntimeSettings): boolean {
  if (!settings.configured) return true;
  if (settings.schemaReady) return false;
  return !settings.schemaStatus.installedVersion;
}

export async function getPublicDatabaseRuntimeConfig(): Promise<PublicDatabaseConfig | null> {
  const settings = await getDatabaseRuntimeSettings();
  if (!settings.url || !settings.anonKey || !settings.source) return null;

  return {
    url: settings.url,
    anonKey: settings.anonKey,
    source: settings.source,
  };
}

export async function requirePublicDatabaseRuntimeConfig() {
  const config = await getPublicDatabaseRuntimeConfig();
  if (!config) {
    throw new MissingDatabaseConfigError(
      "Database API URL and anon key are not configured yet."
    );
  }
  return config;
}

export async function requireServiceDatabaseRuntimeConfig() {
  const settings = await getDatabaseRuntimeSettings();
  if (!settings.url || !settings.serviceRoleKey) {
    throw new MissingDatabaseConfigError(
      "Database API URL and service role key are not configured yet."
    );
  }
  return {
    url: settings.url,
    serviceRoleKey: settings.serviceRoleKey,
  };
}

export async function getRuntimeSelfHostedStackConfig(): Promise<StoredSelfHostedStackConfig | null> {
  const stored = await readStoredRuntimeConfig();
  return stored.selfHostedStack ?? null;
}

export async function setRuntimeSelfHostedStackConfig(
  config: StoredSelfHostedStackConfig | null,
) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, selfHostedStack: config });
}

export async function getRuntimeN8nConfig(): Promise<StoredN8nConfig | null> {
  const stored = await readStoredRuntimeConfig();
  return stored.n8n ?? null;
}

export async function setRuntimeN8nConfig(config: StoredN8nConfig | null) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, n8n: config });
}

export async function getRuntimeNodeRedConfig(): Promise<StoredNodeRedConfig | null> {
  const stored = await readStoredRuntimeConfig();
  return stored.nodered ?? null;
}

export async function setRuntimeNodeRedConfig(config: StoredNodeRedConfig | null) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, nodered: config });
}

export async function getRuntimeMailServiceConfig(): Promise<StoredMailServiceConfig | null> {
  const stored = await readStoredRuntimeConfig();
  return stored.mail ?? null;
}

export async function setRuntimeMailServiceConfig(config: StoredMailServiceConfig | null) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, mail: config });
}

export async function getRuntimeSystemMailConfig(): Promise<StoredSystemMailConfig | null> {
  const stored = await readStoredRuntimeConfig();
  return stored.systemMail ?? null;
}

export async function setRuntimeSystemMailConfig(config: StoredSystemMailConfig | null) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, systemMail: config });
}

export async function getRuntimeWebPushConfig(): Promise<StoredWebPushConfig | null> {
  const stored = await readStoredRuntimeConfig();
  return stored.webPush ?? null;
}

export async function setRuntimeWebPushConfig(config: StoredWebPushConfig | null) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, webPush: config });
}

export async function getRuntimeMonitoringConfig(): Promise<StoredMonitoringConfig> {
  const stored = await readStoredRuntimeConfig();
  return stored.monitoring ?? {};
}

export async function updateRuntimeMonitoringConfig(patch: Partial<StoredMonitoringConfig>) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, monitoring: { ...(current.monitoring ?? {}), ...patch } });
}

export async function getRuntimeFilesConfig(): Promise<StoredFilesConfig | null> {
  const stored = await readStoredRuntimeConfig();
  return stored.files ?? null;
}

export async function setRuntimeFilesConfig(config: StoredFilesConfig | null) {
  const current = await readStoredRuntimeConfig();
  await writeStoredRuntimeConfig({ ...current, files: config });
}

/** OAuth-App fuer Microsoft/Google in runtime-config.json (mail-Block) speichern. */
export async function saveMailOAuthRuntimeSettings(
  provider: "microsoft" | "google",
  input: { clientId: string; clientSecret: string; tenant?: string | null },
) {
  const current = (await getRuntimeMailServiceConfig()) ?? {};
  const oauthBlock: MailOAuthAppConfig = {
    clientId: normalizeString(input.clientId),
    clientSecret: normalizeString(input.clientSecret),
    tenant: provider === "microsoft" ? (normalizeString(input.tenant) ?? "common") : null,
  };
  await setRuntimeMailServiceConfig({
    ...current,
    ...(provider === "microsoft"
      ? { microsoftOAuth: oauthBlock }
      : { googleOAuth: oauthBlock }),
  });
}

/**
 * Liefert die Hosts/Ports, an die der Next.js-Reverse-Proxy unter
 * /api/database/{auth,rest}/v1/* (bzw. Legacy /api/supabase) weiterleitet. Liefert `null`, wenn der
 * Self-Hosted-Stack noch nicht eingerichtet wurde.
 */
export async function getDatabaseSelfHostedRoutingConfig(): Promise<
  | {
      gotrueUrl: string;
      postgrestUrl: string;
      storageUrl: string;
    }
  | null
> {
  const stack = await getRuntimeSelfHostedStackConfig();
  if (!stack || !stack.gotruePort || !stack.postgrestPort || !stack.storagePort) return null;
  return {
    gotrueUrl: `http://127.0.0.1:${stack.gotruePort}`,
    postgrestUrl: `http://127.0.0.1:${stack.postgrestPort}`,
    storageUrl: `http://127.0.0.1:${stack.storagePort}`,
  };
}

function resolvePersistedDatabaseKeys(
  current: StoredRuntimeConfig,
  currentDatabase: StoredDatabaseConfig,
  input: { anonKey: string; serviceRoleKey?: string | null },
): { anonKey: string | null; serviceRoleKey: string | null } {
  const storedAnonKey = normalizeString(currentDatabase.anonKey);
  const storedServiceRoleKey = normalizeString(currentDatabase.serviceRoleKey);
  let anonKey = normalizeString(input.anonKey) ?? storedAnonKey;
  let serviceRoleKey = normalizeString(input.serviceRoleKey) ?? storedServiceRoleKey;

  if (current.databaseProvider === "self_hosted") {
    const jwtSecret = normalizeString(current.selfHostedStack?.jwtSecret);
    if (jwtSecret) {
      if (!anonKey) anonKey = buildAnonAccessToken(jwtSecret);
      if (!serviceRoleKey) serviceRoleKey = buildServiceRoleAccessToken(jwtSecret);
    }
  }

  return { anonKey, serviceRoleKey };
}

export async function saveDatabaseRuntimeSettings(input: {
  url: string;
  anonKey: string;
  serviceRoleKey?: string | null;
  databaseUrl?: string | null;
  schema?: StoredDatabaseSchemaStatus | null;
}) {
  const current = await readStoredRuntimeConfig();
  const currentDatabase = readStoredDatabaseConfig(current);
  const { anonKey, serviceRoleKey } = resolvePersistedDatabaseKeys(current, currentDatabase, input);

  const urlStored = normalizeString(input.url);
  const { supabase: _legacySupabase, ...currentWithoutLegacy } = current;
  const nextConfig: StoredRuntimeConfig = {
    ...currentWithoutLegacy,
    database: {
      url: urlStored ? normalizeDatabaseApiUrl(urlStored) : null,
      anonKey,
      serviceRoleKey,
      databaseUrl: normalizeString(input.databaseUrl),
      updatedAt: new Date().toISOString(),
      schema:
        input.schema === undefined
          ? currentDatabase.schema ?? null
          : input.schema
            ? {
                state: normalizeSchemaState(input.schema.state),
                installedVersion: normalizeString(input.schema.installedVersion),
                appliedMigrationCount: normalizeNonNegativeInteger(input.schema.appliedMigrationCount),
                lastRunAt: normalizeString(input.schema.lastRunAt),
                lastError: normalizeString(input.schema.lastError),
                installation:
                  input.schema.installation === undefined
                    ? currentDatabase.schema?.installation ?? null
                    : input.schema.installation
                      ? {
                          active: normalizeBoolean(input.schema.installation.active),
                          phase: normalizeInstallationPhase(input.schema.installation.phase),
                          message: normalizeString(input.schema.installation.message),
                          startedAt: normalizeString(input.schema.installation.startedAt),
                          updatedAt: normalizeString(input.schema.installation.updatedAt),
                          completedAt: normalizeString(input.schema.installation.completedAt),
                          totalMigrations: normalizeNonNegativeInteger(input.schema.installation.totalMigrations),
                          completedMigrations: normalizeNonNegativeInteger(input.schema.installation.completedMigrations),
                          currentMigrationName: normalizeString(input.schema.installation.currentMigrationName),
                          currentMigrationVersion: normalizeString(input.schema.installation.currentMigrationVersion),
                          lastAppliedVersion: normalizeString(input.schema.installation.lastAppliedVersion),
                        }
                      : null,
              }
            : null,
    },
  };

  await writeStoredRuntimeConfig(nextConfig);
}

export function maskSecret(value: string | null | undefined) {
  if (!value) return "";
  if (value.length <= 8) return "*".repeat(value.length);
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

export function maskConnectionString(value: string | null | undefined) {
  if (!value) return "";

  try {
    const parsed = new URL(value);
    const username = parsed.username ? decodeURIComponent(parsed.username) : "postgres";
    const databaseName = parsed.pathname.replace(/^\/+/, "") || "postgres";
    return `${parsed.protocol}//${username}:****@${parsed.host}/${databaseName}`;
  } catch {
    return maskSecret(value);
  }
}

export async function updateDatabaseRuntimeInstallationStatus(
  installation: StoredDatabaseSchemaInstallationStatus | null,
) {
  const current = await readStoredRuntimeConfig();
  const currentDatabase = readStoredDatabaseConfig(current);
  const { supabase: _legacySupabase, ...currentWithoutLegacy } = current;
  const nextConfig: StoredRuntimeConfig = {
    ...currentWithoutLegacy,
    database: {
      ...currentDatabase,
      schema: {
        ...(currentDatabase.schema ?? {}),
        installation:
          installation === null
            ? null
            : {
                active: normalizeBoolean(installation.active),
                phase: normalizeInstallationPhase(installation.phase),
                message: normalizeString(installation.message),
                startedAt: normalizeString(installation.startedAt),
                updatedAt: normalizeString(installation.updatedAt),
                completedAt: normalizeString(installation.completedAt),
                totalMigrations: normalizeNonNegativeInteger(installation.totalMigrations),
                completedMigrations: normalizeNonNegativeInteger(installation.completedMigrations),
                currentMigrationName: normalizeString(installation.currentMigrationName),
                currentMigrationVersion: normalizeString(installation.currentMigrationVersion),
                lastAppliedVersion: normalizeString(installation.lastAppliedVersion),
              },
      },
    },
  };

  await writeStoredRuntimeConfig(nextConfig);
}
