"use server";

/**
 * Live-Statuspruefungen fuer Admins: lokales LLM (Ollama), Datenbank, Node-RED
 * und die Dateiablage (oCIS).
 *
 * Datensouveraenitaet: Pruefungen sprechen ausschliesslich interne Hosts an
 * (LLM-Egress-Guard via isInternalLlmHost, DB ueber databaseUrl, Node-RED ueber Loopback).
 * Nur fuer authentifizierte Nutzer aufrufbar.
 */

import { exec } from "node:child_process";
import { promisify } from "node:util";

import { Client } from "pg";

import { headers } from "next/headers";

import { requireAutomationsAdmin } from "@/lib/automations/n8n.server";
import {
  getNodeRedStatus,
  resumeExistingNodeRed,
  startNodeRed,
  stopNodeRed,
} from "@/lib/automations/nodered.server";
import { launchOllamaAction } from "@/app/configure/database/ai-actions";
import {
  ensureSelfHostedDatabaseResumeAction,
  installDatabaseSchemaAction,
  launchDockerPostgresAction,
} from "@/app/configure/database/docker-actions";
import { createClient } from "@/lib/database/server";
import { getAiRuntimeConfig, isInternalLlmHost } from "@/lib/ai/ai-config";
import { getStackBindHost, isContainerRunning } from "@/lib/runtime/docker.server";
import {
  ensureOllamaLoopbackPort,
  isOllamaContainerRunning,
  OLLAMA_CONTAINER_NAME,
} from "@/lib/runtime/ollama-installer.server";
import { getDatabaseRuntimeSettings } from "@/lib/database/runtime.server";
import { getLocalDatabaseMigrationInventory } from "@/lib/database/migration-catalog";
import { resolveSchemaPending } from "@/lib/database/pending-migrations";
import { withServiceToken } from "@/lib/files/access.server";
import {
  buildOcisStatusResult,
  probeOcisMe,
  type OcisStatusResult,
} from "@/lib/files/ocis-status";

const execAsync = promisify(exec);

async function requireUser(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return Boolean(user);
}

export type StatusLevel = "ok" | "warn" | "error";

export type RepairActionResult = {
  status: "success" | "error" | "started";
  message: string;
};

async function resolveRepairAppUrl(): Promise<string> {
  const fromEnv = (
    process.env.EASYERP_APP_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    ""
  ).trim();
  if (fromEnv) return fromEnv.replace(/\/+$/u, "");

  try {
    const hdr = await headers();
    const host = hdr.get("x-forwarded-host") ?? hdr.get("host");
    if (host) {
      const proto = hdr.get("x-forwarded-proto") ?? "http";
      return `${proto}://${host}`.replace(/\/+$/u, "");
    }
  } catch {
    // außerhalb eines Request-Kontexts
  }
  return "http://localhost:3000";
}

export type LlmStatusResult = {
  level: StatusLevel;
  summary: string;
  enabled: boolean;
  baseUrl: string;
  model: string;
  internalHost: boolean;
  containerRunning: boolean;
  httpReachable: boolean;
  httpLatencyMs: number | null;
  models: string | null;
  detail: string;
  checkedAt: string;
};

/**
 * Prueft das lokale LLM auf drei Ebenen:
 *  1. Konfiguration (aktiviert? interner Host?)
 *  2. Container laeuft (docker) + Modell-Liste (docker exec ai ollama list)
 *  3. HTTP-Endpunkt erreichbar – genau der Pfad, den der Chat nutzt.
 *
 * Die Basis-URL wird zur Laufzeit aufgeloest (Host: Loopback, Container: interner DNS).
 */
