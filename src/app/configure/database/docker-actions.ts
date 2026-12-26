"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import {
  buildDockerComposeSnippet,
  buildPostgresDatabaseUrl,
  changeDockerPostgresPasswords,
  syncSelfHostedStorageAdminPassword,
  checkDockerAvailability,
  checkPortAvailability,
  dockerContainerExists,
  DEFAULT_DOCKER_OPTIONS,
  DEFAULT_DATABASE_STACK_OPTIONS,
  generatePassword,
  isContainerRunning,
  parsePostgresPasswordFromDatabaseUrl,
  readDockerContainerEnvValue,
  isPreparedDatabaseImage,
  launchDockerGoTrueContainer,
  launchDockerPostgrestContainer,
  launchDockerPostgresContainer,
  launchDockerStorageContainer,
  startDockerContainer,
  stopDockerPostgresContainer,
  stopDockerStackContainer,
  waitForPostgresReady,
  type DockerAvailability,
  type DockerContainerInfo,
  type PortAvailability,
} from "@/lib/runtime/docker.server";
import {
  buildAnonAccessToken,
  buildServiceRoleAccessToken,
  generateJwtSecret,
} from "@/lib/runtime/jwt.server";
import { POSTGREST_DB_SCHEMAS } from "@/lib/runtime/postgrest-db-schemas";
import {
  buildManualInstructions,
  detectPlatform,
  getInstallStatus,
  installDockerAuto,
  type InstallDockerResult,
  type InstallStatus,
  type ManualInstructions,
  type PlatformInfo,
} from "@/lib/runtime/docker-installer.server";
import {
  getRuntimeSelfHostedDockerConfig,
  getRuntimeSelfHostedStackConfig,
  getDatabaseRuntimeSettings,
  getRuntimeDatabaseProvider,
  saveDatabaseRuntimeSettings,
  setRuntimeDatabaseProvider,
  setRuntimeSelfHostedDockerConfig,
  setRuntimeSelfHostedStackConfig,
  updateDatabaseRuntimeInstallationStatus,
} from "@/lib/database/runtime.server";
import {
  formatSchemaInstallErrorMessage,
  isTransientSchemaInstallError,
} from "@/lib/database/schema-install-errors";
import {
  installDatabaseSchema,
  type InstallDatabaseSchemaResult,
} from "@/lib/database/schema-installer";
import { ensureDatabaseCompat } from "@/lib/database/compat-bootstrap.server";

/** Entkoppelt lange Docker-/DB-Jobs vom Server-Action-HTTP-Request (vermeidet „Failed to fetch“). */
function scheduleBackgroundWork(label: string, task: () => Promise<void>): void {
  const run = () => {
    void task().catch((error) => {
      console.error(`[configure/database] Hintergrundtask fehlgeschlagen (${label}):`, error);
    });
  };
  try {
    // Ohne after() kann Next.js den Task abbrechen, sobald die Server Action antwortet.
    after(run);
  } catch {
    run();
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Kurzzeitige DB-/Socket-Fehler beim Stack-Start und Schema-Install sind auf frischen
 * Containern üblich. Retries verhindern den False-Positive „Verbindung unterbrochen“,
 * während die Installation im Hintergrund noch durchläuft.
 */
async function withTransientSchemaRetries<T>(
  label: string,
  task: () => Promise<T>,
  options?: { attempts?: number; baseDelayMs?: number },
): Promise<T> {
  const attempts = options?.attempts ?? 5;
  const baseDelayMs = options?.baseDelayMs ?? 1500;
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
      const retryable = isTransientSchemaInstallError(error) && attempt < attempts;
      if (!retryable) throw error;
      const delayMs = baseDelayMs * attempt;
      console.warn(
        `[configure/database] Transienter Fehler bei ${label} (Versuch ${attempt}/${attempts}), retry in ${delayMs}ms:`,
        error instanceof Error ? error.message : error,
      );
      await sleep(delayMs);
    }
  }

  throw lastError;
}

