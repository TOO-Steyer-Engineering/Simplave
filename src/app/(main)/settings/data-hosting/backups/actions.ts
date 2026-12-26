"use server";

import { randomUUID } from "node:crypto";
import { isAbsolute } from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isMissingDatabaseConfigError } from "@/lib/database/config";
import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { Routes } from "@/lib/routes";
import { createSupabaseJobStore } from "@/lib/backup/job-store.server";
import { createDefaultProducers } from "@/lib/backup/producers/registry";
import { readPostgresVersion } from "@/lib/backup/producers/database.server";
import { runBackup } from "@/lib/backup/runner.server";
import { loadBackupSettings, saveBackupSettings } from "@/lib/backup/settings.server";
import { createLocalTarget } from "@/lib/backup/targets/local.server";
import { ArchivePacker } from "@/lib/archive/packer.server";
import { requirePlusAdmin } from "@/lib/plus/adminGate";

const TARGET = Routes.settings.dataHosting.backups;

/**
 * Vorhaltezeit der Pacht für einen manuell über die Oberfläche ausgelösten
 * Lauf. Kürzer als beim Zeitgeber (120 Minuten): Ein manueller Lauf wird von
 * einer wartenden Person angestoßen, nicht unbeaufsichtigt über Stunden.
 * 30 Minuten reichen selbst für ein großes Archiv reichlich.
 */
const MANUAL_LOCK_TTL_MINUTES = 30;

/** Nicht-negative Ganzzahl aus einem Formularfeld, sonst Standardwert. */
function numberFrom(formData: FormData, field: string, fallback: number): number {
  const raw = Number.parseInt(String(formData.get(field) ?? ""), 10);
  return Number.isFinite(raw) && raw >= 0 ? raw : fallback;
}

