"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { type SaveDatabaseConfigState } from "./action-state";
import {
  getDatabaseRuntimeSettings,
  saveDatabaseRuntimeSettings,
  setRuntimeDatabaseProvider,
  updateDatabaseRuntimeInstallationStatus,
} from "@/lib/database/runtime.server";
import {
  installDatabaseSchema,
  normalizeDatabaseUrl,
} from "@/lib/database/schema-installer";
import { formatSchemaInstallErrorMessage } from "@/lib/database/schema-install-errors";
import { tearDownDatabaseStackContainers } from "@/lib/runtime/database-stack.server";

function scheduleConfigureDatabaseRevalidation(): void {
  try {
    after(() => {
      revalidatePath("/", "layout");
      revalidatePath("/");
      revalidatePath("/auth/login");
      revalidatePath("/configure/database");
      revalidatePath("/settings/data-hosting/database");
    });
  } catch {
    // No active request scope — client refresh handles UI updates.
  }
}

function readField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readBooleanField(formData: FormData, key: string) {
  return formData.get(key) === "on" || formData.get(key) === "true" || formData.get(key) === "1";
}

export async function saveDatabaseConfigAction(
  _prevState: SaveDatabaseConfigState,
  formData: FormData,
): Promise<SaveDatabaseConfigState> {
  const current = await getDatabaseRuntimeSettings();
  const startedAt = new Date().toISOString();

  const url = readField(formData, "url") || current.url || "";
  const anonKey = readField(formData, "anonKey") || current.anonKey || "";
  const serviceRoleKey = readField(formData, "serviceRoleKey") || current.serviceRoleKey || "";
  const databaseUrlRaw = readField(formData, "databaseUrl");
  const databaseUrlSource = databaseUrlRaw || current.databaseUrl || "";
  const hadSslError =
    (current.schemaStatus?.lastError?.includes("SSL-Zertifikat") ||
      current.schemaStatus?.lastError?.includes("self-signed")) ??
    false;
  const allowSelfSignedTls =
    readBooleanField(formData, "allowSelfSignedTls") || hadSslError;

  if (!url || !anonKey) {
    return {
      status: "error",
      message: "REST-API-URL und Anon Key sind erforderlich.",
      savedConfig: false,
    };
  }

  try {
    new URL(url);
  } catch {
    return {
      status: "error",
      message: "Die REST-API-URL ist nicht gueltig.",
      savedConfig: false,
    };
  }

  let databaseUrl = "";
  if (databaseUrlSource) {
    try {
      databaseUrl = normalizeDatabaseUrl(databaseUrlSource);
    } catch (error) {
      return {
        status: "error",
        message: error instanceof Error ? error.message : "Die direkte Postgres-URL ist nicht gueltig.",
        savedConfig: false,
      };
    }
  }

  const sameDatabaseTarget = current.url === url && current.databaseUrl === databaseUrl;
  const pendingSchemaState = {
    state: "pending" as const,
    installedVersion: sameDatabaseTarget ? current.schemaStatus.installedVersion : null,
    appliedMigrationCount: sameDatabaseTarget ? current.schemaStatus.appliedMigrationCount : 0,
    lastRunAt: sameDatabaseTarget ? current.schemaStatus.lastRunAt : null,
    lastError: null,
  };

  await saveDatabaseRuntimeSettings({
    url,
    anonKey,
    serviceRoleKey,
    databaseUrl,
    schema: {
      ...pendingSchemaState,
      installation: {
        active: true,
        phase: "saving_config",
        message: "Bitte warten, Konfiguration wird gespeichert...",
        startedAt,
        updatedAt: startedAt,
        completedAt: null,
        totalMigrations: 0,
        completedMigrations: 0,
        currentMigrationName: null,
        currentMigrationVersion: null,
        lastAppliedVersion: pendingSchemaState.installedVersion,
      },
    },
  });
  await setRuntimeDatabaseProvider("supabase");
  // Cloud-Modus: etwaige Self-Hosted-Stack-Container nicht weiterlaufen lassen,
  // sonst kollidieren Self-Hosted-Proxy + Cloud-Backend.
  await tearDownDatabaseStackContainers();

  if (!databaseUrl) {
    await updateDatabaseRuntimeInstallationStatus(null);

    scheduleConfigureDatabaseRevalidation();

    return {
      status: "warning",
      message:
        "Konfiguration gespeichert. Fuer die automatische Schema-Installation fehlt noch die direkte Postgres-URL.",
      savedConfig: true,
    };
  }

  try {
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
      url,
      anonKey,
      serviceRoleKey,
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
    scheduleConfigureDatabaseRevalidation();

    return {
      status: "success",
      message:
        result.appliedVersions.length > 0
          ? `Konfiguration gespeichert und ${result.appliedVersions.length} Migrationen installiert.`
          : "Konfiguration gespeichert. Das Schema ist bereits aktuell.",
      savedConfig: true,
    };
  } catch (error) {
    const latest = await getDatabaseRuntimeSettings();
    const failedAt = new Date().toISOString();
    const formattedErrorMessage = formatSchemaInstallErrorMessage(error);
    await saveDatabaseRuntimeSettings({
      url,
      anonKey,
      serviceRoleKey,
      databaseUrl,
      schema: {
        ...pendingSchemaState,
        state: "error",
        lastRunAt: failedAt,
        lastError: formattedErrorMessage,
        installation: {
          active: false,
          phase: "error",
          message: formattedErrorMessage,
          startedAt,
          updatedAt: failedAt,
          completedAt: failedAt,
          totalMigrations: latest.schemaStatus.installation?.totalMigrations ?? 0,
          completedMigrations: latest.schemaStatus.installation?.completedMigrations ?? 0,
          currentMigrationName: latest.schemaStatus.installation?.currentMigrationName ?? null,
          currentMigrationVersion: latest.schemaStatus.installation?.currentMigrationVersion ?? null,
          lastAppliedVersion:
            latest.schemaStatus.installation?.lastAppliedVersion ?? pendingSchemaState.installedVersion,
        },
      },
    });

    scheduleConfigureDatabaseRevalidation();

    return {
      status: "warning",
      message:
        `Konfiguration gespeichert, aber das Schema konnte nicht vollstaendig installiert werden: ${formattedErrorMessage}`,
      savedConfig: true,
    };
  }
}
