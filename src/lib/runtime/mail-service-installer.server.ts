import "server-only";

import { randomBytes } from "node:crypto";

import pg from "pg";

import {
  getDatabaseRuntimeSettings,
  getRuntimeMailServiceConfig,
  setRuntimeMailServiceConfig,
  type StoredMailServiceConfig,
} from "@/lib/database/runtime.server";
import { generateMailCredentialsKey, isMailCredentialsKey } from "@/lib/mail/crypto";
import {
  DEFAULT_MAIL_SERVICE_OPTIONS,
  checkDockerAvailability,
  ensureMailServiceImageBuilt,
  generatePassword,
  launchDockerMailServiceContainer,
  launchDockerMailWorkerContainer,
  stopMailServiceContainers,
  waitForMailServiceReady,
  type DockerMailServiceInfo,
} from "@/lib/runtime/docker.server";

/**
 * Provisioniert easyerp-mail-service + easyerp-mail-worker:
 * 1. Secrets erzeugen/lesen (credentialsKey, serviceToken, dbRolePassword)
 * 2. Passwort der DB-Rolle mail_service setzen (Admin-Verbindung)
 * 3. Image lokal bauen, beide Container starten, auf /health warten
 * 4. Konfiguration in data/runtime-config.json persistieren
 */

export type MailServiceInstallResult = {
  ok: boolean;
  port: number;
  error?: string;
};

async function ensureMailServiceDbRolePassword(databaseUrl: string, password: string): Promise<void> {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    // Identifier ist fix (kein User-Input); Passwort als Literal escapen
    const escaped = password.replace(/'/g, "''");
    await client.query(`ALTER ROLE mail_service LOGIN PASSWORD '${escaped}'`);
  } finally {
    await client.end();
  }
}

export async function ensureMailServiceRunning(): Promise<MailServiceInstallResult> {
  const docker = await checkDockerAvailability();
  if (!docker.available) {
    return { ok: false, port: DEFAULT_MAIL_SERVICE_OPTIONS.port, error: "Docker is not available" };
  }

  const settings = await getDatabaseRuntimeSettings();
  const databaseUrl = settings.databaseUrl;
  if (!databaseUrl) {
    return {
      ok: false,
      port: DEFAULT_MAIL_SERVICE_OPTIONS.port,
      error: "databaseUrl is not configured (self-hosted stack required)",
    };
  }

  const stored = (await getRuntimeMailServiceConfig()) ?? {};
  const credentialsKey = isMailCredentialsKey(stored.credentialsKey)
    ? stored.credentialsKey!.trim()
    : generateMailCredentialsKey();
  const config: StoredMailServiceConfig = {
    enabled: true,
    serviceContainerName:
      stored.serviceContainerName ?? DEFAULT_MAIL_SERVICE_OPTIONS.serviceContainerName,
    workerContainerName:
      stored.workerContainerName ?? DEFAULT_MAIL_SERVICE_OPTIONS.workerContainerName,
    imageTag: stored.imageTag ?? DEFAULT_MAIL_SERVICE_OPTIONS.imageTag,
    port: stored.port ?? DEFAULT_MAIL_SERVICE_OPTIONS.port,
    credentialsKey,
    serviceToken: stored.serviceToken ?? randomBytes(24).toString("base64url"),
    dbRolePassword: stored.dbRolePassword ?? generatePassword(),
    startedAt: stored.startedAt ?? null,
  };

  try {
    await ensureMailServiceDbRolePassword(databaseUrl, config.dbRolePassword!);

    // Postgres-Containername aus der databaseUrl bzw. Standard-Stack ableiten
    const parsedUrl = new URL(databaseUrl);
    const postgresContainerName =
      parsedUrl.hostname === "localhost" || parsedUrl.hostname === "127.0.0.1"
        ? "easyerp-postgres"
        : parsedUrl.hostname;
    const databaseName = parsedUrl.pathname.replace(/^\//, "") || "postgres";

    const info: DockerMailServiceInfo = {
      serviceContainerName: config.serviceContainerName!,
      workerContainerName: config.workerContainerName!,
      imageTag: config.imageTag!,
      port: config.port!,
      postgresContainerName,
      databaseName,
      dbRolePassword: config.dbRolePassword!,
      credentialsKey: config.credentialsKey!,
      serviceToken: config.serviceToken!,
      // Attachment-Blobs: storage-api im easyerp-net (Container-Port 5000)
      storageUrl: "http://easyerp-storage:5000",
      storageServiceKey: settings.serviceRoleKey ?? null,
      microsoftOAuth:
        stored.microsoftOAuth?.clientId && stored.microsoftOAuth?.clientSecret
          ? {
              clientId: stored.microsoftOAuth.clientId,
              clientSecret: stored.microsoftOAuth.clientSecret,
              tenant: stored.microsoftOAuth.tenant ?? "common",
            }
          : null,
      googleOAuth:
        stored.googleOAuth?.clientId && stored.googleOAuth?.clientSecret
          ? {
              clientId: stored.googleOAuth.clientId,
              clientSecret: stored.googleOAuth.clientSecret,
            }
          : null,
      publicAppUrl: (process.env.EASYERP_PUBLIC_APP_URL ?? process.env.EASYERP_APP_URL ?? "").trim() || null,
    };

    await ensureMailServiceImageBuilt(info.imageTag);
    await launchDockerMailServiceContainer(info);
    await launchDockerMailWorkerContainer(info);
    await waitForMailServiceReady({ port: info.port });

    config.startedAt = new Date().toISOString();
    // OAuth-App-Registrierungen (microsoftOAuth/googleOAuth) nicht überschreiben.
    const latest = (await getRuntimeMailServiceConfig()) ?? stored;
    await setRuntimeMailServiceConfig({
      ...latest,
      ...config,
      microsoftOAuth: latest.microsoftOAuth ?? stored.microsoftOAuth ?? null,
      googleOAuth: latest.googleOAuth ?? stored.googleOAuth ?? null,
    });
    return { ok: true, port: info.port };
  } catch (error) {
    // Secrets trotzdem persistieren, damit ein Retry dieselben Werte nutzt —
    // OAuth-Credentials aber nie wegwischen.
    const latest = (await getRuntimeMailServiceConfig()) ?? stored;
    await setRuntimeMailServiceConfig({
      ...latest,
      ...config,
      enabled: false,
      microsoftOAuth: latest.microsoftOAuth ?? stored.microsoftOAuth ?? null,
      googleOAuth: latest.googleOAuth ?? stored.googleOAuth ?? null,
    });
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, port: config.port!, error: message };
  }
}

export async function stopMailService(): Promise<void> {
  const stored = await getRuntimeMailServiceConfig();
  await stopMailServiceContainers({
    serviceContainerName:
      stored?.serviceContainerName ?? DEFAULT_MAIL_SERVICE_OPTIONS.serviceContainerName,
    workerContainerName:
      stored?.workerContainerName ?? DEFAULT_MAIL_SERVICE_OPTIONS.workerContainerName,
  });
  if (stored) {
    await setRuntimeMailServiceConfig({ ...stored, enabled: false });
  }
}