/** Prüft "HH:MM" mit gültiger Stunde (0–23) und Minute (0–59). */
function isValidTimeOfDay(value: string): boolean {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function saveBackupSettingsAction(formData: FormData) {
  await requirePlusAdmin(TARGET);

  const path = String(formData.get("target_path") ?? "").trim();
  if (path.length > 0 && !isAbsolute(path)) {
    redirect(`${TARGET}?error=invalid_path`);
  }

  const frequency = String(formData.get("frequency") ?? "daily") === "weekly" ? "weekly" : "daily";
  const timeOfDay = String(formData.get("time_of_day") ?? "03:00");
  const weekday = frequency === "weekly" ? numberFrom(formData, "weekday", 1) : null;
  const keepCount = numberFrom(formData, "keep_count", 7);
  const keepDays = numberFrom(formData, "keep_days", 30);

  // Die Datenbank erzwingt die Wertebereiche über Constraints (weekday
  // zwischen 0 und 6 oder NULL, keep_count/keep_days ≥ 0), prüft aber nicht
  // das Format der Uhrzeit. Ohne Prüfung hier würde eine unsinnige Eingabe
  // als rohe Postgres-Fehlermeldung beim Nutzer landen.
  const weekdayValid = weekday == null || (weekday >= 0 && weekday <= 6);
  if (!weekdayValid || keepCount < 0 || keepDays < 0 || !isValidTimeOfDay(timeOfDay)) {
    redirect(`${TARGET}?error=save_failed`);
  }

  const supabase = await createClient();

  try {
    await saveBackupSettings(supabase, {
      enabled: formData.get("enabled") === "on",
      frequency,
      timeOfDay,
      weekday,
      targetKind: "local",
      targetPath: path.length > 0 ? path : null,
      keepCount,
      keepDays,
    });
  } catch (error) {
    // saveBackupSettings wirft bei einem Datenbankfehler (z. B. Verbindung
    // abgebrochen) — auch dann soll die Seite mit einem Hinweis erscheinen
    // statt mit einer ungefangenen Ausnahme abzustürzen. Die eigentliche
    // Ursache wird protokolliert, sonst ist sie im Betrieb nicht mehr
    // auffindbar (Nutzer sieht nur den generischen Hinweistext).
    console.warn(`Sicherungseinstellungen konnten nicht gespeichert werden: ${errorMessage(error)}`);
    redirect(`${TARGET}?error=save_failed`);
  }

  revalidatePath(TARGET);
  redirect(`${TARGET}?ok=saved`);
}

export async function runBackupNowAction() {
  await requirePlusAdmin(TARGET);

  const supabase = await createClient();
  const settings = await loadBackupSettings(supabase);

  if (!settings.targetPath) {
    redirect(`${TARGET}?error=invalid_path`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Die Pacht wird über den Dienstschlüssel angefragt: Seit Maßnahme A3 der
  // Migration dürfen `backup_try_lock`/`backup_unlock` nur noch von
  // `service_role` ausgeführt werden — ein Benutzer-Client bekäme dafür kein
  // Ausführungsrecht mehr. Der eigentliche Sicherungslauf bleibt unten beim
  // bisherigen Benutzer-Client, nur die Sperre selbst braucht den
  // Dienstschlüssel.
  //
  // `createServiceRoleClient()` wirft, wenn URL oder Dienstschlüssel nicht
  // konfiguriert sind (`serviceConfigured === false`) — ein unterstützter
  // Installationszustand, kein Fehler. Ohne Dienstschlüssel kann die Pacht
  // nach der Rechteänderung aus A3 grundsätzlich nicht angefragt werden;
  // die Sicherung dennoch ohne Sperre laufen zu lassen wäre der falsche
  // Ausweg (das wäre wieder Blocker A1). Derselbe Fall wird deshalb genauso
  // erkannt wie im Zeitgeber (scheduler.server.ts) und führt zu einem
  // sauberen `run_failed` statt einer ungefangenen Ausnahme.
  let serviceClient: Awaited<ReturnType<typeof createServiceRoleClient>>;
  try {
    serviceClient = await createServiceRoleClient();
  } catch (error) {
    if (isMissingDatabaseConfigError(error)) {
      console.warn(
        "Sicherungssperre kann nicht angefragt werden: kein Dienstschlüssel konfiguriert.",
      );
      redirect(`${TARGET}?error=run_failed`);
    }
    throw error;
  }
  const lockOwner = `manual-${randomUUID()}`;

  // Ein Fehler beim Anfragen der Sperre ist nicht dasselbe wie „belegt" — wie
  // im Zeitgeber (scheduler.server.ts) muss das unterschieden werden, sonst
  // sähe ein dauerhaft kaputter Sperr-Aufruf für die Bedienperson genauso aus
  // wie eine laufende Sicherung.
  const { data: acquired, error: lockError } = await serviceClient.rpc("backup_try_lock", {
    p_owner: lockOwner,
    p_ttl_minutes: MANUAL_LOCK_TTL_MINUTES,
  });
  if (lockError) {
    console.warn(`Sicherungssperre konnte nicht angefragt werden: ${lockError.message}`);
    redirect(`${TARGET}?error=run_failed`);
  }
  if (acquired !== true) {
    redirect(`${TARGET}?error=already_running`);
  }

  try {
    const result = await runBackup({
      producers: createDefaultProducers(),
      target: createLocalTarget(settings.targetPath),
      store: createSupabaseJobStore(supabase),
      trigger: "manual",
      requestedBy: user?.id ?? null,
      now: () => new Date(),
      appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? process.env.npm_package_version ?? "unbekannt",
      readPostgresVersion,
      openPacker: (path) => ArchivePacker.open(path),
      retention: { keepCount: settings.keepCount, keepDays: settings.keepDays },
    });

    revalidatePath(TARGET);
    redirect(result.ok ? `${TARGET}?ok=run` : `${TARGET}?error=run_failed`);
  } finally {
    // Nur der eigene Halter darf freigeben. Der Client lehnt nie ab — ein
    // Fehlschlag muss also am Feld `error`/`data` erkannt und protokolliert
    // werden, sonst bleibt die Sperre bis zum Ablauf der Vorhaltezeit belegt,
    // ohne dass das im Protokoll auffällt.
    const { data: released, error: unlockError } = await serviceClient.rpc("backup_unlock", {
      p_owner: lockOwner,
    });
    if (unlockError || released !== true) {
      console.warn(
        "Sicherungssperre (manueller Lauf) konnte nicht freigegeben werden — bis zum Ablauf der " +
          `Vorhaltezeit (${MANUAL_LOCK_TTL_MINUTES} Minuten) schlägt der nächste Versuch fehl:`,
        unlockError?.message ?? "unerwartete Antwort",
      );
    }
  }
}

export async function deleteBackupAction(formData: FormData) {
  await requirePlusAdmin(TARGET);

  const fileName = String(formData.get("file_name") ?? "");
  const supabase = await createClient();
  const settings = await loadBackupSettings(supabase);

  if (settings.targetPath) {
    try {
      await createLocalTarget(settings.targetPath).remove(fileName);
    } catch (error) {
      // remove() wirft u. a. bei einem Dateinamen, der nicht dem
      // Sicherungsmuster entspricht, oder bei einem Dateisystemfehler — auch
      // dann soll die Seite mit einem Hinweis erscheinen statt mit einer
      // ungefangenen Ausnahme abzustürzen.
      console.warn(`Sicherungsstand „${fileName}" konnte nicht gelöscht werden: ${errorMessage(error)}`);
      redirect(`${TARGET}?error=delete_failed`);
    }
  }

  revalidatePath(TARGET);
  redirect(`${TARGET}?ok=deleted`);
}