async function runSelfHostedSchemaInstallation(params: {
  databaseUrl: string;
  proxyUrl: string;
  stackKeys: { anonKey: string; serviceRoleKey: string };
  startedAt: string;
  lastAppliedVersion?: string | null;
  allowSelfSignedTls?: boolean;
}): Promise<InstallDatabaseSchemaResult> {
  const {
    databaseUrl,
    proxyUrl,
    stackKeys,
    startedAt,
    lastAppliedVersion = null,
    allowSelfSignedTls = false,
  } = params;

  await updateDatabaseRuntimeInstallationStatus({
    active: true,
    phase: "connecting",
    message: "Datenbankverbindung wird geprüft …",
    startedAt,
    updatedAt: new Date().toISOString(),
    completedAt: null,
    totalMigrations: 0,
    completedMigrations: 0,
    currentMigrationName: null,
    currentMigrationVersion: null,
    lastAppliedVersion,
  });

  await ensureDatabaseCompat(databaseUrl, { allowSelfSignedTls });

  await updateDatabaseRuntimeInstallationStatus({
    active: true,
    phase: "installing",
    message: "Schema-Installation wird gestartet …",
    startedAt,
    updatedAt: new Date().toISOString(),
    completedAt: null,
    totalMigrations: 0,
    completedMigrations: 0,
    currentMigrationName: null,
    currentMigrationVersion: null,
    lastAppliedVersion,
  });

  const result = await installDatabaseSchema(databaseUrl, {
    allowSelfSignedTls,
    onProgress: async (progress) => {
      const now = new Date().toISOString();
      await updateDatabaseRuntimeInstallationStatus({
        active: progress.phase !== "completed",
        phase: progress.phase,
        message: progress.message,
        startedAt,
        updatedAt: now,
        completedAt: progress.phase === "completed" ? now : null,
        totalMigrations: progress.totalMigrations,
        completedMigrations: progress.completedMigrations,
        currentMigrationName: progress.currentMigrationName,
        currentMigrationVersion: progress.currentMigrationVersion,
        lastAppliedVersion: progress.lastAppliedVersion,
      });
    },
  });

  const finishedAt = new Date().toISOString();
  await saveDatabaseRuntimeSettings({
    url: proxyUrl,
    anonKey: stackKeys.anonKey,
    serviceRoleKey: stackKeys.serviceRoleKey,
    databaseUrl,
    schema: {
      state: "installed",
      installedVersion: result.lastInstalledVersion,
      appliedMigrationCount: result.appliedMigrationCount,
      lastRunAt: finishedAt,
      lastError: null,
      installation: {
        active: false,
        phase: "completed",
        message:
          result.queuedMigrationCount > 0
            ? `Schema erfolgreich installiert. ${result.queuedMigrationCount} Migrationen abgeschlossen.`
            : "Schema ist bereits aktuell.",
        startedAt,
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

  return result;
}

async function persistSchemaInstallFailure(params: {
  databaseUrl: string;
  proxyUrl: string;
  stackKeys: { anonKey: string; serviceRoleKey: string };
  startedAt: string;
  error: unknown;
}) {
  const failedAt = new Date().toISOString();
  const message = formatSchemaInstallErrorMessage(params.error);
  const runtime = await getDatabaseRuntimeSettings();
  const currentInstallation = runtime.schemaStatus.installation;

  // Stale-Guard: neuerer Lauf oder bereits erfolgreiche Installation nicht überschreiben.
  if (
    currentInstallation?.startedAt &&
    currentInstallation.startedAt !== params.startedAt
  ) {
    return message;
  }
  if (
    currentInstallation?.phase === "completed" ||
    runtime.schemaStatus.ready ||
    runtime.schemaStatus.state === "installed"
  ) {
    return message;
  }

  await saveDatabaseRuntimeSettings({
    url: params.proxyUrl,
    anonKey: params.stackKeys.anonKey || runtime.anonKey || "",
    serviceRoleKey: params.stackKeys.serviceRoleKey || runtime.serviceRoleKey || "",
    databaseUrl: params.databaseUrl,
    schema: {
      state: "error",
      installedVersion: runtime.schemaStatus.installedVersion,
      appliedMigrationCount: runtime.schemaStatus.appliedMigrationCount,
      lastRunAt: failedAt,
      lastError: message,
      installation: {
        active: false,
        phase: "error",
        message,
        startedAt: params.startedAt,
        updatedAt: failedAt,
        completedAt: failedAt,
        totalMigrations: currentInstallation?.totalMigrations ?? 0,
        completedMigrations: currentInstallation?.completedMigrations ?? 0,
        currentMigrationName: currentInstallation?.currentMigrationName ?? null,
        currentMigrationVersion: currentInstallation?.currentMigrationVersion ?? null,
        lastAppliedVersion:
          currentInstallation?.lastAppliedVersion ?? runtime.schemaStatus.installedVersion,
      },
    },
  });

  return message;
}

/**
 * Bestimmt die App-Basis-URL, unter der der Reverse-Proxy /api/database/* lebt.
 * Priorisiert Konfigurations-ENV, faellt sonst auf den aktuellen Request-Host
 * zurueck und nutzt erst danach localhost als Default.
 */
async function resolveSelfHostedAppUrl(): Promise<string> {
  const fromEnv = (process.env.EASYERP_APP_URL
    ?? process.env.NEXT_PUBLIC_APP_URL
    ?? process.env.NEXT_PUBLIC_SITE_URL
    ?? ""
  ).trim();
  if (fromEnv) {
    return fromEnv.replace(/\/+$/u, "");
  }

  try {
    const { headers } = await import("next/headers");
    const hdr = await headers();
    const host = hdr.get("x-forwarded-host") ?? hdr.get("host");
    if (host) {
      const proto = hdr.get("x-forwarded-proto") ?? "http";
      return `${proto}://${host}`.replace(/\/+$/u, "");
    }
  } catch {
    // ausserhalb eines Request-Kontexts (z. B. statisches Skript) -> Fallback.
  }

  return "http://localhost:3000";
}

export type DockerStatusResult = {
  availability: DockerAvailability;
  config: DockerContainerInfo | null;
  composeSnippet: string | null;
  running: boolean;
  port: PortAvailability;
  platform: PlatformInfo;
  installStatus: InstallStatus;
  manualInstructions: ManualInstructions;
};

// Frueher: nacktes postgres:16 oder supabase/postgres. Beides wird auf easyerp/datenbank
// (Retag des vorbereiteten Upstream-Images) migriert, damit GoTrue + PostgREST die
// Auth-/Storage-Schemas finden.
const LEGACY_PLAIN_POSTGRES_TAGS = new Set<string>([
  "postgres:16",
  "postgres:15",
  "postgres:14",
]);

function isLegacyDatabaseImage(imageTag: string): boolean {
  if (!imageTag) return true;
  if (LEGACY_PLAIN_POSTGRES_TAGS.has(imageTag)) return true;
  if (imageTag.startsWith("supabase/postgres")) return true;
  return false;
}

async function resolvePostgresContainerPassword(options: {
  storedPassword: string | null | undefined;
  containerName: string;
}): Promise<string> {
  const fromStored = options.storedPassword?.trim();
  if (fromStored) return fromStored;

  const runtime = await getDatabaseRuntimeSettings();
  const fromDatabaseUrl = parsePostgresPasswordFromDatabaseUrl(runtime.databaseUrl);
  if (fromDatabaseUrl) return fromDatabaseUrl;

  if (await dockerContainerExists(options.containerName)) {
    const fromContainer = await readDockerContainerEnvValue(
      options.containerName,
      "POSTGRES_PASSWORD",
    );
    if (fromContainer) return fromContainer;
  }

  return generatePassword();
}

async function buildContainerInfo(): Promise<DockerContainerInfo> {
  const stored = await getRuntimeSelfHostedDockerConfig();
  const storedImage = stored?.imageTag?.trim() ?? "";
  const usingLegacyImage = isLegacyDatabaseImage(storedImage);

  const containerName = stored?.containerName?.trim() || DEFAULT_DOCKER_OPTIONS.containerName;
  const imageTag = usingLegacyImage || !storedImage
    ? DEFAULT_DOCKER_OPTIONS.imageTag
    : storedImage;
  const port = typeof stored?.port === "number" && stored.port > 0 ? stored.port : DEFAULT_DOCKER_OPTIONS.port;
  // Beim Wechsel auf easyerp/datenbank Default-Credentials wiederherstellen.
  const databaseName = usingLegacyImage
    ? DEFAULT_DOCKER_OPTIONS.databaseName
    : stored?.databaseName?.trim() || DEFAULT_DOCKER_OPTIONS.databaseName;
  const username = usingLegacyImage
    ? DEFAULT_DOCKER_OPTIONS.username
    : stored?.username?.trim() || DEFAULT_DOCKER_OPTIONS.username;
  const password = await resolvePostgresContainerPassword({
    storedPassword: usingLegacyImage ? undefined : stored?.password,
    containerName,
  });

  return { containerName, imageTag, port, databaseName, username, password };
}

export async function getDockerStatusAction(): Promise<DockerStatusResult> {
  const [availability, platform, installStatus] = await Promise.all([
    checkDockerAvailability(),
    detectPlatform(),
    getInstallStatus(),
  ]);
  const config = await buildContainerInfo();
  const running = availability.available
    ? await isContainerRunning(config.containerName)
    : false;
  const port = await checkPortAvailability(config.port, config.containerName);
  return {
    availability,
    config,
    composeSnippet: buildDockerComposeSnippet(config),
    running,
    port,
    platform,
    installStatus,
    manualInstructions: buildManualInstructions(platform),
  };
}

export type DockerInstallActionResult = {
  result: InstallDockerResult;
  status: InstallStatus;
  availability: DockerAvailability;
};

export async function installDockerAction(): Promise<DockerInstallActionResult> {
  const result = await installDockerAuto();
  const [status, availability] = await Promise.all([
    getInstallStatus(),
    checkDockerAvailability(),
  ]);
  scheduleConfigureDatabaseRevalidation();
  return { result, status, availability };
}

export async function pollDockerInstallStatusAction(): Promise<{
  status: InstallStatus;
  availability: DockerAvailability;
}> {
  const [status, availability] = await Promise.all([
    getInstallStatus(),
    checkDockerAvailability(),
  ]);
  return { status, availability };
}

export type LaunchDockerResult =
  | {
      status: "success";
      message: string;
      databaseUrl: string;
      config: DockerContainerInfo;
    }
  | {
      status: "error";
      message: string;
      availability?: DockerAvailability;
    };

export async function launchDockerPostgresAction(): Promise<LaunchDockerResult> {
  const availability = await checkDockerAvailability();
  if (!availability.available) {
    return {
      status: "error",
      message:
        availability.reason ??
        "Docker konnte auf diesem System nicht gefunden werden.",
      availability,
    };
  }

  const stored = await getRuntimeSelfHostedDockerConfig();
  const baseInfo = await buildContainerInfo();
  const containerInfo: DockerContainerInfo = {
    ...baseInfo,
    password: stored?.password ?? generatePassword(),
  };

  const appUrl = await resolveSelfHostedAppUrl();
  const proxyUrl = `${appUrl}/api/database`;

  const startedAt = new Date().toISOString();

  try {
    await launchDockerPostgresContainer(containerInfo);
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Der Docker-Container konnte nicht gestartet werden.",
    };
  }

  await setRuntimeSelfHostedDockerConfig({
    containerName: containerInfo.containerName,
    imageTag: containerInfo.imageTag,
    port: containerInfo.port,
    databaseName: containerInfo.databaseName,
    username: containerInfo.username,
    password: containerInfo.password,
    startedAt,
  });
  await setRuntimeDatabaseProvider("self_hosted");

  const databaseUrl = buildPostgresDatabaseUrl({
    username: containerInfo.username,
    password: containerInfo.password,
    port: containerInfo.port,
    databaseName: containerInfo.databaseName,
  });

  await saveDatabaseRuntimeSettings({
    url: proxyUrl,
    anonKey: "",
    serviceRoleKey: "",
    databaseUrl,
    schema: {
      state: "pending",
      installedVersion: null,
      appliedMigrationCount: 0,
      lastRunAt: null,
      lastError: null,
      installation: {
        active: true,
        phase: "saving_config",
        message: "Container läuft. Verbindung wird gespeichert.",
        startedAt,
        updatedAt: startedAt,
        completedAt: null,
        totalMigrations: 0,
        completedMigrations: 0,
        currentMigrationName: null,
        currentMigrationVersion: null,
        lastAppliedVersion: null,
      },
    },
  });

  try {
    await updateDatabaseRuntimeInstallationStatus({
      active: true,
      phase: "connecting",
      message: "Datenbank-Stack und Schema werden im Hintergrund eingerichtet …",
      startedAt,
      updatedAt: new Date().toISOString(),
      completedAt: null,
      totalMigrations: 0,
      completedMigrations: 0,
      currentMigrationName: null,
      currentMigrationVersion: null,
      lastAppliedVersion: null,
    });

    scheduleBackgroundWork("self-hosted-stack-setup", () =>
      completeSelfHostedStackSetup({
        databaseUrl,
        containerInfo,
        appUrl,
        proxyUrl,
        startedAt,
      }),
    );
  } catch (error) {
    const failedAt = new Date().toISOString();
    const message = error instanceof Error ? error.message : String(error);
    await saveDatabaseRuntimeSettings({
      url: proxyUrl,
      anonKey: "",
      serviceRoleKey: "",
      databaseUrl,
      schema: {
        state: "error",
        installedVersion: null,
        appliedMigrationCount: 0,
        lastRunAt: failedAt,
        lastError: message,
        installation: {
          active: false,
          phase: "error",
          message,
          startedAt,
          updatedAt: failedAt,
          completedAt: failedAt,
          totalMigrations: 0,
          completedMigrations: 0,
          currentMigrationName: null,
          currentMigrationVersion: null,
          lastAppliedVersion: null,
        },
      },
    });

    scheduleSchemaInstallSurfaceRevalidation();

    return {
      status: "error",
      message,
    };
  }

  // Kein Layout-Revalidate hier — der Client pollt /api/runtime/schema-status und würde
  // sonst mitten im „Container starten“-Flow zurückgesetzt (revalidatePath("/", "layout")).

  return {
    status: "success",
    message:
      "Container wird installiert. Auth-, REST-, Storage-API und Schema werden im Hintergrund eingerichtet – bitte kurz warten.",
    databaseUrl,
    config: containerInfo,
  };
}

export type InstallDatabaseSchemaActionResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string };

function scheduleSchemaInstallSurfaceRevalidation(): void {
  try {
    after(() => {
      revalidatePath("/", "layout");
      revalidatePath("/configure/database");
      revalidatePath("/settings/data-hosting/database");
      revalidatePath("/auth/login");
    });
  } catch {
    // Detached background work: UI refreshes via /api/runtime/schema-status + router.refresh().
  }
}

function scheduleConfigureDatabaseRevalidation(): void {
  try {
    after(() => {
      revalidatePath("/configure/database");
    });
  } catch {
    // see scheduleSchemaInstallSurfaceRevalidation
  }
}

export async function installDatabaseSchemaAction(): Promise<InstallDatabaseSchemaActionResult> {
  const availability = await checkDockerAvailability();
  if (!availability.available) {
    return {
      status: "error",
      message:
        availability.reason ??
        "Docker konnte auf diesem System nicht gefunden werden.",
    };
  }

  const runtime = await getDatabaseRuntimeSettings();
  const activeInstall = runtime.schemaStatus.installation;
  if (
    activeInstall?.active &&
    (activeInstall.phase === "connecting" ||
      activeInstall.phase === "installing" ||
      activeInstall.phase === "saving_config")
  ) {
    return {
      status: "success",
      message: "Schema-Installation läuft bereits …",
    };
  }

  const stored = await getRuntimeSelfHostedDockerConfig();
  const containerInfo = await buildContainerInfo();
  const running = await isContainerRunning(containerInfo.containerName).catch(() => false);

  if (!running) {
    return {
      status: "error",
      message: "Der Postgres-Container läuft nicht. Bitte zuerst „Container installieren“.",
    };
  }

  const databaseUrl =
    runtime.databaseUrl?.trim() ||
    buildPostgresDatabaseUrl({
      username: stored?.username ?? containerInfo.username,
      password: stored?.password ?? containerInfo.password,
      port: stored?.port ?? containerInfo.port,
      databaseName: stored?.databaseName ?? containerInfo.databaseName,
    });

  const appUrl = await resolveSelfHostedAppUrl();
  const proxyUrl = runtime.url?.trim() || `${appUrl}/api/database`;
  const startedAt = new Date().toISOString();
  const stackKeys = {
    anonKey: runtime.anonKey ?? "",
    serviceRoleKey: runtime.serviceRoleKey ?? "",
  };
  const lastAppliedVersion = runtime.schemaStatus.installedVersion;
  const stackContainerInfo: DockerContainerInfo = {
    ...containerInfo,
    password: stored?.password ?? containerInfo.password,
  };

  await updateDatabaseRuntimeInstallationStatus({
    active: true,
    phase: "connecting",
    message: "Schema-Installation wird vorbereitet …",
    startedAt,
    updatedAt: startedAt,
    completedAt: null,
    totalMigrations: 0,
    completedMigrations: 0,
    currentMigrationName: null,
    currentMigrationVersion: null,
    lastAppliedVersion,
  });

  // Lange Migrationen blockieren den HTTP-Request nicht — sonst bricht der Browser
  // die Server-Action mit „Failed to fetch“ ab, obwohl der Server weiterarbeitet.
  scheduleBackgroundWork("self-hosted-schema-install", async () => {
    let keys = stackKeys;
    try {
      await withTransientSchemaRetries("self-hosted-schema-install", async () => {
        if (!keys.anonKey || !keys.serviceRoleKey) {
          keys = await bringUpDatabaseStack({
            hostDatabaseUrl: databaseUrl,
            containerInfo: stackContainerInfo,
            appUrl,
            proxyUrl,
          });
        }

        await runSelfHostedSchemaInstallation({
          databaseUrl,
          proxyUrl,
          stackKeys: keys,
          startedAt,
          lastAppliedVersion,
        });
      });
    } catch (error) {
      await persistSchemaInstallFailure({
        databaseUrl,
        proxyUrl,
        stackKeys: keys,
        startedAt,
        error,
      });
    }
  });

  return {
    status: "success",
    message: "Schema-Installation gestartet. Bitte warten, bis alle Schritte abgeschlossen sind.",
  };
}

export async function pollSchemaInstallStatusAction(): Promise<{
  installation: Awaited<
    ReturnType<typeof getDatabaseRuntimeSettings>
  >["schemaStatus"]["installation"];
  state: Awaited<ReturnType<typeof getDatabaseRuntimeSettings>>["schemaStatus"]["state"];
  ready: boolean;
}> {
  const settings = await getDatabaseRuntimeSettings();
  return {
    installation: settings.schemaStatus.installation,
    state: settings.schemaStatus.state,
    ready: settings.schemaReady,
  };
}

export type StopDockerResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export async function stopDockerPostgresAction(): Promise<StopDockerResult> {
  const info = await buildContainerInfo();
  const stack = await getRuntimeSelfHostedStackConfig();
  try {
    if (stack?.gotrueContainer) {
      await stopDockerStackContainer(stack.gotrueContainer);
    }
    if (stack?.postgrestContainer) {
      await stopDockerStackContainer(stack.postgrestContainer);
    }
    if (stack?.storageContainer) {
      await stopDockerStackContainer(stack.storageContainer);
    }
    await stopDockerPostgresContainer(info.containerName);
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Container konnte nicht gestoppt werden.",
    };
  }

  scheduleConfigureDatabaseRevalidation();

  return {
    status: "success",
    message: "Container wurden gestoppt.",
  };
}

export type UpdateDockerPasswordResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export async function updateDockerPasswordAction(
  newPassword: string,
): Promise<UpdateDockerPasswordResult> {
  const trimmed = newPassword.trim();
  if (trimmed.length < 8) {
    return {
      status: "error",
      message: "Das Passwort muss mindestens 8 Zeichen lang sein.",
    };
  }

  const stored = await getRuntimeSelfHostedDockerConfig();
  const containerInfo = await buildContainerInfo();
  const currentPassword = stored?.password?.trim() || containerInfo.password;

  if (currentPassword === trimmed) {
    return { status: "success", message: "Passwort unverändert gespeichert." };
  }

  const running = await isContainerRunning(containerInfo.containerName).catch(() => false);

  try {
    if (running) {
      await changeDockerPostgresPasswords({
        containerName: containerInfo.containerName,
        adminUsername: containerInfo.username,
        databaseName: containerInfo.databaseName,
        currentPassword,
        newPassword: trimmed,
      });

      const stack = await getRuntimeSelfHostedStackConfig();
      if (stack?.gotrueContainer) {
        const appUrl = await resolveSelfHostedAppUrl();
        const proxyUrl = `${appUrl}/api/database`;
        const nextContainerInfo = { ...containerInfo, password: trimmed };
        const nextDatabaseUrl = buildPostgresDatabaseUrl({
          username: containerInfo.username,
          password: trimmed,
          port: containerInfo.port,
          databaseName: containerInfo.databaseName,
        });

        scheduleBackgroundWork("self-hosted-stack-password-refresh", async () => {
          const stackKeys = await bringUpDatabaseStack({
            hostDatabaseUrl: nextDatabaseUrl,
            containerInfo: nextContainerInfo,
            appUrl,
            proxyUrl,
          });
          await saveDatabaseRuntimeSettings({
            url: proxyUrl,
            anonKey: stackKeys.anonKey,
            serviceRoleKey: stackKeys.serviceRoleKey,
            databaseUrl: nextDatabaseUrl,
          });
          revalidatePath("/", "layout");
          revalidatePath("/configure/database");
          revalidatePath("/settings/data-hosting/database");
        });
      }
    }

    const nextContainerInfo: DockerContainerInfo = {
      ...containerInfo,
      password: trimmed,
    };

    await setRuntimeSelfHostedDockerConfig({
      containerName: nextContainerInfo.containerName,
      imageTag: nextContainerInfo.imageTag,
      port: nextContainerInfo.port,
      databaseName: nextContainerInfo.databaseName,
      username: nextContainerInfo.username,
      password: trimmed,
      startedAt: stored?.startedAt ?? null,
    });

    const runtime = await getDatabaseRuntimeSettings();
    const databaseUrl = buildPostgresDatabaseUrl({
      username: nextContainerInfo.username,
      password: trimmed,
      port: nextContainerInfo.port,
      databaseName: nextContainerInfo.databaseName,
    });

    await saveDatabaseRuntimeSettings({
      url: runtime.url ?? `${(await resolveSelfHostedAppUrl())}/api/database`,
      anonKey: runtime.anonKey ?? "",
      serviceRoleKey: runtime.serviceRoleKey,
      databaseUrl,
    });
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Das Passwort konnte nicht geändert werden.",
    };
  }

  scheduleSchemaInstallSurfaceRevalidation();

  return {
    status: "success",
    message: running
      ? "Passwort wurde geändert und die Verbindungen aktualisiert."
      : "Passwort wurde gespeichert. Beim nächsten Container-Start wird es verwendet.",
  };
}