export async function checkLlmStatusAction(): Promise<LlmStatusResult> {
  const checkedAt = new Date().toISOString();
  if (!(await requireUser())) {
    return {
      level: "error",
      summary: "Nicht angemeldet.",
      enabled: false,
      baseUrl: "",
      model: "",
      internalHost: false,
      containerRunning: false,
      httpReachable: false,
      httpLatencyMs: null,
      models: null,
      detail: "Bitte zuerst anmelden.",
      checkedAt,
    };
  }

  const config = await getAiRuntimeConfig();
  const internalHost = isInternalLlmHost(config.baseUrl);

  if (!config.enabled) {
    return {
      level: "warn",
      summary: "KI-Assistent ist deaktiviert.",
      enabled: false,
      baseUrl: config.baseUrl,
      model: config.model,
      internalHost,
      containerRunning: false,
      httpReachable: false,
      httpLatencyMs: null,
      models: null,
      detail:
        "Der KI-Assistent ist in den Einstellungen ausgeschaltet. Aktiviere ihn unter KI-Assistent, um ihn zu nutzen.",
      checkedAt,
    };
  }

  // 1) Container-Check (nur sinnvoll, wenn Docker-CLI verfuegbar ist).
  const containerRunning = await isOllamaContainerRunning();

  // 2) Modell-Liste via docker exec (funktioniert auch vom Host aus, da kein
  //    oeffentliches Port-Mapping existiert).
  let models: string | null = null;
  if (containerRunning) {
    try {
      const { stdout } = await execAsync(
        `docker exec ${OLLAMA_CONTAINER_NAME} ollama list`,
        { timeout: 8000 },
      );
      models = stdout.trim() || null;
    } catch {
      models = null;
    }
  }

  // 3) HTTP-Probe gegen genau die Basis-URL, die der Chat nutzt.
  let httpReachable = false;
  let httpLatencyMs: number | null = null;
  let httpError: string | null = null;
  if (internalHost) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const startedAt = Date.now();
    try {
      // Leichtgewichtiger OpenAI-kompatibler Endpunkt; jede Antwort (auch 4xx)
      // beweist Erreichbarkeit auf Netzwerk-/HTTP-Ebene.
      await fetch(`${config.baseUrl}/v1/models`, {
        method: "GET",
        signal: controller.signal,
        cache: "no-store",
        ...(config.apiKey ? { headers: { authorization: `Bearer ${config.apiKey}` } } : {}),
      });
      httpReachable = true;
      httpLatencyMs = Date.now() - startedAt;
    } catch (err) {
      httpReachable = false;
      httpError =
        err instanceof Error && err.name === "AbortError"
          ? "Zeitüberschreitung"
          : err instanceof Error
            ? err.message
            : String(err);
    } finally {
      clearTimeout(timeout);
    }
  }

  // Bewertung + Diagnose.
  let level: StatusLevel;
  let summary: string;
  let detail: string;

  if (!internalHost) {
    level = "error";
    summary = "Kein interner Host – Egress verweigert.";
    detail = `Die Basis-URL „${config.baseUrl}" zeigt nicht auf einen internen/lokalen Host. Aus Datenschutzgründen wird der Zugriff blockiert.`;
  } else if (httpReachable) {
    level = "ok";
    summary = "LLM erreichbar – der Chat funktioniert.";
    detail = `HTTP-Endpunkt ${config.baseUrl} antwortet${
      httpLatencyMs != null ? ` (${httpLatencyMs} ms)` : ""
    }.`;
  } else if (containerRunning) {
    level = "warn";
    summary = "LLM läuft, antwortet aber nicht über HTTP.";
    detail = `Der Container „${OLLAMA_CONTAINER_NAME}" läuft, aber „${config.baseUrl}" antwortet nicht.${
      httpError ? ` Fehler: ${httpError}` : ""
    } Bitte prüfe den Container-Log oder starte das LLM unter „KI-Assistent" neu.`;
  } else {
    level = "error";
    summary = "LLM nicht erreichbar – Container läuft nicht.";
    detail = `Der Container „${OLLAMA_CONTAINER_NAME}" läuft nicht (oder Docker ist nicht verfügbar).${
      httpError ? ` HTTP-Fehler: ${httpError}` : ""
    } Bitte installiere/starte das LLM unter „KI-Assistent".`;
  }

  return {
    level,
    summary,
    enabled: config.enabled,
    baseUrl: config.baseUrl,
    model: config.model,
    internalHost,
    containerRunning,
    httpReachable,
    httpLatencyMs,
    models,
    detail,
    checkedAt,
  };
}

export type DbStatusResult = {
  level: StatusLevel;
  summary: string;
  provider: string;
  configured: boolean;
  containerName: string | null;
  containerRunning: boolean | null;
  connectReachable: boolean;
  connectLatencyMs: number | null;
  serverVersion: string | null;
  schemaState: string;
  schemaReady: boolean;
  pendingMigrationCount: number;
  detail: string;
  checkedAt: string;
};

function toErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function formatDatabaseProviderLabel(provider: string): string {
  switch (provider) {
    case "self_hosted":
      return "Eigene Instanz (Docker)";
    case "postgres":
      return "Eigener Server";
    case "supabase":
      return "Cloud (Legacy)";
    default:
      return provider;
  }
}

