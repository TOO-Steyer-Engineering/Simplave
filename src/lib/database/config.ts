export const RUNTIME_PUBLIC_CONFIG_WINDOW_KEY = "__easyErpRuntimeConfig";

/**
 * Datenbank-Betriebsmodus der On-Premise-Installation.
 *
 * - `self_hosted`: Empfohlener Standard. Lokaler Docker-Stack (Postgres + Auth + REST + Storage).
 * - `postgres`: Eigener/externer Postgres-Server, optional mit kompatiblem REST-Endpoint.
 * - `supabase`: Legacy. Frühere Supabase-Cloud-Anbindung. Wird Kunden nicht mehr zur Auswahl
 *   angeboten und nur noch für die Abwärtskompatibilität bestehender Installationen (sowie den
 *   Env-Fallback `DATA_API_URL`/`NEXT_PUBLIC_SUPABASE_URL`) gelesen.
 */
export type DatabaseProvider = "self_hosted" | "postgres" | "supabase";

export type DatabaseConfigSource = "runtime" | "env" | null;

export type PublicDatabaseConfig = {
  url: string;
  anonKey: string;
  source: Exclude<DatabaseConfigSource, null>;
};

export type DatabaseSchemaState = "pending" | "installed" | "error";

export type DatabaseSchemaInstallationPhase =
  | "idle"
  | "saving_config"
  | "connecting"
  | "installing"
  | "completed"
  | "error";

export type DatabaseSchemaInstallationStatus = {
  active: boolean;
  phase: DatabaseSchemaInstallationPhase;
  message: string | null;
  startedAt: string | null;
  updatedAt: string | null;
  completedAt: string | null;
  totalMigrations: number;
  completedMigrations: number;
  currentMigrationName: string | null;
  currentMigrationVersion: string | null;
  lastAppliedVersion: string | null;
};

export type DatabaseSchemaStatus = {
  state: DatabaseSchemaState;
  ready: boolean;
  latestLocalVersion: string | null;
  installedVersion: string | null;
  appliedMigrationCount: number;
  pendingMigrationCount: number;
  lastRunAt: string | null;
  lastError: string | null;
  installation: DatabaseSchemaInstallationStatus | null;
};

export type SelfHostedDockerPublicInfo = {
  containerName: string;
  imageTag: string;
  port: number | null;
  databaseName: string;
  username: string;
  startedAt: string | null;
};

export type DatabaseRuntimeSettings = {
  url: string | null;
  anonKey: string | null;
  serviceRoleKey: string | null;
  databaseUrl: string | null;
  configured: boolean;
  serviceConfigured: boolean;
  databaseUrlConfigured: boolean;
  schemaReady: boolean;
  schemaStatus: DatabaseSchemaStatus;
  source: DatabaseConfigSource;
  updatedAt: string | null;
  provider: DatabaseProvider;
  selfHostedDocker: SelfHostedDockerPublicInfo | null;
};

/**
 * Einheitliche öffentliche Supabase-URL für Server und Browser.
 * - Entfernt trailing slashes (vermeidet doppelte Pfade in REST/Auth).
 * - Ersetzt Hostname `localhost` durch `127.0.0.1`, damit Browser/Node nicht über IPv6 (::1)
 *   zu verbinden versuchen, während der lokale Stack nur auf IPv4 lauscht (häufige Ursache für „Failed to fetch“ / AuthRetryableFetchError).
 */
const DATABASE_API_PROXY_PATHS = ["/api/database", "/api/supabase"] as const;

function isDotLocalhostHostname(hostname: string): boolean {
  return hostname.endsWith(".localhost");
}

function isLoopbackHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "host.docker.internal" ||
    hostname === "0.0.0.0" ||
    isDotLocalhostHostname(hostname)
  );
}