async function completeSelfHostedStackSetup(params: {
  databaseUrl: string;
  containerInfo: DockerContainerInfo;
  appUrl: string;
  proxyUrl: string;
  startedAt: string;
}): Promise<void> {
  const { databaseUrl, containerInfo, appUrl, proxyUrl, startedAt } = params;

  let stackKeys = { anonKey: "", serviceRoleKey: "" };

  try {
    await withTransientSchemaRetries("self-hosted-stack-setup", async () => {
      await ensureDatabaseCompat(databaseUrl);
      stackKeys = await bringUpDatabaseStack({
        hostDatabaseUrl: databaseUrl,
        containerInfo,
        appUrl,
        proxyUrl,
      });

      await runSelfHostedSchemaInstallation({
        databaseUrl,
        proxyUrl,
        stackKeys,
        startedAt,
        lastAppliedVersion: null,
      });
    });

    scheduleSchemaInstallSurfaceRevalidation();
  } catch (error) {
    const runtime = await getDatabaseRuntimeSettings();
    if (!stackKeys.anonKey || !stackKeys.serviceRoleKey) {
      stackKeys = {
        anonKey: runtime.anonKey ?? "",
        serviceRoleKey: runtime.serviceRoleKey ?? "",
      };
    }

    await persistSchemaInstallFailure({
      databaseUrl,
      proxyUrl,
      stackKeys,
      startedAt,
      error,
    });
    scheduleSchemaInstallSurfaceRevalidation();
  }
}