/** Stellt einmalig eine Verbindung her und fuehrt SELECT 1 aus (mit Latenzmessung). */
async function pingDatabase(
  databaseUrl: string,
): Promise<{
  ok: boolean;
  latencyMs: number | null;
  version: string | null;
  error: string | null;
  appliedMigrationVersions: string[] | null;
}> {
  const startedAt = Date.now();
  // Erstversuch ohne explizites SSL (lokale/Self-hosted-DB). Bei TLS-Fehlern
  // wird mit nachgiebigem SSL erneut versucht (managed Provider).
  const attempt = async (ssl: false | { rejectUnauthorized: boolean }) => {
    const client = new Client({
      connectionString: databaseUrl,
      application_name: "easy_erp_status_check",
      connectionTimeoutMillis: 6000,
      ...(ssl ? { ssl } : {}),
    });
    try {
      await client.connect();
      const result = await client.query("select version() as version");
      const version =
        (result.rows?.[0] as { version?: string } | undefined)?.version ?? null;
      let appliedMigrationVersions: string[] | null = null;
      try {
        const applied = await client.query<{ version: string }>(
          "select version from supabase_migrations.schema_migrations order by version asc",
        );
        appliedMigrationVersions = applied.rows.map((row) => String(row.version));
      } catch {
        appliedMigrationVersions = null;
      }
      return { ok: true as const, version, appliedMigrationVersions };
    } finally {
      await client.end().catch(() => undefined);
    }
  };

  try {
    const { version, appliedMigrationVersions } = await attempt(false);
    return {
      ok: true,
      latencyMs: Date.now() - startedAt,
      version,
      error: null,
      appliedMigrationVersions,
    };
  } catch (firstError) {
    const message = toErrorMessage(firstError);
    const looksLikeTls = /ssl|tls|self.signed|certificate/i.test(message);
    if (looksLikeTls) {
      try {
        const { version, appliedMigrationVersions } = await attempt({ rejectUnauthorized: false });
        return {
          ok: true,
          latencyMs: Date.now() - startedAt,
          version,
          error: null,
          appliedMigrationVersions,
        };
      } catch (secondError) {
        return {
          ok: false,
          latencyMs: null,
          version: null,
          error: toErrorMessage(secondError),
          appliedMigrationVersions: null,
        };
      }
    }
    return {
      ok: false,
      latencyMs: null,
      version: null,
      error: message,
      appliedMigrationVersions: null,
    };
  }
}

/**
 * Prueft die Datenbank: Konfiguration, optional Docker-Container (Self-hosted)
 * und einen echten Live-Connect inkl. SELECT-Abfrage.
 */