/** Interner HTTP-Port der App (z. B. 3500 im Dev-Simulator statt 18035 am Host). */
function resolveInternalHttpPort(): string | null {
  const fromEnv = (
    process.env.PORT ??
    process.env.EASYERP_INTERNAL_HTTP_PORT ??
    ""
  ).trim();
  return fromEnv || null;
}

export function normalizeDatabaseApiUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, "");
  try {
    const u = new URL(trimmed);
    const wasDotLocalhost = isDotLocalhostHostname(u.hostname);
    // IPv4: localhost / Docker-Host / *.localhost → 127.0.0.1 (Node im Container
    // kann easyerp.localhost o. ä. nicht auflösen → „fetch failed“ bei Auth/REST).
    if (
      u.hostname === "localhost" ||
      u.hostname === "host.docker.internal" ||
      u.hostname === "0.0.0.0" ||
      wasDotLocalhost
    ) {
      u.hostname = "127.0.0.1";
    }
    if (u.hostname === "::1") {
      u.hostname = "127.0.0.1";
    }
    if (wasDotLocalhost) {
      const internalPort = resolveInternalHttpPort();
      if (internalPort) {
        u.port = internalPort;
      }
    }
    return u.toString().replace(/\/+$/, "");
  } catch {
    return trimmed;
  }
}

/** @internal Test-Helfer */
export function isLoopbackLikeDatabaseHostname(hostname: string): boolean {
  return isLoopbackHostname(hostname);
}

function isDatabaseApiProxyPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return DATABASE_API_PROXY_PATHS.some(
    (proxyPath) => path === proxyPath || path.endsWith(proxyPath),
  );
}

/**
 * Browser-Client: Proxy-URL immer über das aktuelle Seiten-Origin ansprechen.
 * Verhindert Cross-Origin-Fetches (z. B. Seite auf localhost:3000, Config auf 127.0.0.1:3000),
 * die beim Token-Refresh zu „Failed to fetch“ führen.
 */
export function resolveBrowserDatabaseApiUrl(configUrl: string): string {
  const normalized = normalizeDatabaseApiUrl(configUrl);
  if (typeof window === "undefined") return normalized;

  try {
    const configured = new URL(normalized);
    if (!isDatabaseApiProxyPath(configured.pathname)) {
      return normalized;
    }
    const path = configured.pathname.replace(/\/+$/, "") || "/";
    return `${window.location.origin}${path}`;
  } catch {
    return normalized;
  }
}

/**
 * Name des Auth-Token-Cookies/Storage-Keys. MUSS server- und browserseitig identisch sein.
 * @supabase/ssr leitet ihn sonst aus dem jeweiligen Host ab: der Server aus `config.url`
 * (z. B. `sb-127-auth-token`), der Browser aus dem same-origin-aufgelösten `window.origin`
 * (z. B. `sb-localhost-auth-token`, wenn die Seite über localhost statt 127.0.0.1 geöffnet wird).
 * Der Namensunterschied führt dazu, dass der Browser-Client die vom Server gesetzte Session nicht
 * findet → `auth.getUser()` liefert null → Client-Seiten melden „Nicht angemeldet".
 * Deshalb den Namen stabil aus der konfigurierten API-URL ableiten (wie der Server), unabhängig
 * vom Zugriffs-Origin.
 */
export function resolveDatabaseAuthCookieName(configUrl: string): string {
  try {
    const host = new URL(configUrl.trim()).hostname;
    const ref = host.split(".")[0] || "app";
    return `sb-${ref}-auth-token`;
  } catch {
    return "sb-app-auth-token";
  }
}

export class MissingDatabaseConfigError extends Error {
  code = "missing_database_config" as const;

  constructor(message = "Database API is not configured.") {
    super(message);
    this.name = "MissingDatabaseConfigError";
  }
}

export function isMissingDatabaseConfigError(error: unknown): error is MissingDatabaseConfigError {
  return error instanceof MissingDatabaseConfigError || (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    ((error as { code?: string }).code === "missing_database_config" ||
      (error as { code?: string }).code === "missing_supabase_config")
  );
}
