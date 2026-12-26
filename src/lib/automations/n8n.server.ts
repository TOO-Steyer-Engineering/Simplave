import "server-only";

import path from "node:path";
import { Client } from "pg";
import {
  buildPostgresDatabaseUrl,
  checkDockerAvailability,
  checkPortAvailability,
  DEFAULT_N8N_OPTIONS,
  dockerContainerExists,
  generateN8nEncryptionKey,
  generatePassword,
  isContainerRunning,
  launchN8nContainer,
  startDockerContainer,
  stopN8nContainer,
  waitForN8nReady,
  type DockerAvailability,
  type PortAvailability,
} from "@/lib/runtime/docker.server";
import {
  getRuntimeN8nConfig,
  getRuntimeSelfHostedDockerConfig,
  setRuntimeN8nConfig,
  type StoredN8nConfig,
} from "@/lib/database/runtime.server";
import { hasAnyNormalizedRole, ROLES_DATA_HOSTING_NAV } from "@/lib/server/main-access";
import { getRequestAccessContext } from "@/lib/server/request-context";
import { getEffectiveLocale } from "@/i18n/server";
import { importDefaultN8nTemplates } from "./n8n-templates.server";

/** Pfad-Präfix des App-Auth-Reverse-Proxys, hinter dem der n8n-Editor sitzt. */
export const N8N_PROXY_PREFIX = "/api/automations";

export type N8nGuardResult =
  | { ok: true; roles: string[] }
  | { ok: false; reason: "unauthenticated" | "forbidden" };

/**
 * Automations dürfen – wie der Docker/DB-Bereich – nur Admin-Rollen verwalten
 * (ISO/IEC 27001 A.8.3). Prüft Tenant-Rollen plus has_plus_admin-RPC-Fallback.
 */
export async function requireAutomationsAdmin(): Promise<N8nGuardResult> {
  const ctx = await getRequestAccessContext();
  if (!ctx) return { ok: false, reason: "unauthenticated" };

  if (hasAnyNormalizedRole(ctx.roles, ROLES_DATA_HOSTING_NAV)) {
    return { ok: true, roles: ctx.roles };
  }
  try {
    const { data } = await ctx.supabase.rpc("has_plus_admin");
    if (data === true) return { ok: true, roles: ctx.roles };
  } catch {
    // RPC nicht verfügbar -> kein Admin-Nachweis.
  }
  return { ok: false, reason: "forbidden" };
}

function resolveContainerInfo(stored: StoredN8nConfig | null) {
  return {
    containerName: stored?.containerName?.trim() || DEFAULT_N8N_OPTIONS.containerName,
    imageTag: stored?.imageTag?.trim() || DEFAULT_N8N_OPTIONS.imageTag,
    port:
      typeof stored?.port === "number" && stored.port > 0
        ? stored.port
        : DEFAULT_N8N_OPTIONS.port,
  };
}

export type N8nStatus = {
  availability: DockerAvailability;
  /** Self-Hosted-Datenbank vorhanden? Voraussetzung für den direkten DB-Zugriff. */
  databaseReady: boolean;
  enabled: boolean;
  running: boolean;
  exists: boolean;
  containerName: string;
  imageTag: string;
  port: number;
  startedAt: string | null;
  portStatus: PortAvailability | null;
  /** Editor-URL hinter dem Auth-Proxy (relativ zur App). */
  editorPath: string;
};

export async function getN8nStatus(): Promise<N8nStatus> {
  const [availability, stored, dockerCfg] = await Promise.all([
    checkDockerAvailability(),
    getRuntimeN8nConfig(),
    getRuntimeSelfHostedDockerConfig(),
  ]);
  const info = resolveContainerInfo(stored);
  const running = availability.available
    ? await isContainerRunning(info.containerName)
    : false;
  const exists = availability.available
    ? await dockerContainerExists(info.containerName)
    : false;
  const portStatus = availability.available
    ? await checkPortAvailability(info.port, info.containerName)
    : null;

  return {
    availability,
    databaseReady: Boolean(dockerCfg?.containerName && dockerCfg?.password),
    enabled: stored?.enabled === true,
    running,
    exists,
    containerName: info.containerName,
    imageTag: info.imageTag,
    port: info.port,
    startedAt: stored?.startedAt ?? null,
    portStatus,
    editorPath: `${N8N_PROXY_PREFIX}/`,
  };
}