export async function checkDatabaseStatusAction(): Promise<DbStatusResult> {
  const checkedAt = new Date().toISOString();
  const base: DbStatusResult = {
    level: "error",
    summary: "",
    provider: "",
    configured: false,
    containerName: null,
    containerRunning: null,
    connectReachable: false,
    connectLatencyMs: null,
    serverVersion: null,
    schemaState: "unknown",
    schemaReady: false,
    pendingMigrationCount: 0,
    detail: "",
    checkedAt,
  };

  if (!(await requireUser())) {
    return { ...base, summary: "Nicht angemeldet.", detail: "Bitte zuerst anmelden." };
  }

  const settings = await getDatabaseRuntimeSettings();
  const provider = settings.provider ?? "supabase";
  const containerName =
    provider === "self_hosted" ? settings.selfHostedDocker?.containerName ?? null : null;

  const containerRunning = containerName
    ? await isContainerRunning(containerName).catch(() => false)
    : null;

  const schemaStateStored = settings.schemaStatus.state;
  const localMigrations = await getLocalDatabaseMigrationInventory();
  const localVersions = localMigrations.map((migration) => migration.version);

  const storedPending = resolveSchemaPending({
    localVersions,
    storedInstalledVersion: settings.schemaStatus.installedVersion,
    dbAppliedVersions: null,
  });

  if (!settings.databaseUrl) {
    return {
      ...base,
      level: "error",
      summary: "Keine Datenbank konfiguriert.",
      provider: formatDatabaseProviderLabel(provider),
      configured: settings.configured,
      containerName,
      containerRunning,
      schemaState: schemaStateStored,
      schemaReady: storedPending.ready,
      pendingMigrationCount: storedPending.pendingCount,
      detail:
        "Es ist keine Datenbank-Verbindung (databaseUrl) hinterlegt. Bitte richte die Datenbank unter Datenbank ein.",
    };
  }

  const ping = await pingDatabase(settings.databaseUrl);
  const livePending = resolveSchemaPending({
    localVersions,
    storedInstalledVersion: settings.schemaStatus.installedVersion,
    dbAppliedVersions: ping.ok ? ping.appliedMigrationVersions : null,
  });
  const schemaReady = livePending.ready;
  const pendingMigrationCount = livePending.pendingCount;
  const schemaState = schemaReady
    ? "installed"
    : schemaStateStored === "error"
      ? "error"
      : "pending";

  let level: StatusLevel;
  let summary: string;
  let detail: string;

  if (ping.ok) {
    if (!schemaReady) {
      level = "warn";
      summary = "Datenbank verbunden – Schema nicht aktuell.";
      detail = `Verbindung erfolgreich${
        ping.latencyMs != null ? ` (${ping.latencyMs} ms)` : ""
      }, aber es stehen ${pendingMigrationCount} Migration(en) aus. Bitte Schema aktualisieren.`;
    } else {
      level = "ok";
      summary = "Datenbank erreichbar und Schema aktuell.";
      detail = `Verbindung erfolgreich${
        ping.latencyMs != null ? ` (${ping.latencyMs} ms)` : ""
      }. Schema ist installiert.`;
    }
  } else {
    level = "error";
    summary = "Datenbank nicht erreichbar.";
    detail =
      (containerName && containerRunning === false
        ? `Der Container „${containerName}" läuft nicht. `
        : "") + `Verbindung fehlgeschlagen: ${ping.error ?? "unbekannter Fehler"}`;
  }

  return {
    level,
    summary,
    provider: formatDatabaseProviderLabel(provider),
    configured: settings.configured,
    containerName,
    containerRunning,
    connectReachable: ping.ok,
    connectLatencyMs: ping.latencyMs,
    serverVersion: ping.version,
    schemaState,
    schemaReady,
    pendingMigrationCount,
    detail,
    checkedAt,
  };
}

/**
 * Prueft die Dateiablage: `GET /graph/v1.0/me` mit einem Token der
 * Verwaltungsidentitaet. Die Antwort an den Browser traegt weder Token noch
 * Adresse -- nur erreichbar und Antwortzeit.
 */
export async function checkOcisStatusAction(): Promise<OcisStatusResult> {
  const checkedAt = new Date().toISOString();
  if (!(await requireUser())) {
    return buildOcisStatusResult({
      reachable: false,
      latencyMs: null,
      checkedAt,
      unauthenticated: true,
    });
  }

  try {
    return await withServiceToken(async (ctx) => {
      const probe = await probeOcisMe(ctx.base, ctx.serviceToken);
      return buildOcisStatusResult({ ...probe, checkedAt });
    });
  } catch {
    return buildOcisStatusResult({ reachable: false, latencyMs: null, checkedAt });
  }
}

export type N8nStatusResult = {
  level: StatusLevel;
  summary: string;
  enabled: boolean;
  running: boolean;
  exists: boolean;
  containerName: string;
  imageTag: string;
  port: number;
  dockerAvailable: boolean;
  databaseReady: boolean;
  httpReachable: boolean;
  httpLatencyMs: number | null;
  editorPath: string;
  startedAt: string | null;
  portFree: boolean | null;
  canManage: boolean;
  detail: string;
  checkedAt: string;
};

