"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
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
import { ensureDatabaseCompat } from "@/lib/database/compat-bootstrap.server";
import { formatSchemaInstallErrorMessage } from "@/lib/database/schema-install-errors";
import { tearDownDatabaseStackContainers } from "@/lib/runtime/database-stack.server";
import { type SaveDatabaseConfigState } from "./action-state";

function readField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readBooleanField(formData: FormData, key: string) {
  return formData.get(key) === "on" || formData.get(key) === "true" || formData.get(key) === "1";
}

function formatErrorMessage(error: unknown): string {
  return formatSchemaInstallErrorMessage(error);
}

function scheduleConfigureDatabaseRevalidation(): void {
  try {
    after(() => {
      revalidatePath("/", "layout");
      revalidatePath("/configure/database");
      revalidatePath("/settings/data-hosting/database");
    });
  } catch {
    // No active request scope — client refresh handles UI updates.
  }
}

/**
 * Saves a direct Postgres connection (without requiring Supabase URL/anon key).
 * Used when the user runs their own Postgres-compatible backend.
 */
export async function savePostgresConfigAction(
  _prevState: SaveDatabaseConfigState,
  formData: FormData,
): Promise<SaveDatabaseConfigState> {
  const current = await getDatabaseRuntimeSettings();
  const startedAt = new Date().toISOString();

  const databaseUrlRaw = readField(formData, "databaseUrl") || current.databaseUrl || "";
  const supabaseUrl = readField(formData, "url") || current.url || "";
  const anonKey = readField(formData, "anonKey") || current.anonKey || "";
  const serviceRoleKey =
    readField(formData, "serviceRoleKey") || current.serviceRoleKey || "";
  const allowSelfSignedTls = readBooleanField(formData, "allowSelfSignedTls");

  if (!databaseUrlRaw) {
    return {
      status: "error",
      message: "Bitte gib eine Postgres-Verbindungszeichenfolge an.",
      savedConfig: false,
    };
  }

  let databaseUrl: string;
  try {
    databaseUrl = normalizeDatabaseUrl(databaseUrlRaw);
  } catch (error) {
    return {
      status: "error",
      message: formatErrorMessage(error),
      savedConfig: false,
    };
  }

  await setRuntimeDatabaseProvider("postgres");
  // Externe Postgres-DB: Self-Hosted-Stack stoppen, falls er noch laeuft, damit
  // sich GoTrue/PostgREST nicht weiterhin gegen die alte Datenbank verbinden.
  await tearDownDatabaseStackContainers();

  await saveDatabaseRuntimeSettings({
    url: supabaseUrl,
    anonKey,
    serviceRoleKey,
    databaseUrl,
    schema: {
      state: "pending",
      installedVersion: current.schemaStatus.installedVersion,
      appliedMigrationCount: current.schemaStatus.appliedMigrationCount,
      lastRunAt: current.schemaStatus.lastRunAt,
      lastError: null,
      installation: {
        active: true,
        phase: "saving_config",
        message: "Postgres-Konfiguration wird gespeichert…",
        startedAt,
        updatedAt: startedAt,
        completedAt: null,
        totalMigrations: 0,
        completedMigrations: 0,
        currentMigrationName: null,
        currentMigrationVersion: null,
        lastAppliedVersion: current.schemaStatus.installedVersion,
      },
    },
  });

  try {
    await updateDatabaseRuntimeInstallationStatus({
      active: true,
      phase: "connecting",
      message: "Datenbank-Stack wird vorbereitet …",
      startedAt,
      updatedAt: new Date().toISOString(),
      completedAt: null,
      totalMigrations: 0,
      completedMigrations: 0,
      currentMigrationName: null,
      currentMigrationVersion: null,
      lastAppliedVersion: current.schemaStatus.installedVersion,
    });

    const compatResult = await ensureDatabaseCompat(databaseUrl, { allowSelfSignedTls });

    await updateDatabaseRuntimeInstallationStatus({
      active: true,
      phase: "installing",
      message: compatResult.applied
        ? "Datenbank-Stack eingerichtet. Starte Schema-Installation …"
        : "Datenbank-Stack bereits vorhanden. Starte Schema-Installation …",
      startedAt,
      updatedAt: new Date().toISOString(),
      completedAt: null,
      totalMigrations: 0,
      completedMigrations: 0,
      currentMigrationName: null,
      currentMigrationVersion: null,
      lastAppliedVersion: current.schemaStatus.installedVersion,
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
      url: supabaseUrl,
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
    const failedAt = new Date().toISOString();
    const message = formatErrorMessage(error);
    await saveDatabaseRuntimeSettings({
      url: supabaseUrl,
      anonKey,
      serviceRoleKey,
      databaseUrl,
      schema: {
        state: "error",
        installedVersion: current.schemaStatus.installedVersion,
        appliedMigrationCount: current.schemaStatus.appliedMigrationCount,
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
          lastAppliedVersion: current.schemaStatus.installedVersion,
        },
      },
    });

    scheduleConfigureDatabaseRevalidation();

    return {
      status: "warning",
      message: `Konfiguration gespeichert, aber das Schema konnte nicht installiert werden: ${message}`,
      savedConfig: true,
    };
  }
}