/**
 * Bringt GoTrue + PostgREST hoch, sodass die App ueber den /api/database-Proxy
 * gegen die self-hosted Datenbank sprechen kann. Generiert JWT-Secret + Anon/
 * Service-Role-Tokens (oder verwendet vorhandene aus runtime-config.json,
 * damit ein Container-Restart die Tokens nicht invalidiert).
 */
async function bringUpDatabaseStack(params: {
  hostDatabaseUrl: string;
  containerInfo: DockerContainerInfo;
  appUrl: string;
  proxyUrl: string;
}): Promise<{ anonKey: string; serviceRoleKey: string }> {
  const { hostDatabaseUrl: _hostDatabaseUrl, containerInfo, appUrl, proxyUrl } = params;
  const stack = (await getRuntimeSelfHostedStackConfig()) ?? {};
  const jwtSecret = stack.jwtSecret ?? generateJwtSecret();
  const anonKey = buildAnonAccessToken(jwtSecret);
  const serviceRoleKey = buildServiceRoleAccessToken(jwtSecret);

  // Container-interne DB-URL: PostgREST/GoTrue erreichen Postgres im easyerp-net
  // ueber den Container-Hostnamen + Standardport 5432, NICHT ueber den Host-Port.
  const containerDatabaseUrl =
    `postgresql://${encodeURIComponent(containerInfo.username)}` +
    `:${encodeURIComponent(containerInfo.password)}` +
    `@${containerInfo.containerName}:5432/${encodeURIComponent(containerInfo.databaseName)}`;

  // Spezifisch fuer GoTrue: Wir verbinden als `postgres`, supabase/postgres
  // setzt `search_path = auth` aber nur fuer den `supabase_auth_admin`-User.
  // Daher zwingen wir den search_path per `options`-Parameter, sonst landen
  // GoTrue-Enums (factor_type, aal_level, ...) im public-Schema und spaetere
  // Migrations wie `auth.factor_type add value 'phone'` scheitern.
  const gotrueDatabaseUrl =
    `${containerDatabaseUrl}?options=${encodeURIComponent("-c search_path=auth,public")}`;

  const postgrestPort = stack.postgrestPort ?? DEFAULT_DATABASE_STACK_OPTIONS.postgrestPort;
  const postgrestContainer = stack.postgrestContainer
    ?? DEFAULT_DATABASE_STACK_OPTIONS.postgrestContainer;
  const postgrestImage = stack.postgrestImage
    ?? DEFAULT_DATABASE_STACK_OPTIONS.postgrestImage;

  const gotruePort = stack.gotruePort ?? DEFAULT_DATABASE_STACK_OPTIONS.gotruePort;
  const gotrueContainer = stack.gotrueContainer
    ?? DEFAULT_DATABASE_STACK_OPTIONS.gotrueContainer;
  const gotrueImage = stack.gotrueImage ?? DEFAULT_DATABASE_STACK_OPTIONS.gotrueImage;
  const storagePort = stack.storagePort ?? DEFAULT_DATABASE_STACK_OPTIONS.storagePort;
  const storageContainer = stack.storageContainer
    ?? DEFAULT_DATABASE_STACK_OPTIONS.storageContainer;
  const storageImage = stack.storageImage ?? DEFAULT_DATABASE_STACK_OPTIONS.storageImage;
  const siteUrl = appUrl;

  await launchDockerPostgrestContainer({
    containerName: postgrestContainer,
    imageTag: postgrestImage,
    port: postgrestPort,
    databaseUrl: containerDatabaseUrl,
    jwtSecret,
    dbSchemas: POSTGREST_DB_SCHEMAS,
    dbAnonRole: "anon",
  });

  await launchDockerGoTrueContainer({
    containerName: gotrueContainer,
    imageTag: gotrueImage,
    port: gotruePort,
    databaseUrl: gotrueDatabaseUrl,
    jwtSecret,
    siteUrl,
    apiExternalUrl: `${proxyUrl}/auth/v1`,
    disableSignup: false,
  });

  if (isPreparedDatabaseImage(containerInfo.imageTag)) {
    await syncSelfHostedStorageAdminPassword({
      containerName: containerInfo.containerName,
      databaseName: containerInfo.databaseName,
      postgresPassword: containerInfo.password,
    });
  }

  await launchDockerStorageContainer({
    containerName: storageContainer,
    imageTag: storageImage,
    port: storagePort,
    databaseUrl:
      `postgres://supabase_storage_admin:${encodeURIComponent(containerInfo.password)}` +
      `@${containerInfo.containerName}:5432/${encodeURIComponent(containerInfo.databaseName)}`,
    jwtSecret,
    anonKey,
    serviceKey: serviceRoleKey,
    postgrestUrl: `http://${postgrestContainer}:3000`,
    publicUrl: appUrl,
    tenantId: "stub",
    region: "stub",
  });

  const startedAt = new Date().toISOString();
  await setRuntimeSelfHostedStackConfig({
    jwtSecret,
    postgrestContainer,
    postgrestImage,
    postgrestPort,
    gotrueContainer,
    gotrueImage,
    gotruePort,
    storageContainer,
    storageImage,
    storagePort,
    siteUrl,
    startedAt,
  });

  return { anonKey, serviceRoleKey };
}