async function probeN8nHttp(
  port: number,
): Promise<{ ok: boolean; latencyMs: number | null; error: string | null }> {
  const host = getStackBindHost();
  const url = `http://${host}:${port}/`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  const startedAt = Date.now();
  try {
    const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
    const text = await res.text();
    const ok =
      res.ok && (/"status"\s*:\s*"ok"/iu.test(text) || text.trim().length > 0);
    return {
      ok,
      latencyMs: ok ? Date.now() - startedAt : null,
      error: ok ? null : `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: null,
      error:
        err instanceof Error && err.name === "AbortError"
          ? "Zeitüberschreitung"
          : err instanceof Error
            ? err.message
            : String(err),
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Prüft den Node-RED-Automations-Baustein: Docker, Container-Laufzeit
 * und HTTP-Healthcheck auf dem Loopback-Port.
 */
export async function checkN8nStatusAction(): Promise<N8nStatusResult> {
  const checkedAt = new Date().toISOString();
  const base: N8nStatusResult = {
    level: "warn",
    summary: "",
    enabled: false,
    running: false,
    exists: false,
    containerName: "",
    imageTag: "",
    port: 0,
    dockerAvailable: false,
    databaseReady: true,
    httpReachable: false,
    httpLatencyMs: null,
    editorPath: "",
    startedAt: null,
    portFree: null,
    canManage: false,
    detail: "",
    checkedAt,
  };

  if (!(await requireUser())) {
    return { ...base, level: "error", summary: "Nicht angemeldet.", detail: "Bitte zuerst anmelden." };
  }

  const [status, guard] = await Promise.all([getNodeRedStatus(), requireAutomationsAdmin()]);
  const canManage = guard.ok;
  const dockerAvailable = status.availability.available;
  const portFree = status.portStatus ? status.portStatus.free : null;
  const databaseReady = true;

  let httpReachable = false;
  let httpLatencyMs: number | null = null;
  let httpError: string | null = null;
  if (status.running) {
    const probe = await probeN8nHttp(status.port);
    httpReachable = probe.ok;
    httpLatencyMs = probe.latencyMs;
    httpError = probe.error;
  }

  let level: StatusLevel;
  let summary: string;
  let detail: string;

  if (!dockerAvailable) {
    level = "warn";
    summary = "Docker nicht verfügbar.";
    detail =
      status.availability.reason ??
      "Node-RED benötigt Docker auf diesem System. Ohne Docker kann der Automations-Baustein nicht gestartet werden.";
  } else if (status.running && httpReachable) {
    level = "ok";
    summary = "Node-RED läuft und antwortet.";
    detail = `Der Healthcheck auf Port ${status.port} ist erfolgreich${
      httpLatencyMs != null ? ` (${httpLatencyMs} ms)` : ""
    }. Der Editor ist über die App erreichbar.`;
  } else if (status.running) {
    level = "warn";
    summary = "Node-RED-Container läuft, antwortet aber noch nicht.";
    detail = `Der Container „${status.containerName}" läuft, aber der Healthcheck auf Port ${status.port} schlägt fehl.${
      httpError ? ` Fehler: ${httpError}` : ""
    } Beim Erststart kann der Start einige Minuten dauern.`;
  } else if (status.enabled) {
    level = "warn";
    summary = "Node-RED ist aktiviert, läuft aber nicht.";
    detail = `Der Container „${status.containerName}" ist gestoppt. Starte Node-RED erneut, um Automationen zu nutzen.`;
  } else if (status.exists) {
    level = "warn";
    summary = "Node-RED ist installiert, aber gestoppt.";
    detail = `Ein vorhandener Container „${status.containerName}" kann reaktiviert werden.`;
  } else {
    level = "warn";
    summary = "Node-RED ist nicht eingerichtet.";
    detail =
      "Der optionale Automations-Baustein wurde noch nicht gestartet. Du kannst ihn hier oder unter Integrationen → Automationen einrichten.";
  }

  if (portFree === false && !status.running) {
    level = "error";
    summary = "Node-RED-Port ist belegt.";
    detail = `Port ${status.port} wird bereits von einem anderen Prozess genutzt. Bitte den Konflikt beheben, bevor Node-RED gestartet wird.`;
  }

  return {
    level,
    summary,
    enabled: status.enabled,
    running: status.running,
    exists: status.exists,
    containerName: status.containerName,
    imageTag: status.imageTag,
    port: status.port,
    dockerAvailable,
    databaseReady,
    httpReachable,
    httpLatencyMs,
    editorPath: status.editorPath,
    startedAt: status.startedAt,
    portFree,
    canManage,
    detail,
    checkedAt,
  };
}

/**
 * Versucht typische LLM-Probleme automatisch zu beheben: Loopback-Port
 * nachziehen oder den Ollama-Container neu starten.
 */