export type N8nActionResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string };

/**
 * Stellt die Least-Privilege-DB-Rolle `n8n_automation` sicher (idempotent),
 * setzt das Passwort und grundlegende Grants. Verbindet als Postgres-Superuser
 * über den Host-Loopback-Port des Self-Hosted-Stacks. Das Passwort stammt aus
 * base64url (keine Quotes/Backslashes) und wird zusätzlich defensiv escaped.
 */
async function ensureN8nDatabaseRole(params: {
  superuserDbUrl: string;
  databaseName: string;
  rolePassword: string;
}): Promise<void> {
  const safePassword = params.rolePassword.replace(/'/gu, "''");
  const client = new Client({ connectionString: params.superuserDbUrl });
  await client.connect();
  try {
    await client.query(
      `DO $do$
       BEGIN
         IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'n8n_automation') THEN
           EXECUTE 'CREATE ROLE n8n_automation LOGIN PASSWORD ''${safePassword}''';
         ELSE
           EXECUTE 'ALTER ROLE n8n_automation WITH LOGIN PASSWORD ''${safePassword}''';
         END IF;
       END
       $do$;`,
    );
    // n8n verwaltet sein eigenes Schema vollständig selbst: Beim Start führt es
    // `CREATE SCHEMA IF NOT EXISTS "<schema>"` aus und legt darin alle Tabellen
    // an. Dafür braucht die Rolle CREATE auf der Datenbank (Schema wird dann von
    // n8n_automation selbst angelegt und besessen). Wir transferieren bewusst
    // KEIN Schema-Owner: postgres ist auf supabase/postgres kein Superuser und
    // kein Mitglied von n8n_automation, ein OWNER-Transfer würde scheitern.
    // CREATE auf der DB erlaubt nur das Anlegen NEUER Schemata – kein Zugriff auf
    // bestehende ERP-Schemata (finance, auth, public …).
    await client.query(
      `GRANT CONNECT, CREATE ON DATABASE ${quoteIdent(params.databaseName)} TO n8n_automation`,
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}

function quoteIdent(value: string): string {
  return `"${value.replace(/"/gu, '""')}"`;
}

/**
 * Übersetzt eine browserseitige App-URL in eine aus dem Docker-Container
 * erreichbare URL. localhost/127.0.0.1 zeigen im Container auf den Container
 * selbst – daher auf den Docker-Host (host.docker.internal) umschreiben. Andere
 * Hostnamen (echte Domain / Service-Name im easyerp-net) bleiben unverändert.
 */
/**
 * Bildet die Simplave-Locale auf einen n8n-Sprachcode ab (n8n nutzt 2-Buchstaben-
 * Codes). Gleiche Logik wie i18n/server.getLangCode, hier dupliziert, da dort
 * nicht exportiert.
 */
function toN8nLocale(locale: string): string {
  const lower = String(locale || "").toLowerCase();
  for (const code of ["de", "en", "fr", "es", "it", "nl", "pl", "ru"]) {
    if (lower.startsWith(code)) return code;
  }
  return "en";
}

function toContainerReachableUrl(appUrl: string): string {
  try {
    const url = new URL(appUrl);
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1") {
      url.hostname = "host.docker.internal";
    }
    return url.toString().replace(/\/+$/u, "");
  } catch {
    return appUrl.replace(/\/+$/u, "");
  }
}

/**
 * Provisioniert das n8n-Owner-Konto automatisch, falls noch keiner existiert.
 * n8n erzwingt seit 2.x ein Owner-Konto (der Setup-Wizard lässt sich nicht mehr
 * abschalten). Wir rufen denselben Endpunkt wie der Wizard auf
 * (`POST /rest/owner/setup`), sodass weder ein Setup- noch ein Login-Screen
 * nötig ist – der Auth-Proxy meldet den Admin anschließend transparent an.
 *
 * Idempotent: ist der Owner bereits eingerichtet, passiert nichts.
 */
async function ensureN8nOwner(params: {
  port: number;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}): Promise<void> {
  const base = `http://127.0.0.1:${params.port}`;
  // Bereits eingerichtet? Dann nicht erneut versuchen (Endpoint würde scheitern).
  try {
    const settingsRes = await fetch(`${base}/rest/settings`, { cache: "no-store" });
    if (settingsRes.ok) {
      const json = (await settingsRes.json()) as {
        data?: { userManagement?: { showSetupOnFirstLoad?: boolean } };
      };
      if (json?.data?.userManagement?.showSetupOnFirstLoad === false) {
        return;
      }
    }
  } catch {
    // Settings nicht lesbar -> Setup trotzdem versuchen (best effort).
  }

  const res = await fetch(`${base}/rest/owner/setup`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: params.email,
      firstName: params.firstName,
      lastName: params.lastName,
      password: params.password,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`owner/setup HTTP ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`);
  }
}

export type N8nInstallPhase =
  | "idle"
  | "checking_platform"
  | "preparing_database"
  | "starting_container"
  | "waiting_ready"
  | "provisioning_owner"
  | "importing_templates"
  | "verifying"
  | "completed"
  | "error";

export type N8nProgressReporter = {
  phase: (phase: N8nInstallPhase, message: string) => void;
  log: (line: string) => void;
};

export async function startN8n(
  appUrl: string,
  progress?: N8nProgressReporter,
): Promise<N8nActionResult & { verified?: boolean }> {
  progress?.phase("checking_platform", "Docker wird geprüft …");
  progress?.log("Prüfe Docker-Verfügbarkeit …");
  const availability = await checkDockerAvailability();
  if (!availability.available) {
    return {
      status: "error",
      message: availability.reason ?? "Docker wurde auf diesem System nicht gefunden.",
    };
  }

  const dockerCfg = await getRuntimeSelfHostedDockerConfig();
  if (!dockerCfg?.containerName || !dockerCfg.password) {
    return {
      status: "error",
      message:
        "Der Self-Hosted-Datenbank-Stack ist nicht eingerichtet. Bitte zuerst die Datenbank unter Daten & Hosting starten.",
    };
  }

  const stored = await getRuntimeN8nConfig();
  const info = resolveContainerInfo(stored);
  const encryptionKey = stored?.encryptionKey?.trim() || generateN8nEncryptionKey();
  const dbRolePassword = stored?.dbRolePassword?.trim() || generatePassword();

  // Owner-Konto: an die Identität des startenden Simplave-Admins koppeln. Passwort
  // erfüllt die n8n-Policy (>=8, Großbuchstabe + Ziffer) und bleibt serverseitig.
  const ctx = await getRequestAccessContext();
  const ownerEmail =
    stored?.ownerEmail?.trim() || ctx?.user?.email?.trim() || "admin@easyerp.local";
  const ownerPassword = stored?.ownerPassword?.trim() || `A1${generatePassword()}`;

  // Token + Pfade für das Simplave-Node-Paket (eigene Trigger/Aktionen via HTTP-API).
  const apiToken = stored?.apiToken?.trim() || generatePassword();
  const customNodesHostPath = path.join(process.cwd(), "automations", "nodes");
  // Aus dem Container ist die App nicht über localhost erreichbar -> auf den
  // Docker-Host umschreiben (host.docker.internal).
  const apiBaseUrl = toContainerReachableUrl(appUrl);

  // n8n-UI-Sprache an die Simplave-Sprache koppeln (n8n-Community: 1 Sprache/Instanz).
  let defaultLocale = "en";
  try {
    defaultLocale = toN8nLocale(await getEffectiveLocale());
  } catch {
    defaultLocale = "en";
  }

  const databaseName = dockerCfg.databaseName?.trim() || "postgres";
  const dbUsername = dockerCfg.username?.trim() || "postgres";
  const dbPort = typeof dockerCfg.port === "number" && dockerCfg.port > 0 ? dockerCfg.port : 5433;
  const dbSchema = DEFAULT_N8N_OPTIONS.databaseSchema;

  const superuserDbUrl = buildPostgresDatabaseUrl({
    username: dbUsername,
    password: dockerCfg.password,
    port: dbPort,
    databaseName,
  });

  progress?.phase("preparing_database", "Datenbankrolle wird eingerichtet …");
  progress?.log("Richte Least-Privilege-Rolle n8n_automation ein …");
  try {
    await ensureN8nDatabaseRole({
      superuserDbUrl,
      databaseName,
      rolePassword: dbRolePassword,
    });
  } catch (error) {
    return {
      status: "error",
      message: `Die n8n-Datenbankrolle konnte nicht eingerichtet werden: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }

  const publicBaseUrl = `${appUrl.replace(/\/+$/u, "")}${N8N_PROXY_PREFIX}`;

  progress?.phase("starting_container", "n8n-Container wird gestartet …");
  progress?.log(`Starte Container ${info.containerName} (${info.imageTag}) …`);
  try {
    await launchN8nContainer({
      containerName: info.containerName,
      imageTag: info.imageTag,
      port: info.port,
      // n8n erreicht Postgres über den Container-Namen im easyerp-net (Port
      // 5432), NICHT über den Host-Loopback-Port.
      databaseHost: dockerCfg.containerName,
      databasePort: 5432,
      databaseName,
      databaseUser: DEFAULT_N8N_OPTIONS.databaseUser,
      databasePassword: dbRolePassword,
      databaseSchema: dbSchema,
      encryptionKey,
      publicBaseUrl,
      customNodesHostPath,
      apiBaseUrl,
      apiToken,
      defaultLocale,
    });
    progress?.phase("waiting_ready", "Warte auf n8n …");
    progress?.log("Warte, bis n8n bereit ist …");
    await waitForN8nReady({ containerName: info.containerName, port: info.port });
  } catch (error) {
    return {
      status: "error",
      message: `Der n8n-Container konnte nicht gestartet werden: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }

  progress?.phase("provisioning_owner", "Owner-Konto wird eingerichtet …");
  progress?.log("Provisioniere n8n-Owner-Konto …");
  let ownerReady = false;
  try {
    await ensureN8nOwner({
      port: info.port,
      email: ownerEmail,
      password: ownerPassword,
      firstName: "Simplave",
      lastName: "Admin",
    });
    ownerReady = true;
  } catch {
    progress?.log("Owner-Setup übersprungen (Setup-Wizard möglich).");
  }

  await setRuntimeN8nConfig({
    enabled: true,
    containerName: info.containerName,
    imageTag: info.imageTag,
    port: info.port,
    encryptionKey,
    dbRolePassword,
    ownerEmail,
    ownerPassword,
    apiToken,
    startedAt: new Date().toISOString(),
  });

  progress?.phase("importing_templates", "Vorlagen werden bereitgestellt …");
  progress?.log("Importiere Standard-Vorlagen …");
  let templateNote = "";
  try {
    const result = await importDefaultN8nTemplates({ containerName: info.containerName });
    if (result.imported > 0) {
      templateNote = ` ${result.imported} Vorlagen wurden bereitgestellt.`;
      progress?.log(`${result.imported} Vorlagen importiert.`);
    } else {
      progress?.log("Keine neuen Vorlagen importiert.");
    }
  } catch {
    templateNote = " (Vorlagen konnten nicht automatisch importiert werden.)";
    progress?.log("Vorlagen-Import fehlgeschlagen (optional).");
  }

  progress?.phase("verifying", "Installation wird verifiziert …");
  progress?.log("Prüfe Health-Endpoint …");
  let verified = false;
  try {
    const res = await fetch(`http://127.0.0.1:${info.port}/healthz`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    verified = res.ok;
    if (verified) {
      progress?.log("Health-Check erfolgreich.");
    } else {
      progress?.log(`Health-Check HTTP ${res.status}.`);
    }
  } catch {
    progress?.log("Health-Check nicht erreichbar.");
  }

  progress?.phase("completed", "n8n ist bereit.");
  return {
    status: "success",
    message: `n8n läuft und ist über die App erreichbar.${templateNote}`,
    verified: verified && ownerReady,
  };
}

export async function stopN8n(): Promise<N8nActionResult> {
  const stored = await getRuntimeN8nConfig();
  const info = resolveContainerInfo(stored);
  try {
    await stopN8nContainer(info.containerName);
  } catch (error) {
    return {
      status: "error",
      message: `n8n konnte nicht gestoppt werden: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }
  await setRuntimeN8nConfig({ ...(stored ?? {}), enabled: false });
  return { status: "success", message: "n8n wurde gestoppt." };
}

/**
 * Schaltet n8n in der App an/aus, ohne die Installation zu entfernen.
 * Beim Aktivieren wird ein gestoppter Container wieder gestartet.
 */
export async function setN8nEnabled(enabled: boolean): Promise<N8nActionResult> {
  const stored = await getRuntimeN8nConfig();
  if (enabled) {
    if (!stored?.encryptionKey?.trim()) {
      return {
        status: "error",
        message: "n8n ist noch nicht installiert. Bitte zuerst installieren.",
      };
    }
    const info = resolveContainerInfo(stored);
    const availability = await checkDockerAvailability();
    if (!availability.available) {
      return {
        status: "error",
        message: availability.reason ?? "Docker wurde auf diesem System nicht gefunden.",
      };
    }
    const exists = await dockerContainerExists(info.containerName);
    if (!exists) {
      return {
        status: "error",
        message: "Kein n8n-Container gefunden. Bitte neu installieren.",
      };
    }
    const running = await isContainerRunning(info.containerName);
    if (!running) {
      try {
        await startDockerContainer(info.containerName);
        await waitForN8nReady({ containerName: info.containerName, port: info.port });
      } catch (error) {
        return {
          status: "error",
          message: `n8n konnte nicht gestartet werden: ${
            error instanceof Error ? error.message : String(error)
          }`,
        };
      }
    }
    await setRuntimeN8nConfig({ ...(stored ?? {}), enabled: true });
    return { status: "success", message: "Automationen aktiviert." };
  }

  await setRuntimeN8nConfig({ ...(stored ?? {}), enabled: false });
  return { status: "success", message: "Automationen deaktiviert." };
}

export async function testN8nConnection(): Promise<
  { status: "ok"; message: string } | { status: "error"; message: string }
> {
  const status = await getN8nStatus();
  if (!status.running) {
    return {
      status: "error",
      message: "Der n8n-Container läuft nicht. Bitte installieren oder aktivieren.",
    };
  }
  try {
    const res = await fetch(`http://127.0.0.1:${status.port}/healthz`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return {
        status: "error",
        message: `Health-Check fehlgeschlagen (HTTP ${res.status}).`,
      };
    }
    return { status: "ok", message: "Verbindung zu n8n erfolgreich." };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Reaktiviert einen bereits existierenden, gestoppten Container (behält Volume
 * + Config bei). Nutzt der Proxy nicht – nur die UI-Action.
 */
export async function resumeExistingN8n(): Promise<N8nActionResult> {
  const stored = await getRuntimeN8nConfig();
  const info = resolveContainerInfo(stored);
  if (!(await dockerContainerExists(info.containerName))) {
    return { status: "error", message: "Kein vorhandener n8n-Container gefunden." };
  }
  try {
    await startDockerContainer(info.containerName);
    await waitForN8nReady({ containerName: info.containerName, port: info.port });
  } catch (error) {
    return {
      status: "error",
      message: `n8n konnte nicht reaktiviert werden: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }
  await setRuntimeN8nConfig({ ...(stored ?? {}), enabled: true });
  return { status: "success", message: "n8n wurde reaktiviert." };
}