export type ResumeSelfHostedDatabaseResult = {
  ok: boolean;
  started: string[];
  reason?: string;
};

function resumeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function waitForGoTrueHealth(port: number, maxAttempts = 30): Promise<boolean> {
  const url = `http://127.0.0.1:${port}/health`;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return true;
    } catch {
      // Noch nicht erreichbar.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

async function isPostgrestReachable(port: number): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/`, {
      signal: AbortSignal.timeout(2000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function stackContainerNeedsRecreate(
  stack: Awaited<ReturnType<typeof getRuntimeSelfHostedStackConfig>>,
): Promise<boolean> {
  if (!stack) return true;
  const names = [
    stack.postgrestContainer,
    stack.gotrueContainer,
    stack.storageContainer,
  ].filter(Boolean) as string[];
  if (names.length === 0) return true;
  for (const name of names) {
    if (!(await dockerContainerExists(name))) return true;
  }
  return false;
}

/**
 * Reaktiviert einen bereits eingerichteten Self-Hosted-Datenbank-Stack nach
 * Server-/Docker-Neustart. Fehlende Container werden aus der gespeicherten
 * Konfiguration neu erstellt (Volumes bleiben erhalten) — ohne Schema-Reinstall.
 */
export async function resumeSelfHostedDatabaseStack(): Promise<ResumeSelfHostedDatabaseResult> {
  const provider = await getRuntimeDatabaseProvider();
  if (provider !== "self_hosted") {
    return { ok: true, started: [], reason: "not_self_hosted" };
  }

  const storedDocker = await getRuntimeSelfHostedDockerConfig();
  if (!storedDocker?.containerName) {
    return { ok: false, started: [], reason: "not_configured" };
  }

  const availability = await checkDockerAvailability();
  if (!availability.available) {
    return { ok: false, started: [], reason: "docker_unavailable" };
  }

  const containerInfo = await buildContainerInfo();
  const started: string[] = [];
  const pgName = containerInfo.containerName;

  if (!(await isContainerRunning(pgName))) {
    try {
      if (!(await dockerContainerExists(pgName))) {
        await launchDockerPostgresContainer(containerInfo);
      } else {
        await startDockerContainer(pgName);
      }
      started.push(pgName);
      await waitForPostgresReady(containerInfo);
    } catch (error) {
      return {
        ok: false,
        started,
        reason: `postgres_resume_failed: ${resumeErrorMessage(error)}`,
      };
    }
  }

  const stack = await getRuntimeSelfHostedStackConfig();
  const runtime = await getDatabaseRuntimeSettings();
  const appUrl = await resolveSelfHostedAppUrl();
  const proxyUrl = runtime.url?.trim() || `${appUrl}/api/database`;
  const databaseUrl =
    runtime.databaseUrl?.trim() ||
    buildPostgresDatabaseUrl({
      username: containerInfo.username,
      password: containerInfo.password,
      port: containerInfo.port,
      databaseName: containerInfo.databaseName,
    });

  let gotrueStarted = false;

  if (await stackContainerNeedsRecreate(stack)) {
    try {
      await bringUpDatabaseStack({
        hostDatabaseUrl: databaseUrl,
        containerInfo,
        appUrl,
        proxyUrl,
      });
      const updatedStack = await getRuntimeSelfHostedStackConfig();
      for (const name of [
        updatedStack?.postgrestContainer,
        updatedStack?.gotrueContainer,
        updatedStack?.storageContainer,
      ]) {
        if (name) started.push(name);
      }
      gotrueStarted = Boolean(updatedStack?.gotrueContainer);
    } catch (error) {
      return {
        ok: false,
        started,
        reason: `stack_resume_failed: ${resumeErrorMessage(error)}`,
      };
    }
  } else if (stack) {
    const dependents: Array<string | null | undefined> = [
      stack.postgrestContainer,
      stack.gotrueContainer,
      stack.storageContainer,
    ];
    for (const name of dependents) {
      if (!name) continue;
      if (await isContainerRunning(name)) continue;
      if (!(await dockerContainerExists(name))) continue;
      try {
        await startDockerContainer(name);
        started.push(name);
        if (name === stack.gotrueContainer) gotrueStarted = true;
      } catch {
        // Best effort.
      }
    }
  }

  const finalStack = await getRuntimeSelfHostedStackConfig();
  const postgrestPort =
    finalStack?.postgrestPort ?? DEFAULT_DATABASE_STACK_OPTIONS.postgrestPort;

  if (finalStack?.postgrestContainer && !(await isPostgrestReachable(postgrestPort))) {
    try {
      await bringUpDatabaseStack({
        hostDatabaseUrl: databaseUrl,
        containerInfo,
        appUrl,
        proxyUrl,
      });
      for (const name of [
        finalStack.postgrestContainer,
        finalStack.gotrueContainer,
        finalStack.storageContainer,
      ]) {
        if (name && !started.includes(name)) started.push(name);
      }
      gotrueStarted = Boolean(finalStack.gotrueContainer);
    } catch (error) {
      return {
        ok: false,
        started,
        reason: `stack_recreate_failed: ${resumeErrorMessage(error)}`,
      };
    }
  }

  if (gotrueStarted && finalStack?.gotruePort) {
    await waitForGoTrueHealth(finalStack.gotruePort);
  }

  return { ok: true, started: started.filter(Boolean) };
}

export async function ensureSelfHostedDatabaseResumeAction(): Promise<ResumeSelfHostedDatabaseResult> {
  return resumeSelfHostedDatabaseStack();
}

export async function getDatabaseInstallerBadgeStatusAction(): Promise<{
  configured: boolean;
  schemaReady: boolean;
  installedVersion: string | null;
  containerRunning?: boolean;
  activeProvider: Awaited<ReturnType<typeof getRuntimeDatabaseProvider>>;
}> {
  const settings = await getDatabaseRuntimeSettings();
  const containerRunning =
    settings.provider === "self_hosted" && settings.selfHostedDocker?.containerName
      ? await isContainerRunning(settings.selfHostedDocker.containerName).catch(() => false)
      : undefined;

  return {
    configured: settings.configured,
    schemaReady: settings.schemaReady,
    installedVersion: settings.schemaStatus.installedVersion,
    containerRunning,
    activeProvider: settings.provider,
  };
}