export async function repairLlmStatusAction(): Promise<RepairActionResult> {
  if (!(await requireUser())) {
    return { status: "error", message: "Bitte zuerst anmelden." };
  }

  const config = await getAiRuntimeConfig();
  if (!config.enabled) {
    return {
      status: "error",
      message:
        "Der KI-Assistent ist deaktiviert. Aktiviere ihn unter Einstellungen → KI-Assistent.",
    };
  }

  if (!isInternalLlmHost(config.baseUrl)) {
    return {
      status: "error",
      message:
        "Die konfigurierte Basis-URL ist kein interner Host – automatische Reparatur ist nicht möglich.",
    };
  }

  const containerRunning = await isOllamaContainerRunning();
  if (containerRunning) {
    try {
      await ensureOllamaLoopbackPort();
      const recheck = await checkLlmStatusAction();
      if (recheck.httpReachable) {
        return { status: "success", message: "LLM ist wieder über HTTP erreichbar." };
      }
    } catch {
      // Weiter mit Neuinstallation/Neustart.
    }
  }

  const result = await launchOllamaAction(config.model);
  if (result.status === "error") {
    return { status: "error", message: result.message };
  }

  const finalCheck = await checkLlmStatusAction();
  if (finalCheck.httpReachable) {
    return { status: "success", message: result.message };
  }

  return {
    status: "started",
    message:
      "LLM wurde neu gestartet. Beim Laden des Modells kann es einen Moment dauern – bitte gleich erneut prüfen.",
  };
}

/**
 * Startet den Self-Hosted-Datenbank-Stack (falls nötig) und zieht das Schema
 * per Migration nach.
 */
export async function repairDatabaseStatusAction(): Promise<RepairActionResult> {
  if (!(await requireUser())) {
    return { status: "error", message: "Bitte zuerst anmelden." };
  }

  const settings = await getDatabaseRuntimeSettings();
  const containerName =
    settings.provider === "self_hosted" ? settings.selfHostedDocker?.containerName ?? null : null;

  if (containerName) {
    const running = await isContainerRunning(containerName).catch(() => false);
    if (!running) {
      const resume = await ensureSelfHostedDatabaseResumeAction();
      const resumedRunning = await isContainerRunning(containerName).catch(() => false);
      if (!resume.ok && !resumedRunning) {
        const launch = await launchDockerPostgresAction();
        if (launch.status === "error") {
          return { status: "error", message: launch.message };
        }
      }
    }
  }

  if (!settings.databaseUrl) {
    return {
      status: "error",
      message:
        "Es ist keine Datenbank konfiguriert. Bitte richte die Datenbank unter Daten & Hosting ein.",
    };
  }

  const ping = await pingDatabase(settings.databaseUrl);
  if (!ping.ok) {
    return {
      status: "error",
      message: `Datenbank weiterhin nicht erreichbar: ${ping.error ?? "unbekannter Fehler"}`,
    };
  }

  const localMigrations = await getLocalDatabaseMigrationInventory();
  const livePending = resolveSchemaPending({
    localVersions: localMigrations.map((migration) => migration.version),
    storedInstalledVersion: settings.schemaStatus.installedVersion,
    dbAppliedVersions: ping.appliedMigrationVersions,
  });
  if (livePending.ready) {
    return { status: "success", message: "Schema ist bereits aktuell." };
  }

  const schemaResult = await installDatabaseSchemaAction();
  if (schemaResult.status === "error") {
    return { status: "error", message: schemaResult.message };
  }

  return {
    status: "started",
    message: schemaResult.message || "Schema-Installation gestartet …",
  };
}

/**
 * Behebt typische Node-RED-Probleme: Container starten oder bei
 * hängendem Healthcheck neu starten.
 */
export async function repairN8nStatusAction(): Promise<RepairActionResult> {
  if (!(await requireUser())) {
    return { status: "error", message: "Bitte zuerst anmelden." };
  }

  const guard = await requireAutomationsAdmin();
  if (!guard.ok) {
    return {
      status: "error",
      message: "Keine Berechtigung für die Verwaltung von Automationen.",
    };
  }

  const status = await getNodeRedStatus();

  if (!status.availability.available) {
    return {
      status: "error",
      message: status.availability.reason ?? "Docker ist nicht verfügbar.",
    };
  }

  if (status.portStatus && !status.portStatus.free && !status.running) {
    return {
      status: "error",
      message: `Port ${status.port} ist belegt. Bitte den Konflikt manuell beheben.`,
    };
  }

  if (status.running) {
    const probe = await probeN8nHttp(status.port);
    if (probe.ok) {
      return { status: "success", message: "Node-RED antwortet bereits." };
    }

    const stopResult = await stopNodeRed();
    if (stopResult.status === "error") {
      return { status: "error", message: stopResult.message };
    }
  }

  const startResult = status.exists
    ? await resumeExistingNodeRed()
    : await startNodeRed(await resolveRepairAppUrl());

  if (startResult.status === "error") {
    return { status: "error", message: startResult.message };
  }

  return {
    status: "started",
    message:
      startResult.message ||
      "Node-RED wurde gestartet. Beim Erststart kann der Start einige Minuten dauern.",
  };
}
