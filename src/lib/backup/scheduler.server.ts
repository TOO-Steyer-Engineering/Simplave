import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

import { ArchivePacker } from "@/lib/archive/packer.server";
import { isMissingDatabaseConfigError } from "@/lib/database/config";
import { createServiceRoleClient } from "@/lib/database/server";

import { createSupabaseJobStore } from "./job-store.server";
import { readPostgresVersion } from "./producers/database.server";
import { createDefaultProducers } from "./producers/registry";
import { runBackup } from "./runner.server";
import { isDue } from "./schedule";
import { loadBackupSettings } from "./settings.server";
import { createLocalTarget } from "./targets/local.server";

const CHECK_INTERVAL_MS = 60_000;
/** Vorhaltezeit der Pacht. Großzügig, damit ein langer Lauf sie nicht verliert. */
const LOCK_TTL_MINUTES = 120;

/**
 * Kennung dieses Serverprozesses. Nur wer die Pacht hält, darf sie freigeben —
 * und nach einem Absturz läuft sie von selbst ab.
 */
const lockOwner = `${process.pid}-${randomUUID()}`;

let timer: NodeJS.Timeout | null = null;
let isRunning = false;

/**
 * Datenbankzugriff ohne Benutzersitzung. `createServiceRoleClient` ist der im
 * Projekt bereits vorhandene Helfer (u. a. für die Automations-API und die
 * Server Actions unter Einstellungen) — er berücksichtigt bei Self-Hosted-
 * Installationen zusätzlich das direkte Routing an PostgREST/GoTrue/Storage.
 * Ist die Datenbank noch nicht konfiguriert, wirft er; das wird hier zu einem
 * stillen `null` (normaler Zustand vor der Einrichtung). Ein echter Fehler
 * (z. B. eine kaputte Laufzeit-Konfiguration) wird dagegen protokolliert —
 * sonst sähe ein dauerhaft kaputter Zeitgeber genauso aus wie ein normaler
 * Zustand vor der Einrichtung.
 */
async function serviceClient(): Promise<SupabaseClient | null> {
  try {
    return await createServiceRoleClient();
  } catch (error) {
    if (isMissingDatabaseConfigError(error)) return null;
    console.warn("[backup] Datenbank-Client konnte nicht erstellt werden:", error);
    return null;
  }
}

/**
 * Startzeitpunkt des letzten abgeschlossenen Versuchs — erfolgreich ODER
 * fehlgeschlagen. Bewusst nicht nur `completed`: Speiste diese Funktion
 * `isDue` ausschließlich mit dem letzten Erfolg, bliebe der Zeitstempel bei
 * einer dauerhaft fehlschlagenden Sicherung (schreibgeschütztes Ziel, volle
 * Platte, Container aus) auf dem letzten Erfolg stehen — `isDue` würde ab
 * Termin plus Karenzzeit *jede Minute* erneut `true` liefern und einen vollen
 * Lauf (inklusive `pg_dump` gegen die Produktivdatenbank) auslösen. Mit
 * `failed` in der Abfrage zählt ein Fehlschlag als „Versuch unternommen" und
 * wird erst zum nächsten regulären Termin wiederholt.
 */
async function lastFinishedRun(supabase: SupabaseClient): Promise<Date | null> {
  const { data, error } = await supabase
    .from("backup_jobs")
    .select("started_at")
    .in("status", ["completed", "failed"])
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.warn(
      "[backup] Letzter abgeschlossener Versuch konnte nicht ermittelt werden:",
      error.message,
    );
    return null;
  }

  return data?.started_at ? new Date(data.started_at as string) : null;
}

async function checkAndBackup(): Promise<void> {
  if (isRunning) return;
  isRunning = true;

  try {
    const supabase = await serviceClient();
    if (!supabase) return;

    const settings = await loadBackupSettings(supabase);
    if (!settings.enabled || !settings.targetPath) return;

    const last = await lastFinishedRun(supabase);
    if (!isDue(settings, last, new Date())) return;

    // Verhindert, dass zwei Serverprozesse gleichzeitig sichern. Pacht mit
    // Ablaufzeit statt Advisory-Lock: Die Datenbank wird über PostgREST
    // angesprochen, jeder RPC-Aufruf landet auf einer anderen gepoolten
    // Verbindung — ein sitzungsgebundener Lock ließe sich nie freigeben.
    //
    // Der Supabase-Client lehnt ohne `.throwOnError()` niemals ab — auch ein
    // PostgREST- oder Netzwerkfehler landet nur im Feld `error`, `data`
    // bleibt `null`. Ungeprüft sähe ein dauerhaft kaputter Sperr-Aufruf exakt
    // wie eine belegte Sperre aus, und es liefe nie wieder eine Sicherung,
    // ohne dass ein Protokoll das verriete.
    const { data: acquired, error: lockError } = await supabase.rpc("backup_try_lock", {
      p_owner: lockOwner,
      p_ttl_minutes: LOCK_TTL_MINUTES,
    });
    if (lockError) {
      console.warn(
        "[backup] Sperre konnte nicht angefragt werden, Durchlauf abgebrochen:",
        lockError.message,
      );
      return;
    }
    if (acquired !== true) {
      console.info("[backup] Sicherung läuft bereits in einem anderen Prozess — übersprungen.");
      return;
    }

    try {
      const result = await runBackup({
        producers: createDefaultProducers(),
        target: createLocalTarget(settings.targetPath),
        store: createSupabaseJobStore(supabase),
        trigger: "scheduled",
        requestedBy: null,
        now: () => new Date(),
        appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? process.env.npm_package_version ?? "unbekannt",
        readPostgresVersion,
        openPacker: (pfad) => ArchivePacker.open(pfad),
        retention: { keepCount: settings.keepCount, keepDays: settings.keepDays },
      });

      if (result.ok) {
        console.info(`[backup] Sicherung erstellt: ${result.fileName}`);
      } else {
        console.warn(`[backup] Sicherung fehlgeschlagen: ${result.message}`);
      }
    } finally {
      // Nur der eigene Halter darf freigeben. Auch hier lehnt der Client nie
      // ab — ein Fehlschlag muss also am Feld `error`/`data` erkannt und
      // protokolliert werden, sonst sperrt sich derselbe Prozess nach einem
      // einzigen unbemerkten Fehlschlag bis zum Ablauf der Pacht selbst aus.
      const { data: released, error: unlockError } = await supabase.rpc("backup_unlock", {
        p_owner: lockOwner,
      });
      if (unlockError || released !== true) {
        console.warn(
          "[backup] Sperre konnte nicht freigegeben werden — bis zum Ablauf der Vorhaltezeit " +
            `(${LOCK_TTL_MINUTES} Minuten) schlägt der nächste Versuch fehl:`,
          unlockError?.message ?? "unerwartete Antwort",
        );
      }
    }
  } catch (error) {
    console.warn("[backup] Scheduler-Durchlauf fehlgeschlagen:", error);
  } finally {
    isRunning = false;
  }
}

/**
 * Startet den Zeitgeber. Prüft minütlich, ob eine Sicherung fällig ist —
 * kein Cron-Ausdruck nötig, isDue() rechnet das aus. War der Server zur
 * Fälligkeit aus, wird beim ersten Durchlauf nachgeholt.
 */
export function startBackupScheduler(): void {
  if (timer) return;
  timer = setInterval(() => {
    void checkAndBackup();
  }, CHECK_INTERVAL_MS);
  // Der Timer darf den Prozess nicht am Beenden hindern.
  timer.unref?.();
  console.info("[backup] Sicherungs-Zeitgeber gestartet.");
}
